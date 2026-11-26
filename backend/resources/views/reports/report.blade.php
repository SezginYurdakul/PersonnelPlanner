<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <style>
        body { font-family: sans-serif; font-size: 12px; color: #1f2937; }
        h1 { font-size: 16px; margin-bottom: 4px; }
        h2 { font-size: 13px; margin-top: 24px; margin-bottom: 8px; }
        p.period { color: #6b7280; margin-top: 0; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
        th, td { border: 1px solid #d1d5db; padding: 6px 8px; text-align: left; }
        th { background-color: #f3f4f6; }
        td.numeric, th.numeric { text-align: right; }
    </style>
</head>
<body>
    <h1>Bakkerij X - {{ __('reporting.title') }}</h1>
    <p class="period">{{ __('reporting.period', ['from' => $period->startDate->toDateString(), 'to' => $period->endDate->toDateString()]) }}</p>

    <h2>{{ __('reporting.headcount_title') }}</h2>
    <table>
        <thead>
            <tr>
                <th>{{ __('reporting.date') }}</th>
                <th>{{ __('reporting.line') }}</th>
                <th>{{ __('reporting.shift') }}</th>
                <th class="numeric">{{ __('reporting.headcount') }}</th>
            </tr>
        </thead>
        <tbody>
            @forelse ($headcount as $row)
                <tr>
                    <td>{{ $row->workDate }}</td>
                    <td>{{ $row->lineName }}</td>
                    <td>{{ $row->shiftPatternId === null ? __('reporting.own_hours') : $row->shiftPatternName }}</td>
                    <td class="numeric">{{ $row->headcount }}</td>
                </tr>
            @empty
                <tr>
                    <td colspan="4">{{ __('reporting.no_data') }}</td>
                </tr>
            @endforelse
        </tbody>
    </table>

    <h2>{{ __('reporting.cost_title') }}</h2>
    <table>
        <thead>
            <tr>
                <th>{{ __('reporting.type') }}</th>
                <th>{{ __('reporting.agency') }}</th>
                <th class="numeric">{{ __('reporting.total_hours') }}</th>
                <th class="numeric">{{ __('reporting.total_cost') }}</th>
            </tr>
        </thead>
        <tbody>
            @forelse ($costBreakdown as $row)
                <tr>
                    <td>{{ $row->employeeType === 'vast' ? __('reporting.permanent') : __('reporting.agency_staff') }}</td>
                    <td>{{ $row->agencyName ?? '—' }}</td>
                    <td class="numeric">{{ number_format($row->totalHours, 2) }}</td>
                    <td class="numeric">{{ number_format($row->totalCost, 2) }}</td>
                </tr>
            @empty
                <tr>
                    <td colspan="4">{{ __('reporting.no_data') }}</td>
                </tr>
            @endforelse
        </tbody>
    </table>
</body>
</html>
