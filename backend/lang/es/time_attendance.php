<?php

return [

    'import' => [
        'employee_not_found' => 'No se encontró ningún empleado que coincida con ":identifier".',
        'invalid_time_format' => 'No se pudieron leer los valores de fecha/hora de esta fila.',
        'clock_out_before_clock_in' => 'La hora de salida no es posterior a la hora de entrada.',
        'invalid_break_minutes' => 'Los minutos de descanso deben ser cero o más y no pueden superar el tiempo entre la entrada y la salida.',
        'invalid_break_interval' => 'Un intervalo de descanso no es válido o queda fuera del tiempo entre la entrada y la salida.',
    ],

    'break_exceeds_span' => 'Los minutos de descanso no pueden superar el tiempo entre la entrada y la salida.',

];
