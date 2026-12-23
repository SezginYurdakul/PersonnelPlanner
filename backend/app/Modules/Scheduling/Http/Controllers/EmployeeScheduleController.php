<?php

namespace App\Modules\Scheduling\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\CompanySettings\Models\CompanySetting;
use App\Modules\Leave\Models\LeaveRequest;
use App\Modules\Scheduling\Http\Resources\EmployeeScheduleDayResource;
use App\Modules\Scheduling\Models\Schedule;
use App\Modules\Scheduling\Models\ShiftAssignment;
use App\Modules\ShiftNotices\Models\ShiftNotice;
use App\Modules\Staff\Support\ResolvesAuthenticatedEmployee;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

/**
 * Employee-facing, read-only schedule view (ProjectPlan.md §12.3a/§15/§8f) - distinct
 * from the admin's ScheduleController, which returns one dense Schedule with every
 * assignment. This endpoint resolves the authenticated employee, applies their
 * visibility_scope server-side, and folds in that week's approved leave / shift-notice
 * state so vacation/sick days render correctly.
 *
 * Only an approved schedule is real to employees (ProjectPlan.md §15.6): drafts and
 * parallel scenarios never reach the phone. Each requested week also says whether it is
 * published (a day without a shift is a day off), being corrected (an approved plan
 * unlocked for changes - its shifts are hidden until it is approved again) or not planned.
 */
class EmployeeScheduleController extends Controller
{
    use ResolvesAuthenticatedEmployee;

    public function show(Request $request)
    {
        $employee = $this->employeeForUser($request->user());

        $weekStart = $request->has('week_start_date')
            ? Carbon::parse($request->string('week_start_date')->toString())->startOfDay()
            : CompanySetting::current()->startOfWeekFor(now());
        // The employee's month-calendar view needs a whole grid's worth of weeks (4-6,
        // depending on where the 1st/last of the month fall) in one call rather than one
        // request per visible week - capped at 6 since that's the most any single month
        // grid ever needs.
        $weeks = max(1, min(6, $request->integer('weeks', 1)));
        $weekEnd = $weekStart->copy()->addDays($weeks * 7 - 1)->endOfDay();

        $approved = fn ($query) => $query->where('status', Schedule::STATUS_APPROVED);

        $ownAssignments = ShiftAssignment::query()
            ->where('employee_id', $employee->id)
            ->whereBetween('work_date', [$weekStart, $weekEnd])
            ->whereHas('schedule', $approved)
            ->get();

        $visibilityScope = $request->user()->visibility_scope;

        $assignments = match ($visibilityScope) {
            'company' => ShiftAssignment::query()
                ->whereBetween('work_date', [$weekStart, $weekEnd])
                ->whereHas('schedule', $approved)
                ->with(['employee', 'line', 'role', 'shiftPattern'])
                ->get(),
            'line' => ShiftAssignment::query()
                ->whereBetween('work_date', [$weekStart, $weekEnd])
                ->whereHas('schedule', $approved)
                ->whereIn('line_id', $ownAssignments->pluck('line_id')->filter()->unique())
                ->with(['employee', 'line', 'role', 'shiftPattern'])
                ->get(),
            default => $ownAssignments->loadMissing(['employee', 'line', 'role', 'shiftPattern']),
        };

        $leaveRequests = LeaveRequest::query()
            ->where('employee_id', $employee->id)
            ->where('status', LeaveRequest::STATUS_APPROVED)
            ->where('start_date', '<=', $weekEnd)
            ->where('end_date', '>=', $weekStart)
            ->get(['start_date', 'end_date']);

        $shiftNotices = ShiftNotice::query()
            ->where('employee_id', $employee->id)
            ->whereHas('shiftAssignment', function ($query) use ($weekStart, $weekEnd, $approved) {
                $query->whereBetween('work_date', [$weekStart, $weekEnd])->whereHas('schedule', $approved);
            })
            ->with('shiftAssignment:id,work_date')
            ->get(['id', 'shift_assignment_id', 'type', 'delay_minutes', 'status']);

        return response()->json([
            'week_start_date' => $weekStart->toDateString(),
            'range_end_date' => $weekEnd->toDateString(),
            'visibility_scope' => $visibilityScope,
            'weeks' => $this->weekStates($weekStart, $weeks),
            'assignments' => EmployeeScheduleDayResource::collection($assignments),
            'leave_days' => $leaveRequests->map(fn (LeaveRequest $leaveRequest) => [
                'start_date' => $leaveRequest->start_date?->toDateString(),
                'end_date' => $leaveRequest->end_date?->toDateString(),
            ]),
            'shift_notices' => $shiftNotices->map(fn (ShiftNotice $notice) => [
                'work_date' => $notice->shiftAssignment?->work_date?->toDateString(),
                'type' => $notice->type,
                'delay_minutes' => $notice->delay_minutes,
                'status' => $notice->status,
            ]),
        ]);
    }

    /**
     * @return array<int, array{week_start_date: string, state: string}>
     */
    private function weekStates(Carbon $weekStart, int $weeks): array
    {
        // A schedule covers the seven days from its own week_start_date, which normally
        // matches a requested week exactly; matching on overlap keeps an older schedule
        // visible if the company's week-start day has changed since.
        $schedules = Schedule::query()
            ->whereBetween('week_start_date', [$weekStart->copy()->subDays(6), $weekStart->copy()->addDays($weeks * 7 - 1)])
            ->where(fn ($query) => $query->where('status', Schedule::STATUS_APPROVED)->orWhere('was_approved_before', true))
            ->get(['week_start_date', 'status']);

        return collect(range(0, $weeks - 1))->map(function (int $offset) use ($weekStart, $schedules) {
            $start = $weekStart->copy()->addWeeks($offset);
            $overlapping = $schedules->filter(fn (Schedule $schedule) => $schedule->week_start_date->gt($start->copy()->subDays(7))
                && $schedule->week_start_date->lt($start->copy()->addDays(7)));

            $state = match (true) {
                $overlapping->contains('status', Schedule::STATUS_APPROVED) => 'published',
                $overlapping->isNotEmpty() => 'updating',
                default => 'unplanned',
            };

            return ['week_start_date' => $start->toDateString(), 'state' => $state];
        })->all();
    }
}
