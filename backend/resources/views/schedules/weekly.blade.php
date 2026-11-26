{{--
    The printable weekly plan (WeeklyScheduleSheetService), shared by the PDF and the Excel
    export. Excel reads only inline styles, so colours and weights are inline; the <style>
    block is for the PDF.
--}}
@php
    $schedule = $sheet->schedule;
    $locale = app()->getLocale();
    $first = $sheet->days[0];
    $last = $sheet->days[6];
    $slotColors = ['day' => '#fef3c7', 'afternoon' => '#ffedd5', 'night' => '#e0e7ff'];
    $hours = fn (float $value) => rtrim(rtrim(number_format($value, 1, '.', ''), '0'), '.');
    $subtitle = collect([
        __('schedule_export.status.'.$schedule->status),
        $schedule->version > 1 ? __('schedule_export.version', ['version' => $schedule->version]) : null,
        $schedule->label,
    ])->filter()->implode(' · ');
@endphp
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <style>
        @page { margin: 8mm; }
        body { font-family: 'DejaVu Sans', sans-serif; font-size: 8px; color: #1f2937; }
        table { width: 100%; border-collapse: collapse; table-layout: fixed; }
        th, td { border: 1px solid #9ca3af; padding: 3px 4px; vertical-align: top; text-align: left; }
        thead { display: table-header-group; }
        tr { page-break-inside: avoid; }
    </style>
</head>
<body>
    <table>
        <thead>
            <tr>
                <th colspan="9" style="border: none; font-size: 13px; font-weight: bold; padding: 0 0 2px;">
                    {{ __('schedule_export.title', ['week' => $sheet->weekNumber]) }} · {{ $first->locale($locale)->translatedFormat('j M') }} – {{ $last->locale($locale)->translatedFormat('j M Y') }}
                </th>
            </tr>
            <tr>
                <th colspan="9" style="border: none; font-weight: normal; color: #4b5563; padding: 0 0 6px;">{{ $subtitle }}</th>
            </tr>
            <tr>
                <th style="width: 15%; background-color: #f3f4f6; font-weight: bold;">{{ __('schedule_export.employee') }}</th>
                @foreach ($sheet->days as $day)
                    <th style="width: 11%; background-color: #f3f4f6; font-weight: bold;">{{ $day->locale($locale)->translatedFormat('D j M') }}</th>
                @endforeach
                <th style="width: 8%; background-color: #f3f4f6; font-weight: bold; text-align: right;">{{ __('schedule_export.hours') }}</th>
            </tr>
        </thead>
        <tbody>
            @foreach ($sheet->groups as $group)
                <tr>
                    <td colspan="9" style="background-color: #d1d5db; font-weight: bold;">{{ $group['title'] }}</td>
                </tr>
                @foreach ($group['rows'] as $row)
                    <tr>
                        <td style="font-weight: bold;">{{ $row->name }}</td>
                        @foreach ($sheet->days as $day)
                            @php
                                $cell = $row->cells[$day->toDateString()];
                                $background = match (true) {
                                    $cell['leave_slug'] === \App\Modules\Leave\Models\LeaveType::SLUG_ZIEK => '#fee2e2',
                                    $cell['leave'] !== null => '#cffafe',
                                    default => $slotColors[$cell['slot_type']] ?? null,
                                };
                            @endphp
                            @php($isOff = $cell['times'] === [] && $cell['leave'] === null)
                            <td style="{{ $background ? "background-color: {$background};" : '' }}{{ $isOff ? 'color: #9ca3af;' : '' }}">
                                @if ($isOff)
                                    {{ __('schedule_export.off') }}
                                @else
                                    {!! collect([...$cell['times'], implode(', ', $cell['roles']), $cell['leave']])->filter()->map(fn ($line) => e($line))->implode('<br>') !!}
                                @endif
                            </td>
                        @endforeach
                        <td style="text-align: right;">{{ $hours($row->hours) }}@if ($row->contractHours !== null) / {{ $hours($row->contractHours) }}@endif</td>
                    </tr>
                @endforeach
            @endforeach
        </tbody>
    </table>
</body>
</html>
