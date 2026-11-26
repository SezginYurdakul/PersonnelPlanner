<?php

namespace App\Modules\Scheduling\Exports;

use App\Modules\Scheduling\DTOs\WeeklyScheduleSheetData;
use Illuminate\Contracts\View\View;
use Maatwebsite\Excel\Concerns\FromView;
use Maatwebsite\Excel\Concerns\WithColumnWidths;
use Maatwebsite\Excel\Concerns\WithEvents;
use Maatwebsite\Excel\Concerns\WithTitle;
use Maatwebsite\Excel\Events\AfterSheet;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Border;
use PhpOffice\PhpSpreadsheet\Worksheet\PageSetup;

/**
 * The weekly plan as an Excel sheet ready to print: from the same view as the PDF, on A4
 * landscape, one page wide, with the title and day headers repeated on every page.
 */
final readonly class WeeklyScheduleExport implements FromView, WithColumnWidths, WithEvents, WithTitle
{
    /** The title, the status line and the day headers. */
    private const HEADER_ROWS = 3;

    public function __construct(private WeeklyScheduleSheetData $sheet) {}

    public function view(): View
    {
        return view('schedules.weekly', ['sheet' => $this->sheet]);
    }

    public function title(): string
    {
        return __('schedule_export.title', ['week' => $this->sheet->weekNumber]);
    }

    /**
     * @return array<string, int>
     */
    public function columnWidths(): array
    {
        return ['A' => 22, 'B' => 17, 'C' => 17, 'D' => 17, 'E' => 17, 'F' => 17, 'G' => 17, 'H' => 17, 'I' => 9];
    }

    /**
     * @return array<class-string, callable>
     */
    public function registerEvents(): array
    {
        return [
            AfterSheet::class => function (AfterSheet $event): void {
                $worksheet = $event->sheet->getDelegate();
                $table = 'A'.self::HEADER_ROWS.':I'.$worksheet->getHighestRow();

                $worksheet->getPageSetup()
                    ->setOrientation(PageSetup::ORIENTATION_LANDSCAPE)
                    ->setPaperSize(PageSetup::PAPERSIZE_A4)
                    ->setFitToWidth(1)
                    ->setFitToHeight(0)
                    ->setRowsToRepeatAtTopByStartAndEnd(1, self::HEADER_ROWS);
                $worksheet->getPageMargins()->setTop(0.4)->setBottom(0.4)->setLeft(0.3)->setRight(0.3);

                $worksheet->getStyle($table)->getAlignment()->setWrapText(true)->setVertical(Alignment::VERTICAL_TOP);
                $worksheet->getStyle($table)->getBorders()->getAllBorders()->setBorderStyle(Border::BORDER_THIN)->getColor()->setRGB('9CA3AF');
                $worksheet->freezePane('B'.(self::HEADER_ROWS + 1));
            },
        ];
    }
}
