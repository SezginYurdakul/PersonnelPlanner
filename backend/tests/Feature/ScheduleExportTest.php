<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Leave\Models\LeaveRequest;
use App\Modules\Leave\Models\LeaveType;
use App\Modules\Lines\Models\SchedulingRole;
use App\Modules\Lines\Models\ShiftPattern;
use App\Modules\Scheduling\Models\Schedule;
use App\Modules\Scheduling\Models\ShiftAssignment;
use App\Modules\Staff\Models\Employee;
use Database\Seeders\LeaveTypeSeeder;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Collection;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Worksheet\PageSetup;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;
use Tests\Support\BuildsBakery;
use Tests\TestCase;

/**
 * The weekly plan to print, as PDF or Excel: a row per person, a column per day.
 */
class ScheduleExportTest extends TestCase
{
    use BuildsBakery;
    use RefreshDatabase;

    private User $admin;

    private Schedule $schedule;

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildBakery();
        $this->seed([RoleSeeder::class, LeaveTypeSeeder::class]);
        $this->admin = User::factory()->create();
        $this->admin->assignRole('admin');
        $this->schedule = Schedule::create(['week_start_date' => '2027-01-03', 'status' => Schedule::STATUS_APPROVED, 'created_by' => $this->admin->id]);

        // Erdal leads Line 1's Sunday day shift and watches the silo during it; Kevin is on
        // Dough on Monday's night shift; Heinrick is on annual leave Tuesday and Wednesday;
        // Menno only does a task of no line, like production management.
        $this->people['Menno'] = $this->person('Menno', 40, roles: ['silo']);
        $this->assign($this->people['Erdal'], 'day', '2027-01-03', $this->roles['lead']);
        $this->assign($this->people['Erdal'], 'day', '2027-01-03', $this->roles['silo']);
        $this->assign($this->people['Kevin'], 'night', '2027-01-04', $this->roles['dough']);
        LeaveRequest::create(['employee_id' => $this->people['Heinrick']->id, 'leave_type_id' => LeaveType::vakantie()->id, 'start_date' => '2027-01-05', 'end_date' => '2027-01-06', 'status' => LeaveRequest::STATUS_APPROVED]);
    }

    public function test_exports_the_week_per_person_ready_to_print(): void
    {
        $sheet = $this->downloadSheet();
        $rows = $this->rowsByFirstCell($sheet);

        $this->assertSame('Week 1 · 3 Jan – 9 Jan 2027', $sheet->getCell('A1')->getValue());
        $this->assertSame(['Employee', 'Sun 3 Jan', 'Mon 4 Jan', 'Tue 5 Jan', 'Wed 6 Jan', 'Thu 7 Jan', 'Fri 8 Jan', 'Sat 9 Jan', 'Hours'], $sheet->rangeToArray('A3:I3')[0]);

        $this->assertSame(["08:00–16:00\nShift lead, Silo watch", 'Off', '8 / 40'], [$rows['Erdal Test'][1], $rows['Erdal Test'][2], $rows['Erdal Test'][8]]);
        $this->assertSame(['Off', "00:00–08:00\nLine 1 Dough", '8 / 40'], [$rows['Kevin Test'][1], $rows['Kevin Test'][2], $rows['Kevin Test'][8]]);
        $this->assertSame(['Off', 'Annual Leave - Vakantie', 'Annual Leave - Vakantie', '0 / 16'], [$rows['Heinrick Test'][1], $rows['Heinrick Test'][3], $rows['Heinrick Test'][4], $rows['Heinrick Test'][8]]);

        // Management first, then the leads, then each line with who works it, then the rest.
        $order = $rows->keys()->flip();
        $this->assertTrue($order['Management'] < $order['Menno Test'] && $order['Menno Test'] < $order['Shift leads']);
        $this->assertTrue($order['Shift leads'] < $order['Erdal Test'] && $order['Erdal Test'] < $order['Line 1']);
        $this->assertTrue($order['Line 1'] < $order['Kevin Test'] && $order['Kevin Test'] < $order['Other'] && $order['Other'] < $order['Heinrick Test']);

        $pageSetup = $sheet->getPageSetup();
        $this->assertSame([PageSetup::ORIENTATION_LANDSCAPE, PageSetup::PAPERSIZE_A4, 1, 0, [1, 3]], [
            $pageSetup->getOrientation(), $pageSetup->getPaperSize(), $pageSetup->getFitToWidth(), $pageSetup->getFitToHeight(), $pageSetup->getRowsToRepeatAtTop(),
        ]);
    }

    public function test_exports_the_week_in_the_language_asked_for(): void
    {
        $sheet = $this->downloadSheet('nl');

        $this->assertSame(['Medewerker', 'zo. 3 jan.'], $sheet->rangeToArray('A3:B3')[0]);
        $this->assertSame('Vrij', $this->rowsByFirstCell($sheet)['Kevin Test'][1]);
    }

    public function test_exports_the_week_as_a_pdf(): void
    {
        $response = $this->actingAs($this->admin)->get("/api/v1/schedules/{$this->schedule->id}/export/pdf")
            ->assertOk()
            ->assertHeader('content-type', 'application/pdf')
            ->assertDownload('plan_week-1_2027-01-03.pdf');

        $this->assertStringStartsWith('%PDF', $response->getContent());
    }

    private function assign(Employee $employee, string $slotType, string $workDate, SchedulingRole $role): void
    {
        ShiftAssignment::create([
            'schedule_id' => $this->schedule->id,
            'employee_id' => $employee->id,
            'line_id' => $this->lines['l1']->id,
            'shift_pattern_id' => ShiftPattern::query()->where('shift_pattern_group_id', $this->lines['l1']->shift_pattern_group_id)->where('slot_type', $slotType)->sole()->id,
            'work_date' => $workDate,
            'role_id' => $role->id,
            'status' => ShiftAssignment::STATUS_PROPOSED,
            'source' => ShiftAssignment::SOURCE_AUTO_SUGGESTED,
        ]);
    }

    private function downloadSheet(?string $locale = null): Worksheet
    {
        $response = $this->actingAs($this->admin)
            ->get("/api/v1/schedules/{$this->schedule->id}/export/excel".($locale ? "?locale={$locale}" : ''))
            ->assertOk()
            ->assertDownload('plan_week-1_2027-01-03.xlsx');

        return IOFactory::load($response->getFile()->getPathname())->getActiveSheet();
    }

    /**
     * @return Collection<string, array<int, mixed>>
     */
    private function rowsByFirstCell(Worksheet $sheet): Collection
    {
        return collect($sheet->toArray())->filter(fn (array $row) => $row[0] !== null)->keyBy(fn (array $row) => (string) $row[0]);
    }
}
