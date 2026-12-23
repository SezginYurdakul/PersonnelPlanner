<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Lines\Models\ShiftPattern;
use App\Modules\Scheduling\Models\Schedule;
use App\Modules\Scheduling\Models\ShiftAssignment;
use App\Modules\Staff\Models\Employee;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsBakery;
use Tests\TestCase;

/**
 * The employee's own calendar (ProjectPlan.md §15): only approved plans reach it, and each
 * week says whether it is published, being corrected or not planned yet.
 */
class EmployeeScheduleTest extends TestCase
{
    use BuildsBakery;
    use RefreshDatabase;

    private User $user;

    private Employee $employee;

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildBakery();
        $this->seed(RoleSeeder::class);
        $this->user = User::factory()->create(['visibility_scope' => 'company']);
        $this->user->assignRole('user');
        $this->employee = $this->people['Ali'];
        $this->employee->update(['user_id' => $this->user->id]);
    }

    public function test_only_approved_plans_reach_the_calendar_and_each_week_has_a_state(): void
    {
        $published = $this->schedule('2027-01-03', Schedule::STATUS_APPROVED);
        $this->shift($published, '2027-01-04');
        $this->shift($published, '2027-01-05', $this->people['David']);

        // A draft and a parallel scenario of the published week are internal planning.
        $this->shift($this->schedule('2027-01-03', Schedule::STATUS_DRAFT), '2027-01-06');
        $this->shift($this->schedule('2027-01-10', Schedule::STATUS_PROPOSED), '2027-01-11');

        // An approved plan unlocked for a correction: hidden until approved again.
        $this->shift($this->schedule('2027-01-17', Schedule::STATUS_DRAFT, wasApprovedBefore: true), '2027-01-18');

        $response = $this->actingAs($this->user)
            ->getJson('/api/v1/me/schedule?week_start_date=2027-01-03&weeks=4')
            ->assertOk();

        $this->assertEqualsCanonicalizing(
            [['2027-01-04', 'Ali'], ['2027-01-05', 'David']],
            collect($response->json('assignments'))->map(fn (array $a) => [$a['work_date'], $a['employee']['first_name']])->all(),
        );
        $this->assertSame([
            ['week_start_date' => '2027-01-03', 'state' => 'published'],
            ['week_start_date' => '2027-01-10', 'state' => 'unplanned'],
            ['week_start_date' => '2027-01-17', 'state' => 'updating'],
            ['week_start_date' => '2027-01-24', 'state' => 'unplanned'],
        ], $response->json('weeks'));
    }

    private function schedule(string $weekStart, string $status, bool $wasApprovedBefore = false): Schedule
    {
        return Schedule::create([
            'week_start_date' => $weekStart,
            'status' => $status,
            'was_approved_before' => $wasApprovedBefore,
            'created_by' => User::factory()->create()->id,
        ]);
    }

    private function shift(Schedule $schedule, string $date, ?Employee $employee = null): void
    {
        $day = ShiftPattern::query()->where('shift_pattern_group_id', $this->lines['l1']->shift_pattern_group_id)->where('slot_type', 'day')->sole();

        ShiftAssignment::create([
            'schedule_id' => $schedule->id,
            'employee_id' => ($employee ?? $this->employee)->id,
            'line_id' => $this->lines['l1']->id,
            'shift_pattern_id' => $day->id,
            'role_id' => $this->roles['dough']->id,
            'work_date' => $date,
            'status' => ShiftAssignment::STATUS_CONFIRMED,
            'source' => ShiftAssignment::SOURCE_MANUAL,
        ]);
    }
}
