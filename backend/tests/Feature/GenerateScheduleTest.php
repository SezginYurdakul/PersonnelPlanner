<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\CompanySettings\Models\CompanySetting;
use App\Modules\Lines\Models\SchedulingRole;
use App\Modules\Scheduling\Exceptions\RosterPlannerUnavailableException;
use App\Modules\Scheduling\Models\Schedule;
use App\Modules\Scheduling\Models\ShiftAssignment;
use App\Modules\Scheduling\Services\MandatoryCoverageChecker;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Tests\Support\BuildsBakery;
use Tests\TestCase;

/**
 * Generate end to end on a real database (ProjectPlan.md §27.1, §28.9): the roster
 * planner's answer placed as planned, the real planner service when it's reachable (every
 * result checked against the hard rules), and a clear refusal when the planner can't answer.
 */
class GenerateScheduleTest extends TestCase
{
    use BuildsBakery;
    use RefreshDatabase;

    private const WEEK = '2027-01-03';

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildBakery();
    }

    public function test_places_the_planners_answer_exactly(): void
    {
        config(['planner.url' => 'http://planner.test']);
        $answer = null;
        Http::fake(['planner.test/plan' => function (Request $request) use (&$answer) {
            $answer = $this->simplePlan($request->data());

            return Http::response($answer);
        }]);

        $schedule = $this->generateWeek(self::WEEK);

        $planned = collect($answer['weeks'][0]['employees'])
            ->flatMap(fn (array $row) => collect($row['shifts'])->map(fn (array $s) => $row['employee_id'].'|'.$this->slotKey($s['shift_id'])))
            ->sort()->values()->all();
        $placed = ShiftAssignment::query()->where('schedule_id', $schedule->id)->with(['role', 'shiftPattern'])->get()
            ->reject(fn (ShiftAssignment $a) => $a->role->id === $this->roles['silo']->id)
            ->map(fn (ShiftAssignment $a) => $a->employee_id.'|'.$a->work_date->format('Y-m-d').'|'.$a->shiftPattern->slot_type.'|'.($a->role->isStation() ? $a->role_id : 'lead'))
            ->sort()->values()->all();
        $this->assertSame($planned, $placed, 'every planned lead shift and station, and nothing else');

        $openInAnswer = 57 + 19 - count($planned);
        $this->assertSame($openInAnswer, $this->blockingGaps($schedule), 'whatever the planner left open is reported');
        $this->assertTrue(ShiftAssignment::query()->where('schedule_id', $schedule->id)->where('role_id', $this->roles['silo']->id)->exists(), 'secondary tasks still ride the planned shifts');
        $this->assertValidSchedule($schedule);
    }

    public function test_plans_only_the_ticked_stations_and_tasks(): void
    {
        config(['planner.url' => 'http://planner.test']);
        $problem = null;
        $answer = null;
        Http::fake(['planner.test/plan' => function (Request $request) use (&$problem, &$answer) {
            $problem = $request->data();
            $answer = $this->simplePlan($problem);

            return Http::response($answer);
        }]);
        [$dough, $oven, $silo] = [$this->roles['dough']->id, $this->roles['oven']->id, $this->roles['silo']->id];

        // Line 2's machine and the shift lead role left unticked.
        $schedule = $this->generateWeek(self::WEEK, roleIds: [$dough, $oven, $silo]);

        $this->assertEqualsCanonicalizing(["station:{$dough}", "station:{$oven}"], collect($problem['shifts'])->pluck('role')->unique()->values()->all(), 'no lead or machine shifts');
        $this->assertNotContains($this->people['Karlos']->id, collect($problem['employees'])->pluck('id')->all(), 'only qualified for the machine');
        $placedRoles = ShiftAssignment::query()->where('schedule_id', $schedule->id)->pluck('role_id')->unique()->all();
        $this->assertEmpty(array_intersect([$this->roles['lead']->id, $this->roles['machine']->id], $placedRoles), 'nothing placed on them');
        $this->assertContains($silo, $placedRoles, 'a ticked task still rides the shifts');

        $planned = collect($answer['weeks'][0]['employees'])->sum(fn (array $row) => count($row['shifts']));
        $this->assertSame(38 - $planned, $this->blockingGaps($schedule), 'only Line 1 station shifts can be open, never the unticked roles');
        $this->assertSame([$dough, $oven, $silo], $schedule->fresh()->generated_scope['role_ids']);
        $this->assertValidSchedule($schedule);
    }

    public function test_leaves_a_station_or_task_out_on_the_shifts_unticked_for_it(): void
    {
        config(['planner.url' => 'http://planner.test']);
        $problem = null;
        Http::fake(['planner.test/plan' => function (Request $request) use (&$problem) {
            $problem = $request->data();

            return Http::response($this->simplePlan($problem));
        }]);
        [$l1, $l2] = [$this->lines['l1']->id, $this->lines['l2']->id];
        [$dough, $oven, $machine, $lead, $silo] = collect(['dough', 'oven', 'machine', 'lead', 'silo'])->map(fn (string $key) => $this->roles[$key]->id)->all();

        // The oven off on Sunday day and afternoon, the machine all Monday, no lead on
        // Tuesday night and no silo watch on Sunday night.
        $exclusions = [
            ['role_id' => $oven, 'day_of_week' => 7, 'slot_type' => 'day'],
            ['role_id' => $oven, 'day_of_week' => 7, 'slot_type' => 'afternoon'],
            ['role_id' => $machine, 'day_of_week' => 1, 'slot_type' => null],
            ['role_id' => $lead, 'day_of_week' => 2, 'slot_type' => 'night'],
            ['role_id' => $silo, 'day_of_week' => 7, 'slot_type' => 'night'],
        ];
        $schedule = $this->generateWeek(self::WEEK, roleSlotExclusions: $exclusions);

        $shiftIds = collect($problem['shifts'])->pluck('id')->all();
        $this->assertEmpty(array_intersect([
            "station|2027-01-03|day|{$l1}|{$oven}",
            "station|2027-01-03|afternoon|{$l1}|{$oven}",
            "station|2027-01-04|day|{$l2}|{$machine}",
            "station|2027-01-04|night|{$l2}|{$machine}",
            'lead|2027-01-05|night',
            'lead|2027-01-12|night',
        ], $shiftIds), 'no shift for what was left out, in the lookahead weeks too');
        $this->assertContains("station|2027-01-03|day|{$l1}|{$dough}", $shiftIds, 'the rest of the line still runs');
        $this->assertContains('lead|2027-01-05|day', $shiftIds);

        $left = ["{$oven}|2027-01-03|day", "{$oven}|2027-01-03|afternoon", "{$machine}|2027-01-04|day", "{$machine}|2027-01-04|night", "{$lead}|2027-01-05|night", "{$silo}|2027-01-03|night"];
        $placed = ShiftAssignment::query()->where('schedule_id', $schedule->id)->with('shiftPattern')->get()
            ->map(fn (ShiftAssignment $a) => "{$a->role_id}|{$a->work_date->format('Y-m-d')}|{$a->shiftPattern->slot_type}");
        $this->assertEmpty(array_intersect($left, $placed->all()), 'nothing placed on them');
        $this->assertTrue($placed->contains(fn (string $key) => str_starts_with($key, "{$silo}|")), 'silo watch still rides other shifts');

        $gaps = app(MandatoryCoverageChecker::class)->unresolvedBlockingSlots($schedule)
            ->map(fn ($slot) => "{$slot->role->id}|{$slot->workDate->format('Y-m-d')}|{$slot->shiftPattern->slot_type}");
        $this->assertEmpty(array_intersect($left, $gaps->all()), 'and none of them shows as a gap');
        $this->assertSame($exclusions, $schedule->fresh()->generated_scope['role_slot_exclusions']);
        $this->assertValidSchedule($schedule);
    }

    public function test_plans_with_the_real_planner_service(): void
    {
        $this->useRealPlanner();
        $this->people['Sezgin']->schedulingRoles()->updateExistingPivot($this->roles['machine']->id, ['is_preferred' => true]);
        $schedule = $this->generateWeek(self::WEEK);
        $assignments = ShiftAssignment::query()->where('schedule_id', $schedule->id)->with(['role', 'shiftPattern'])->get();

        $this->assertValidSchedule($schedule);
        $leadShifts = $assignments->filter(fn (ShiftAssignment $a) => $a->role_id === $this->roles['lead']->id)->map(fn (ShiftAssignment $a) => $a->work_date->format('Y-m-d').$a->shiftPattern->slot_type)->unique();
        $this->assertCount(19, $leadShifts, 'every lead shift covered');
        $this->assertSame(15, $this->blockingGaps($schedule), 'only the 15 station shifts no operator is left for');

        foreach ($this->people as $name => $person) {
            $own = $assignments->where('employee_id', $person->id);
            $this->assertSame((float) $person->contracted_hours_per_week, $own->unique(fn ($a) => $a->work_date->format('Y-m-d'))->count() * 8.0, "{$name} works their contract hours");
            $this->assertCount(1, $own->pluck('shiftPattern.slot_type')->unique(), "{$name} works one shift type");
        }
        $this->assertFalse($assignments->where('employee_id', $this->people['Sander']->id)->contains(fn ($a) => $a->work_date->isMonday()), 'Sander never on a Monday');
        $sezginStations = $assignments->where('employee_id', $this->people['Sezgin']->id)->filter(fn ($a) => $a->role->isStation());
        $this->assertSame([$this->roles['machine']->id], $sezginStations->pluck('role_id')->unique()->values()->all(), 'Sezgin stays on the station he prefers');

        // 6 x 5 lead shifts for 19 leaves 11 second leads, standing on shifts with an open
        // station so it can be given to them by hand. The leads split 2/2/2, so 4 day, 4
        // afternoon and 3 night shifts have one; open stations under all of them would need
        // at most 2 day, 2 afternoon and 3 night operators - 7 of the 8, who all work one type
        // at 40 hours. So one second lead has no open station on their shift.
        $secondLeads = $assignments->filter(fn (ShiftAssignment $a) => $a->role_id === $this->roles['lead']->id)
            ->countBy(fn (ShiftAssignment $a) => $a->work_date->format('Y-m-d').$a->shiftPattern->slot_type)
            ->filter(fn (int $leads) => $leads === 2)->keys();
        $openShifts = app(MandatoryCoverageChecker::class)->unresolvedBlockingSlots($schedule)->map(fn ($slot) => $slot->workDate->format('Y-m-d').$slot->shiftPattern->slot_type)->unique();
        $this->assertCount(11, $secondLeads);
        $this->assertCount(1, $secondLeads->diff($openShifts), 'every other second lead on a shift with an open station');
    }

    public function test_generates_a_second_scenario_for_a_week_that_already_has_an_approved_plan(): void
    {
        config(['planner.url' => 'http://planner.test']);
        Http::fake(['planner.test/plan' => fn (Request $request) => Http::response($this->simplePlan($request->data()))]);

        // A flexible-hours role is copied from last week's approved plan onto each weekday.
        $management = SchedulingRole::create(['name' => 'Production management', 'role_kind' => SchedulingRole::KIND_SECONDARY_TASK, 'attachment_type' => 'flexible', 'requires_coverage' => false, 'min_headcount' => 1, 'is_active' => true]);
        $manager = $this->person('Manager', 40);
        $sunday = Carbon::parse(self::WEEK);
        $lastWeek = Schedule::create(['week_start_date' => $sunday->copy()->subWeek()->toDateString(), 'status' => Schedule::STATUS_APPROVED, 'created_by' => User::factory()->create()->id]);
        ShiftAssignment::create(['schedule_id' => $lastWeek->id, 'employee_id' => $manager->id, 'line_id' => $this->lines['l1']->id, 'role_id' => $management->id, 'work_date' => $sunday->copy()->subWeek()->toDateString(), 'starts_at' => '08:00', 'ends_at' => '16:00', 'status' => ShiftAssignment::STATUS_CONFIRMED, 'source' => ShiftAssignment::SOURCE_AUTO_SUGGESTED]);

        $approved = $this->generateWeek(self::WEEK);
        $approved->update(['status' => Schedule::STATUS_APPROVED]);

        // Same planner answer, so the same people on the same stations and hours: the two
        // scenarios are alternatives, not one person booked twice.
        $scenario = $this->generateWeek(self::WEEK);

        $this->assertNotSame($approved->id, $scenario->id);
        $stations = fn (Schedule $schedule) => ShiftAssignment::query()->where('schedule_id', $schedule->id)->whereHas('role', fn ($q) => $q->where('role_kind', SchedulingRole::KIND_STATION))->count();
        $this->assertGreaterThan(0, $stations($approved));
        $this->assertSame($stations($approved), $stations($scenario));
        foreach ([$approved, $scenario] as $schedule) {
            $this->assertTrue(ShiftAssignment::query()->where('schedule_id', $schedule->id)->where('role_id', $management->id)->where('employee_id', $manager->id)->whereDate('work_date', $sunday)->exists(), "schedule {$schedule->id} copies last week's production management");
        }
    }

    public function test_still_refuses_two_overlapping_flexible_assignments_in_one_schedule(): void
    {
        $management = SchedulingRole::create(['name' => 'Production management', 'role_kind' => SchedulingRole::KIND_SECONDARY_TASK, 'attachment_type' => 'flexible', 'requires_coverage' => false, 'min_headcount' => 1, 'is_active' => true]);
        $admin = $this->admin();
        $schedule = Schedule::create(['week_start_date' => self::WEEK, 'status' => Schedule::STATUS_DRAFT, 'created_by' => $admin->id]);
        $payload = ['schedule_id' => $schedule->id, 'employee_id' => $this->people['Winfred']->id, 'line_id' => $this->lines['l1']->id, 'role_id' => $management->id, 'work_date' => self::WEEK, 'starts_at' => '08:00', 'ends_at' => '16:00'];

        $this->actingAs($admin)->postJson('/api/v1/shift-assignments', $payload)->assertOk();
        $this->actingAs($admin)->postJson('/api/v1/shift-assignments', [...$payload, 'starts_at' => '12:00', 'ends_at' => '18:00'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('employee_id');
    }

    public function test_refuses_when_the_planner_is_down_and_leaves_the_draft_alone(): void
    {
        config(['planner.url' => 'http://planner.test']);
        Http::fake(['planner.test/plan' => fn (Request $request) => Http::response($this->simplePlan($request->data()))]);
        $draft = $this->generateWeek(self::WEEK);
        $before = ShiftAssignment::query()->where('schedule_id', $draft->id)->orderBy('id')->pluck('id')->all();

        Http::fake(['planner.test/plan' => Http::failedConnection()]);

        $this->assertThrows(fn () => $this->generateWeek(self::WEEK, scheduleId: $draft->id), RosterPlannerUnavailableException::class);
        $this->assertNotEmpty($before);
        $this->assertSame($before, ShiftAssignment::query()->where('schedule_id', $draft->id)->orderBy('id')->pluck('id')->all(), 'the draft keeps every assignment');
    }

    public function test_refuses_without_a_configured_planner(): void
    {
        $this->assertThrows(fn () => $this->generateWeek(self::WEEK), RosterPlannerUnavailableException::class, 'not configured');
        $this->assertSame(0, Schedule::query()->count(), 'no draft is created');
    }

    public function test_generate_endpoint_queues_a_run_that_reports_the_schedule(): void
    {
        config(['planner.url' => 'http://planner.test']);
        Http::fake(['planner.test/plan' => fn (Request $request) => Http::response($this->simplePlan($request->data()))]);
        $admin = $this->admin();
        $draft = Schedule::create(['week_start_date' => self::WEEK, 'status' => Schedule::STATUS_DRAFT, 'created_by' => $admin->id]);

        $response = $this->actingAs($admin)->postJson('/api/v1/schedules/suggest', $this->generatePayload(['schedule_id' => $draft->id]));

        // The sync test queue has already run the job by the time the request answers.
        $response->assertStatus(202);
        $run = $this->getJson('/api/v1/schedules/suggest/'.$response->json('run.id'))->assertOk()->json('run');
        $this->assertSame('completed', $run['status']);
        $this->assertSame($draft->id, $run['schedule']['id']);
        $this->assertNotEmpty($run['schedule']['assignments']);
    }

    public function test_generate_run_reports_why_the_planner_could_not_answer(): void
    {
        config(['planner.url' => 'http://planner.test']);
        Http::fake(['planner.test/plan' => Http::failedConnection()]);

        $response = $this->actingAs($this->admin())->postJson('/api/v1/schedules/suggest', $this->generatePayload());

        $response->assertStatus(202);
        $run = $this->getJson('/api/v1/schedules/suggest/'.$response->json('run.id'))->assertOk()->json('run');
        $this->assertSame('failed', $run['status']);
        $this->assertStringContainsString('roster planner is not available', $run['message']);
        $this->assertNull($run['schedule']);
        $this->assertSame(0, Schedule::query()->count(), 'no draft is created');
    }

    public function test_generate_run_refuses_a_locked_schedule(): void
    {
        $admin = $this->admin();
        $locked = Schedule::create(['week_start_date' => self::WEEK, 'status' => Schedule::STATUS_APPROVED, 'created_by' => $admin->id]);

        $response = $this->actingAs($admin)->postJson('/api/v1/schedules/suggest', $this->generatePayload(['schedule_id' => $locked->id]));

        $run = $this->getJson('/api/v1/schedules/suggest/'.$response->json('run.id'))->json('run');
        $this->assertSame('failed', $run['status']);
        $this->assertStringContainsString('cannot be regenerated', $run['message']);
    }

    public function test_unknown_generate_run_is_not_found(): void
    {
        $this->actingAs($this->admin())->getJson('/api/v1/schedules/suggest/'.Str::uuid())->assertNotFound();
    }

    public function test_a_lead_alone_on_a_shift_still_takes_its_tasks(): void
    {
        config(['planner.url' => 'http://planner.test']);
        Http::fake(['planner.test/plan' => fn (Request $request) => Http::response($this->simplePlan($request->data()))]);
        [$dough, $oven, $machine, $lead, $silo] = collect(['dough', 'oven', 'machine', 'lead', 'silo'])->map(fn (string $key) => $this->roles[$key]->id)->all();

        // Every station off on Monday day - only the lead works that shift.
        $schedule = $this->generateWeek(self::WEEK, roleSlotExclusions: collect([$dough, $oven, $machine])
            ->map(fn (int $roleId) => ['role_id' => $roleId, 'day_of_week' => 1, 'slot_type' => 'day'])->all());

        $mondayDay = ShiftAssignment::query()->where('schedule_id', $schedule->id)->whereDate('work_date', '2027-01-04')
            ->whereHas('shiftPattern', fn ($q) => $q->where('slot_type', 'day'))->get();
        $leadId = $mondayDay->firstWhere('role_id', $lead)?->employee_id;
        $this->assertNotNull($leadId, 'the lead is planned');
        $this->assertSame($leadId, $mondayDay->firstWhere('role_id', $silo)?->employee_id, 'silo watch rides the lead');
        $this->assertValidSchedule($schedule);
    }

    /**
     * Generate through the planner service itself, on a one-week horizon with short stages;
     * the test is skipped where the service isn't reachable.
     */
    private function useRealPlanner(): void
    {
        config(['planner.url' => 'http://planner:8000', 'planner.stage_seconds' => array_fill_keys(array_keys(config('planner.stage_seconds')), 3)]);

        try {
            Http::timeout(2)->get('http://planner:8000/health')->throw();
        } catch (\Throwable) {
            $this->markTestSkipped('The planner service is not reachable from here.');
        }

        CompanySetting::current()->update(['planner_horizon_weeks' => 1]);
    }

    /**
     * Missing people on mandatory-coverage roles, as the schedule page reports them.
     */
    private function blockingGaps(Schedule $schedule): int
    {
        return app(MandatoryCoverageChecker::class)->unresolvedBlockingSlots($schedule)->sum('missingCount');
    }

    private function admin(): User
    {
        $this->seed(RoleSeeder::class);
        $admin = User::factory()->create();
        $admin->assignRole('admin');

        return $admin;
    }

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function generatePayload(array $overrides = []): array
    {
        return [
            'week_start_date' => self::WEEK,
            'line_ids' => collect($this->lines)->pluck('id')->all(),
            'slot_types' => ['day', 'afternoon', 'night'],
            'ranking_mode' => 'fair',
            ...$overrides,
        ];
    }

    /**
     * "lead|date|type" / "station|date|type|line|role" => "date|type|lead" / "date|type|roleId".
     */
    private function slotKey(string $shiftId): string
    {
        $parts = explode('|', $shiftId);

        return $parts[0] === 'lead' ? "{$parts[1]}|{$parts[2]}|lead" : "{$parts[1]}|{$parts[2]}|{$parts[4]}";
    }

    /**
     * A plain, valid answer to the problem Laravel sent - not a good plan, just a correct one
     * in the planner's format: in start order, each shift goes to the first people holding
     * its role who aren't working that day, keep this week's first shift type, are available,
     * and stay within their hours.
     *
     * @param  array<string, mixed>  $problem
     * @return array<string, mixed>
     */
    private function simplePlan(array $problem): array
    {
        $people = collect($problem['employees'])->keyBy('id');
        $worked = [];
        $minutes = [];
        $type = [];

        foreach (collect($problem['shifts'])->sortBy('start') as $shift) {
            $taken = 0;
            $length = Carbon::parse($shift['start'])->diffInMinutes(Carbon::parse($shift['end']));
            $weekday = Carbon::parse($shift['date'])->isoWeekday();

            foreach ($people as $id => $person) {
                if ($taken >= $shift['min']) {
                    break;
                }

                $free = in_array($shift['role'], $person['roles'], true)
                    && ! isset($worked[$id][$shift['date']])
                    && ($type[$id] ?? $shift['type']) === $shift['type']
                    && ($minutes[$id] ?? 0) + $length <= $person['max_hours'] * 60
                    && ! collect($person['unavailable'])->contains(fn (array $u) => $u['weekday'] === $weekday && in_array($u['type'], [null, $shift['type']], true));

                if ($free) {
                    $worked[$id][$shift['date']] = ['shift_id' => $shift['id'], 'date' => $shift['date'], 'type' => $shift['type']];
                    $minutes[$id] = ($minutes[$id] ?? 0) + $length;
                    $type[$id] = $shift['type'];
                    $taken++;
                }
            }
        }

        return [
            'status' => 'ok',
            'summary' => [],
            'totals' => $people->keys()->map(fn ($id) => ['employee_id' => $id])->values()->all(),
            'weeks' => [[
                'start' => $problem['horizon_start'],
                'employees' => collect($worked)->map(fn (array $days, $id) => [
                    'employee_id' => $id,
                    'types' => [$type[$id]],
                    'shifts' => collect($days)->filter(fn (array $s) => $s['date'] < Carbon::parse($problem['horizon_start'])->addWeek()->format('Y-m-d'))->values()->all(),
                ])->values()->all(),
            ]],
        ];
    }
}
