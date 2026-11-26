<?php

namespace App\Modules\Scheduling\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Scheduling\DTOs\WeeklyScheduleSheetData;
use App\Modules\Scheduling\Exports\WeeklyScheduleExport;
use App\Modules\Scheduling\Models\Schedule;
use App\Modules\Scheduling\Services\WeeklyScheduleSheetService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Maatwebsite\Excel\Facades\Excel;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

/**
 * The weekly plan to print, as PDF or Excel - one row per person (ProjectPlan.md §12.8).
 */
class ScheduleExportController extends Controller
{
    public function __construct(private readonly WeeklyScheduleSheetService $sheets) {}

    public function pdf(Request $request, Schedule $schedule): Response
    {
        $sheet = $this->sheetFor($request, $schedule);

        return Pdf::loadView('schedules.weekly', ['sheet' => $sheet])
            ->setPaper('a4', 'landscape')
            ->setOption('enable_font_subsetting', true)
            ->download($this->filename($sheet, 'pdf'));
    }

    public function excel(Request $request, Schedule $schedule): BinaryFileResponse
    {
        $sheet = $this->sheetFor($request, $schedule);

        return Excel::download(new WeeklyScheduleExport($sheet), $this->filename($sheet, 'xlsx'));
    }

    /**
     * In the language asked for, the app's default otherwise: the labels and day names.
     */
    private function sheetFor(Request $request, Schedule $schedule): WeeklyScheduleSheetData
    {
        $validated = $request->validate(['locale' => ['sometimes', 'string', 'in:en,tr,nl,es,ro,uk']]);
        app()->setLocale($validated['locale'] ?? config('app.locale'));

        return $this->sheets->build($schedule);
    }

    private function filename(WeeklyScheduleSheetData $sheet, string $extension): string
    {
        return "plan_week-{$sheet->weekNumber}_{$sheet->schedule->week_start_date->toDateString()}.{$extension}";
    }
}
