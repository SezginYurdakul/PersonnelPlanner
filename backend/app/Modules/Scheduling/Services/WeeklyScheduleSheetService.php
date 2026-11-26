<?php

namespace App\Modules\Scheduling\Services;

use App\Modules\Leave\Models\LeaveRequest;
use App\Modules\Lines\Models\Line;
use App\Modules\Lines\Models\SchedulingRole;
use App\Modules\Scheduling\DTOs\WeeklyScheduleRowData;
use App\Modules\Scheduling\DTOs\WeeklyScheduleSheetData;
use App\Modules\Scheduling\Models\Schedule;
use App\Modules\Scheduling\Models\ShiftAssignment;
use App\Modules\Staff\Models\Employee;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

/**
 * Lays a schedule out for printing (PDF and Excel), the way the factory's paper plan read:
 * a row per person, a column per day - each day's shift times and roles, approved leave, or
 * a day off - and the week's hours. Everyone active is listed, so a person without shifts
 * sees their days off too. Management comes first, then the shift leads, then each line with
 * the people who work it most that week, then anyone without a line.
 */
final class WeeklyScheduleSheetService
{
    private const MANAGEMENT_GROUP = 'management';

    private const LEADS_GROUP = 'leads';

    private const OTHER_GROUP = 'other';

    public function __construct(private readonly EffectiveWorkedHoursCalculator $hoursCalculator) {}

    public function build(Schedule $schedule): WeeklyScheduleSheetData
    {
        $weekStart = $schedule->week_start_date->copy()->startOfDay();
        $days = array_map(fn (int $offset) => $weekStart->copy()->addDays($offset), range(0, 6));

        $assignmentsByEmployeeId = $schedule->assignments()->with(['role', 'shiftPattern'])->get()->groupBy('employee_id');

        $employees = Employee::withTrashed()
            ->where(fn (Builder $query) => $query
                ->whereIn('id', $assignmentsByEmployeeId->keys())
                ->orWhere(fn (Builder $active) => $active->where('is_active', true)->whereNull('deleted_at')))
            ->with(['currentEmploymentTerm', 'schedulingRoles'])
            ->get();

        $leaveByEmployeeId = LeaveRequest::query()
            ->with('leaveType')
            ->where('status', LeaveRequest::STATUS_APPROVED)
            ->whereIn('employee_id', $employees->pluck('id'))
            ->whereDate('start_date', '<=', end($days))
            ->whereDate('end_date', '>=', $weekStart)
            ->get()
            ->groupBy('employee_id');

        $lines = Line::query()->orderBy('name')->get();

        $rowsByGroup = $employees
            ->sortBy(fn (Employee $employee) => mb_strtolower("{$employee->first_name} {$employee->last_name}"))
            ->groupBy(fn (Employee $employee) => $this->groupKey($employee, $assignmentsByEmployeeId->get($employee->id, collect()), $lines))
            ->map(fn (Collection $group) => $group
                ->map(fn (Employee $employee) => $this->row(
                    $employee,
                    $days,
                    $assignmentsByEmployeeId->get($employee->id, collect()),
                    $leaveByEmployeeId->get($employee->id, collect()),
                ))
                ->values()
                ->all());

        $groups = collect([self::MANAGEMENT_GROUP => __('schedule_export.management'), self::LEADS_GROUP => __('schedule_export.shift_leads')])
            ->union($lines->mapWithKeys(fn (Line $line) => [$line->id => $line->name]))
            ->put(self::OTHER_GROUP, __('schedule_export.other'))
            ->filter(fn (string $title, $key) => $rowsByGroup->has($key))
            ->map(fn (string $title, $key) => ['title' => $title, 'rows' => $rowsByGroup->get($key)])
            ->values()
            ->all();

        return new WeeklyScheduleSheetData(
            schedule: $schedule,
            weekNumber: $weekStart->copy()->addDays(3)->isoWeek(),
            days: $days,
            groups: $groups,
        );
    }

