<?php

namespace App\Modules\Scheduling\Services;

use App\Models\User;
use App\Modules\Notifications\Services\NotificationDispatchService;
use App\Modules\Scheduling\Contracts\ScheduleServiceContract;
use App\Modules\Scheduling\DTOs\ScheduleData;
use App\Modules\Scheduling\Exceptions\ScheduleCannotBeApprovedException;
use App\Modules\Scheduling\Exceptions\ScheduleHasLeaveConflictsException;
use App\Modules\Scheduling\Models\Schedule;
use App\Modules\Scheduling\Models\ScheduleStatusEvent;
use Closure;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

final class ScheduleService implements ScheduleServiceContract
{
    private const ONE_APPROVED_PER_WEEK_INDEX = 'schedules_one_approved_per_week';

    public function __construct(
        private readonly MandatoryCoverageChecker $coverageChecker,
        private readonly LeaveConflictChecker $leaveConflicts,
        private readonly NotificationDispatchService $notifications,
        private readonly EmployeeFairnessScoreService $fairnessScores,
    ) {}

    public function list(): Collection
    {
        return Schedule::query()
            ->with(['assignments.employee', 'assignments.line', 'assignments.shiftPattern', 'assignments.role'])
            ->orderByDesc('week_start_date')
            ->get();
    }

    /**
     * Also reused by every status-mutating method below (create/updateNote/submitForReview/
     * approve/reject/unlock) that hands a Schedule back to ScheduleResource - without this,
     * `assignments` was never eager-loaded on those, and ScheduleResource's
     * `whenLoaded('assignments')` silently DROPS the key from the JSON response entirely
     * (not `null`, not `[]` - absent). The frontend's `schedule.assignments` then reads as
     * `undefined` right after every submit/approve/reject/unlock, wiping every assignment
     * card off the grid until the next full reload put it back via find()/show().
     */
    public function find(Schedule $schedule): Schedule
    {
        return $schedule->load(['assignments.employee', 'assignments.line', 'assignments.shiftPattern', 'assignments.role']);
    }

    public function create(ScheduleData $data): Schedule
    {
        return $this->find(Schedule::create([
            ...$data->toArray(),
            'status' => Schedule::STATUS_DRAFT,
        ]));
    }

    public function updateNote(Schedule $schedule, ?string $label, ?string $note): Schedule
    {
        if (! $schedule->isEditableByAdmin()) {
            throw ValidationException::withMessages([
                'schedule' => __('scheduling.locked'),
            ]);
        }

        $schedule->update(['label' => $label, 'note' => $note]);

        return $this->find($schedule->refresh());
    }

    public function submitForReview(Schedule $schedule, User $submitter): Schedule
    {
        return $this->find($this->withLockedSchedule($schedule, function (Schedule $schedule) use ($submitter): void {
            if ($schedule->status !== Schedule::STATUS_DRAFT) {
                throw ValidationException::withMessages([
                    'schedule' => __('scheduling.submit_only_draft'),
                ]);
            }

            $schedule->update(['status' => Schedule::STATUS_PROPOSED, 'rejection_note' => null]);

            $this->recordEvent($schedule, ScheduleStatusEvent::EVENT_SUBMITTED, $submitter);
        }));
    }

