<?php

namespace App\Modules\Scheduling\DTOs;

use App\Modules\Scheduling\Models\Schedule;
use Illuminate\Support\Carbon;

/**
 * The printable weekly plan (PDF and Excel): one row per person, grouped as shift leads,
 * then by the line they work most that week.
 */
final readonly class WeeklyScheduleSheetData
{
    /**
     * @param  list<Carbon>  $days  the schedule's seven days
     * @param  list<array{title: string, rows: list<WeeklyScheduleRowData>}>  $groups
     */
    public function __construct(
        public Schedule $schedule,
        public int $weekNumber,
        public array $days,
        public array $groups,
    ) {}
}
