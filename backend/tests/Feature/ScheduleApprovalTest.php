<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Scheduling\Models\EmployeeFairnessScore;
use App\Modules\Scheduling\Models\Schedule;
use App\Modules\Scheduling\Models\ScheduleStatusEvent;
use App\Modules\Scheduling\Models\ShiftAssignment;
use App\Notifications\ScheduleChanged;
use App\Notifications\ScheduleCorrected;
use Database\Seeders\RoleSeeder;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use RuntimeException;
use Tests\Support\BuildsBakery;
use Tests\TestCase;

/**
 * A plan's way from draft to approved and back (ProjectPlan.md §12.4).
 */
class ScheduleApprovalTest extends TestCase
{
    use BuildsBakery;
    use RefreshDatabase;

    private const WEEK = '2026-09-20';

    private User $superAdmin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        $this->buildBakery();
        Notification::fake();

        $this->superAdmin = User::factory()->create();
        $this->superAdmin->assignRole('super_admin');
        $this->actingAs($this->superAdmin);
    }

    public function test_approving_publishes_the_plan_and_tells_the_people_on_it(): void
    {
        $schedule = $this->proposedSchedule();

        $this->postJson("/api/v1/schedules/{$schedule->id}/approve")
            ->assertOk()
            ->assertJsonPath('data.status', 'approved')
            ->assertJsonPath('data.version', 1)
            ->assertJsonCount(1, 'data.assignments');

        $this->assertSame([ScheduleStatusEvent::EVENT_APPROVED], $this->eventsOf($schedule));
        $this->assertSame(1, EmployeeFairnessScore::where('schedule_id', $schedule->id)->count());
        Notification::assertSentTo($this->people['Ali'], ScheduleChanged::class);
        Notification::assertNotSentTo($this->people['David'], ScheduleChanged::class);
    }

    public function test_a_corrected_plan_gets_a_new_version_and_its_own_notice(): void
    {
        $schedule = $this->proposedSchedule();
        $this->postJson("/api/v1/schedules/{$schedule->id}/approve")->assertOk();

        $this->postJson("/api/v1/schedules/{$schedule->id}/unlock", ['note' => 'Ali is ill'])->assertOk()->assertJsonPath('data.status', 'draft');
        $this->assertSame(0, EmployeeFairnessScore::where('schedule_id', $schedule->id)->count());

        $this->postJson("/api/v1/schedules/{$schedule->id}/submit")->assertOk();
        $this->postJson("/api/v1/schedules/{$schedule->id}/approve")->assertOk()->assertJsonPath('data.version', 2);

        Notification::assertSentTo($this->people['Ali'], ScheduleCorrected::class);
    }

    public function test_a_failure_halfway_leaves_nothing_behind(): void
    {
        $schedule = $this->proposedSchedule();
        EmployeeFairnessScore::creating(fn () => throw new RuntimeException('disk full'));

        $this->postJson("/api/v1/schedules/{$schedule->id}/approve")->assertServerError();

        $this->assertSame(Schedule::STATUS_PROPOSED, $schedule->refresh()->status);
        $this->assertSame([], $this->eventsOf($schedule));
        Notification::assertNothingSent();
    }

    public function test_only_one_plan_a_week_can_be_approved(): void
    {
        $first = $this->proposedSchedule();
        $second = $this->proposedSchedule();
        $this->postJson("/api/v1/schedules/{$first->id}/approve")->assertOk();

        $this->postJson("/api/v1/schedules/{$second->id}/approve")
            ->assertUnprocessable()
            ->assertJsonPath('errors.schedule.0', __('scheduling.another_approved'));

        $this->expectException(UniqueConstraintViolationException::class);
        DB::table('schedules')->where('id', $second->id)->update(['status' => Schedule::STATUS_APPROVED]);
    }

    public function test_an_approval_that_slips_in_at_the_same_moment_is_refused_with_the_same_message(): void
    {
        $first = $this->proposedSchedule();
        $second = $this->proposedSchedule();
        // After approve() looked for another approved plan, right before it saves its own.
        Schedule::updating(function (Schedule $schedule) use ($first): void {
            DB::table('schedules')->where('id', $first->id)->update(['status' => Schedule::STATUS_APPROVED]);
        });

        $this->postJson("/api/v1/schedules/{$second->id}/approve")
            ->assertUnprocessable()
            ->assertJsonPath('errors.schedule.0', __('scheduling.another_approved'));

        $this->assertSame(Schedule::STATUS_PROPOSED, $second->refresh()->status);
        Notification::assertNothingSent();
    }

    public function test_the_steps_only_work_in_order(): void
    {
        $schedule = $this->proposedSchedule();

        $this->postJson("/api/v1/schedules/{$schedule->id}/submit")->assertUnprocessable();
        $this->postJson("/api/v1/schedules/{$schedule->id}/unlock")->assertUnprocessable();
        $this->deleteJson("/api/v1/schedules/{$schedule->id}")->assertUnprocessable();

        $this->postJson("/api/v1/schedules/{$schedule->id}/reject", ['note' => 'Too many nights'])
            ->assertOk()
            ->assertJsonPath('data.status', 'draft')
            ->assertJsonPath('data.rejection_note', 'Too many nights');
        $this->postJson("/api/v1/schedules/{$schedule->id}/approve")->assertUnprocessable();
        $this->deleteJson("/api/v1/schedules/{$schedule->id}")->assertNoContent();
        $this->assertModelMissing($schedule);
    }

    public function test_a_plan_needs_a_real_week_date_and_a_label_that_fits(): void
    {
        $this->postJson('/api/v1/schedules', [])->assertUnprocessable()->assertJsonValidationErrors('week_start_date');
        $this->postJson('/api/v1/schedules', ['week_start_date' => 'next week'])->assertUnprocessable()->assertJsonValidationErrors('week_start_date');
        $this->postJson('/api/v1/schedules', ['week_start_date' => self::WEEK, 'label' => str_repeat('a', 256)])->assertUnprocessable()->assertJsonValidationErrors('label');

        $id = $this->postJson('/api/v1/schedules', ['week_start_date' => self::WEEK, 'label' => 'Plan A'])->assertCreated()->json('data.id');
        $this->putJson("/api/v1/schedules/{$id}", ['label' => ['x']])->assertUnprocessable()->assertJsonValidationErrors('label');
        $this->putJson("/api/v1/schedules/{$id}", ['label' => 'Plan B', 'note' => 'Fewer nights'])->assertOk()->assertJsonPath('data.label', 'Plan B');
    }

    private function proposedSchedule(): Schedule
    {
        $schedule = Schedule::create(['week_start_date' => self::WEEK, 'status' => Schedule::STATUS_PROPOSED, 'created_by' => $this->superAdmin->id]);
        ShiftAssignment::create([
            'schedule_id' => $schedule->id, 'employee_id' => $this->people['Ali']->id, 'line_id' => $this->lines['l1']->id,
            'role_id' => $this->roles['dough']->id, 'work_date' => self::WEEK, 'starts_at' => '08:00', 'ends_at' => '16:00',
            'status' => ShiftAssignment::STATUS_CONFIRMED, 'source' => ShiftAssignment::SOURCE_MANUAL,
        ]);

        return $schedule;
    }

    /**
     * @return list<string>
     */
    private function eventsOf(Schedule $schedule): array
    {
        return ScheduleStatusEvent::where('schedule_id', $schedule->id)->orderBy('id')->pluck('event')->all();
    }
}