    /**
     * @throws ScheduleCannotBeApprovedException if a requires_coverage station within this
     *                                           schedule's generated scope has an unresolved unfilled slot (ProjectPlan.md §12.3b -
     *                                           the one hard block in this system, unlike every other rule violation).
     * @throws ScheduleHasLeaveConflictsException if any assignment's employee now has
     *                                            approved leave or a sick notice covering that work_date - a second hard block,
     *                                            checked after coverage so both kinds of problem can exist at once but coverage is
     *                                            reported first (it's the one §12.3b already documents as blocking).
     * @throws ValidationException if the schedule isn't in `proposed` status, or if another
     *                             schedule for the same week is already approved - multiple draft/proposed scenarios
     *                             may coexist for a week (so the admin can compare alternatives), but only one may
     *                             ever be the approved one (the database enforces it too).
     */
    public function approve(Schedule $schedule, User $approver): Schedule
    {
        $isCorrection = false;

        try {
            $schedule = $this->withLockedSchedule($schedule, function (Schedule $schedule) use ($approver, &$isCorrection): void {
                if ($schedule->status !== Schedule::STATUS_PROPOSED) {
                    throw ValidationException::withMessages([
                        'schedule' => __('scheduling.approve_only_proposed'),
                    ]);
                }

                $alreadyApprovedForWeek = Schedule::query()
                    ->where('week_start_date', $schedule->week_start_date)
                    ->where('status', Schedule::STATUS_APPROVED)
                    ->where('id', '!=', $schedule->id)
                    ->exists();

                if ($alreadyApprovedForWeek) {
                    throw ValidationException::withMessages([
                        'schedule' => __('scheduling.another_approved'),
                    ]);
                }

                $blockingSlots = $this->coverageChecker->unresolvedBlockingSlots($schedule);

                if ($blockingSlots->isNotEmpty()) {
                    throw new ScheduleCannotBeApprovedException($blockingSlots);
                }

                // Catches the gap between generation and approval: an employee placed on this
                // schedule may since have had leave approved, or reported sick, for one of their
                // assigned days - neither event touches the assignment itself (LeaveConflictChecker's
                // own docblock has the full story). This is the one point that reconciles it before
                // the week goes live to the employee.
                $leaveConflicts = $this->leaveConflicts->conflictingAssignments($schedule);

                if ($leaveConflicts->isNotEmpty()) {
                    throw new ScheduleHasLeaveConflictsException($leaveConflicts);
                }

                // Read before update() overwrites it: true means this schedule has been approved at
                // least once already, so THIS approval is a correction (unlock -> fix -> resubmit ->
                // approve cycle) of an already-published week, not a first-time publish. Drives both
                // the version bump and which notification fires below.
                $isCorrection = $schedule->was_approved_before;

                $schedule->update([
                    'status' => Schedule::STATUS_APPROVED,
                    'approved_by' => $approver->id,
                    'approved_at' => now(),
                    'was_approved_before' => true,
                    'version' => $isCorrection ? $schedule->version + 1 : $schedule->version,
                    'rejection_note' => null,
                ]);

                $this->recordEvent($schedule, ScheduleStatusEvent::EVENT_APPROVED, $approver);
                $this->fairnessScores->recordForApprovedSchedule($schedule);
            });
        } catch (UniqueConstraintViolationException $e) {
            if (! str_contains($e->getMessage(), self::ONE_APPROVED_PER_WEEK_INDEX)) {
                throw $e;
            }

            // Another scenario of this week was approved between the check above and the
            // update - the database allows one approved schedule per week.
            throw ValidationException::withMessages([
                'schedule' => __('scheduling.another_approved'),
            ]);
        }

        // Only once the approval is saved: a notification must never announce a week whose
        // approval was rolled back.
        if ($isCorrection) {
            $this->notifications->notifyScheduleCorrected($schedule);
        } else {
            $this->notifications->notifyScheduleApproved($schedule);
        }

        return $this->find($schedule);
    }

    public function reject(Schedule $schedule, User $rejector, string $note): Schedule
    {
        return $this->find($this->withLockedSchedule($schedule, function (Schedule $schedule) use ($rejector, $note): void {
            if ($schedule->status !== Schedule::STATUS_PROPOSED) {
                throw ValidationException::withMessages([
                    'schedule' => __('scheduling.reject_only_proposed'),
                ]);
            }

            $schedule->update(['status' => Schedule::STATUS_DRAFT, 'rejection_note' => $note]);

            $this->recordEvent($schedule, ScheduleStatusEvent::EVENT_REJECTED, $rejector, $note);
        }));
    }

    public function unlock(Schedule $schedule, User $unlocker, ?string $note): Schedule
    {
        return $this->find($this->withLockedSchedule($schedule, function (Schedule $schedule) use ($unlocker, $note): void {
            if ($schedule->status !== Schedule::STATUS_APPROVED) {
                throw ValidationException::withMessages([
                    'schedule' => __('scheduling.unlock_only_approved'),
                ]);
            }

            $schedule->update([
                'status' => Schedule::STATUS_DRAFT,
                'approved_by' => null,
                'approved_at' => null,
            ]);

            $this->fairnessScores->removeForUnlockedSchedule($schedule);
            $this->recordEvent($schedule, ScheduleStatusEvent::EVENT_UNLOCKED, $unlocker, $note);
        }));
    }

    public function delete(Schedule $schedule): void
    {
        DB::transaction(function () use ($schedule): void {
            $schedule = Schedule::query()->lockForUpdate()->findOrFail($schedule->id);

            // Only a draft may be deleted - once submitted for review (proposed), it's awaiting
            // a super_admin's decision (approve/reject) and must not be pulled out from under
            // that review by a regular admin deleting it outright. Mirrors isEditableByAdmin()'s
            // same "draft only" line for manual editing.
            if ($schedule->status !== Schedule::STATUS_DRAFT) {
                throw ValidationException::withMessages([
                    'schedule' => $schedule->isProposed()
                        ? __('scheduling.delete_proposed')
                        : __('scheduling.delete_approved'),
                ]);
            }

            $schedule->delete();
        });
    }

    /**
     * Runs a status change on a freshly read, locked copy of the schedule: two people acting on
     * the same schedule go one after the other, the second seeing the first one's status, and
     * either every write of the change is saved or none is.
     *
     * @param  Closure(Schedule): void  $change
     */
    private function withLockedSchedule(Schedule $schedule, Closure $change): Schedule
    {
        return DB::transaction(function () use ($schedule, $change): Schedule {
            $locked = Schedule::query()->lockForUpdate()->findOrFail($schedule->id);

            $change($locked);

            return $locked->refresh();
        });
    }

    private function recordEvent(Schedule $schedule, string $event, User $user, ?string $note = null): void
    {
        ScheduleStatusEvent::create([
            'schedule_id' => $schedule->id,
            'event' => $event,
            'user_id' => $user->id,
            'note' => $note,
            'created_at' => now(),
        ]);
    }
}
