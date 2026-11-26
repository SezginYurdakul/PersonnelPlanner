<?php

return [

    'import' => [
        'employee_not_found' => 'No employee found matching ":identifier".',
        'invalid_time_format' => 'Could not read the date/time values for this row.',
        'clock_out_before_clock_in' => 'Clock-out time is not after clock-in time.',
        'invalid_break_minutes' => 'Break minutes must be zero or more, and cannot exceed the clock-in to clock-out span.',
        'invalid_break_interval' => 'A break interval is invalid or falls outside the clock-in to clock-out span.',
    ],

    'break_exceeds_span' => 'Break minutes cannot exceed the clock-in to clock-out span.',

];
