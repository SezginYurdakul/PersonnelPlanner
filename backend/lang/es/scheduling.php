<?php

return [

    'locked' => 'Este plan está bloqueado y no se puede editar en su estado actual.',
    'submit_only_draft' => 'Solo un plan en borrador se puede enviar a revisión.',
    'approve_only_proposed' => 'Solo un plan enviado a revisión se puede aprobar.',
    'another_approved' => 'Ya se ha aprobado otro plan para esta semana. Recházalo o elimínalo antes de aprobar este.',
    'reject_only_proposed' => 'Solo un plan enviado a revisión se puede rechazar.',
    'unlock_only_approved' => 'Solo un plan aprobado se puede desbloquear.',
    'delete_proposed' => 'Un plan enviado a revisión no se puede eliminar; recházalo primero.',
    'delete_approved' => 'Un plan aprobado no se puede eliminar.',
    'unfilled_mandatory' => 'Este plan tiene puestos de cobertura obligatoria sin cubrir y no se puede aprobar.',
    'leave_conflicts' => 'Este plan asigna a empleados que tienen vacaciones aprobadas o se han dado de baja por enfermedad, y no se puede aprobar.',

    'role_other_line' => 'Este rol pertenece a una línea distinta de la de la asignación.',
    'overlapping_station' => 'Este empleado ya tiene una asignación de puesto que se solapa en este día.',
    'overlapping_flexible' => 'Este empleado ya tiene una asignación de horario flexible que se solapa en este día.',
    'task_needs_station' => 'Una tarea secundaria requiere una asignación de puesto que se solape para el mismo empleado y día.',

    'regenerate_locked' => 'Este plan está bloqueado y no se puede volver a generar en su estado actual.',
    'regenerate_approved' => 'Este plan ya se aprobó antes; solo se puede editar manualmente, no volver a generar.',
    'run_unknown' => 'Esta generación es desconocida o ha caducado.',
    'generate_failed' => 'No se pudo generar el plan. Inténtalo de nuevo.',

    'planner_unavailable' => 'El planificador de turnos no está disponible, así que no se generó ningún plan: :reason. Inténtalo de nuevo en un minuto; si sigue fallando, hay que revisar el servicio del planificador.',
    'planner_not_configured' => 'el servicio del planificador no está configurado (PLANNER_URL)',
    'planner_unreachable' => 'no se pudo contactar con el servicio del planificador o no respondió a tiempo',
    'planner_error' => 'el servicio del planificador respondió con un error (:status)',
    'planner_error_message' => 'el servicio del planificador respondió con un error (:status: :message)',

    'rule_max_weekly_hours' => 'Superaría las horas semanales en :hours h',
    'rule_rest_before' => 'Solo :hours h de descanso desde el turno anterior',
    'rule_rest_after' => 'Solo :hours h de descanso antes del turno siguiente',

    'not_qualified_for' => 'No cualificado para :role',
    'not_qualified' => 'No cualificado para este rol',
    'excluded_from' => 'Excluido de :role',
    'excluded' => 'Excluido de este rol',
    'unavailable_slot' => 'Marcado como no disponible para este día/turno',
    'needs_times' => 'Este rol requiere una hora de inicio y de fin.',

];
