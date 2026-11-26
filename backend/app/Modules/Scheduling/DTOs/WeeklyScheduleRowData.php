<?php

namespace App\Modules\Scheduling\DTOs;

/**
 * One person's line of the printable weekly plan: what they do each day, and their hours.
 */
final readonly class WeeklyScheduleRowData
{
    /**
     * The cells are keyed by date (Y-m-d): the merged shift times and the roles held, the
     * first shift's type, and the approved leave covering the day (its type's name and
     * slug), if any.
     *
     * @param  array<string, array{times: list<string>, roles: list<string>, slot_type: ?string, leave: ?string, leave_slug: ?string}>  $cells
     */
    public function __construct(
        public string $name,
        public array $cells,
        public float $hours,
        public ?float $contractHours,
    ) {}
}