    /**
     * Management ("Leiding") - people qualified only for tasks of no line, such as production
     * management, not for a station or leading a shift - then shift leads; anyone else under
     * the line they work on the most days this week (the first by name on a tie), else their
     * default line, else "other".
     *
     * @param  Collection<int, ShiftAssignment>  $assignments
     * @param  Collection<int, Line>  $lines
     */
    private function groupKey(Employee $employee, Collection $assignments, Collection $lines): string
    {
        if ($employee->is_shift_lead) {
            return self::LEADS_GROUP;
        }

        $roles = $employee->schedulingRoles;
        if ($roles->isNotEmpty() && $roles->every(fn (SchedulingRole $role) => $role->line_id === null && $role->isSecondaryTask() && $role->attachment_type !== 'shift_lead')) {
            return self::MANAGEMENT_GROUP;
        }

        $daysByLineId = $assignments
            ->groupBy('line_id')
            ->map(fn (Collection $onLine) => $onLine->unique(fn (ShiftAssignment $assignment) => $assignment->work_date->toDateString())->count());

        $mostDays = $daysByLineId->max();
        $line = $mostDays
            ? $lines->first(fn (Line $line) => $daysByLineId->get($line->id) === $mostDays)
            : $lines->firstWhere('id', $employee->default_line_id);

        return $line !== null ? (string) $line->id : self::OTHER_GROUP;
    }

    /**
     * @param  list<Carbon>  $days
     * @param  Collection<int, ShiftAssignment>  $assignments
     * @param  Collection<int, LeaveRequest>  $leave
     */
    private function row(Employee $employee, array $days, Collection $assignments, Collection $leave): WeeklyScheduleRowData
    {
        $cells = [];

        foreach ($days as $day) {
            $onDay = $assignments
                ->filter(fn (ShiftAssignment $assignment) => $assignment->work_date->isSameDay($day))
                ->sortBy(fn (ShiftAssignment $assignment) => $assignment->effectiveStart());

            $leaveType = $leave->first(fn (LeaveRequest $request) => $request->start_date->lte($day) && $request->end_date->gte($day))?->leaveType;

            $cells[$day->toDateString()] = [
                'times' => $this->mergedTimes($onDay),
                'roles' => $onDay->map(fn (ShiftAssignment $assignment) => $assignment->role?->name)->filter()->unique()->values()->all(),
                'slot_type' => $onDay->first(fn (ShiftAssignment $assignment) => $assignment->shiftPattern !== null)?->shiftPattern->slot_type,
                'leave' => $leaveType?->name,
                'leave_slug' => $leaveType?->slug,
            ];
        }

        $maxWeeklyHours = $employee->currentEmploymentTerm?->max_weekly_hours;

        return new WeeklyScheduleRowData(
            name: trim("{$employee->first_name} {$employee->last_name}"),
            cells: $cells,
            hours: round($this->hoursCalculator->totalHours($assignments), 2),
            contractHours: $maxWeeklyHours !== null ? (float) $maxWeeklyHours : null,
        );
    }

    /**
     * The day's shift times, overlapping ones (a shift and the tasks held during it) as one.
     *
     * @param  Collection<int, ShiftAssignment>  $assignments
     * @return list<string> e.g. "16:00–00:00"
     */
    private function mergedTimes(Collection $assignments): array
    {
        $ranges = $assignments
            ->map(function (ShiftAssignment $assignment) {
                $start = $assignment->effectiveStart();
                $end = $assignment->effectiveEnd();

                if ($start === null || $end === null) {
                    return null;
                }

                return [$this->minutes($start), $this->minutes($end) + ($assignment->effectiveCrossesMidnight() ? 24 * 60 : 0)];
            })
            ->filter()
            ->sortBy(fn (array $range) => $range[0])
            ->values();

        $merged = [];

        foreach ($ranges as [$from, $to]) {
            $last = array_key_last($merged);

            if ($last !== null && $from <= $merged[$last][1]) {
                $merged[$last][1] = max($merged[$last][1], $to);

                continue;
            }

            $merged[] = [$from, $to];
        }

        return array_map(fn (array $range) => $this->clock($range[0]).'–'.$this->clock($range[1]), $merged);
    }

    private function minutes(string $time): int
    {
        [$hours, $minutes] = explode(':', $time);

        return (int) $hours * 60 + (int) $minutes;
    }

    private function clock(int $minutes): string
    {
        $minutes %= 24 * 60;

        return sprintf('%02d:%02d', intdiv($minutes, 60), $minutes % 60);
    }
}
