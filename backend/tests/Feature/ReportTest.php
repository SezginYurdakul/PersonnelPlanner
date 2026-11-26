<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Lines\Models\ShiftPattern;
use App\Modules\Scheduling\Models\Schedule;
use App\Modules\Scheduling\Models\ShiftAssignment;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsBakery;
use Tests\TestCase;

/**
 * The headcount and cost report (ProjectPlan.md §14) over an approved week.
 */
class ReportTest extends TestCase
{
    use BuildsBakery;
    use RefreshDatabase;

    public function test_reports_a_task_with_hours_of_its_own_next_to_a_shift(): void
    {
        $this->buildBakery();
        $this->seed(RoleSeeder::class);
        $admin = User::factory()->create();
        $admin->assignRole('admin');
        $schedule = Schedule::create(['week_start_date' => '2027-01-03', 'status' => Schedule::STATUS_APPROVED, 'created_by' => $admin->id]);
        $day = ShiftPattern::query()->where('shift_pattern_group_id', $this->lines['l1']->shift_pattern_group_id)->where('slot_type', 'day')->sole();
        $assignment = ['schedule_id' => $schedule->id, 'line_id' => $this->lines['l1']->id, 'work_date' => '2027-01-04', 'status' => ShiftAssignment::STATUS_PROPOSED, 'source' => ShiftAssignment::SOURCE_MANUAL];

        // Ali on Dough for Line 1's day shift (8 hours); Kevin on silo watch with hours of
        // its own and no shift pattern (4 hours) - the row that used to crash the report.
        ShiftAssignment::create([...$assignment, 'employee_id' => $this->people['Ali']->id, 'shift_pattern_id' => $day->id, 'role_id' => $this->roles['dough']->id]);
        ShiftAssignment::create([...$assignment, 'employee_id' => $this->people['Kevin']->id, 'shift_pattern_id' => null, 'role_id' => $this->roles['silo']->id, 'starts_at' => '06:00', 'ends_at' => '10:00']);

        $report = $this->actingAs($admin)->getJson('/api/v1/reports?start_date=2027-01-03&end_date=2027-01-09')->assertOk()->json('data');

        $this->assertEqualsCanonicalizing(
            [[$day->id, 1], [null, 1]],
            collect($report['headcount'])->map(fn (array $row) => [$row['shift_pattern_id'], $row['headcount']])->all(),
        );
        $this->assertEquals([['vast', 12.0]], collect($report['cost_breakdown'])->map(fn (array $row) => [$row['employee_type'], $row['total_hours']])->all());
    }
}
