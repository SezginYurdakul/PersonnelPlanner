<?php

return [

    'locked' => 'Acest plan este blocat și nu poate fi editat în starea actuală.',
    'submit_only_draft' => 'Doar un plan în ciornă poate fi trimis spre aprobare.',
    'approve_only_proposed' => 'Doar un plan trimis spre aprobare poate fi aprobat.',
    'another_approved' => 'Un alt plan pentru această săptămână a fost deja aprobat. Respinge-l sau șterge-l înainte de a-l aproba pe acesta.',
    'reject_only_proposed' => 'Doar un plan trimis spre aprobare poate fi respins.',
    'unlock_only_approved' => 'Doar un plan aprobat poate fi deblocat.',
    'delete_proposed' => 'Un plan trimis spre aprobare nu poate fi șters - respinge-l mai întâi.',
    'delete_approved' => 'Un plan aprobat nu poate fi șters.',
    'unfilled_mandatory' => 'Acest plan are posturi obligatorii neocupate și nu poate fi aprobat.',
    'leave_conflicts' => 'Acest plan alocă angajați care sunt în concediu aprobat sau și-au anunțat boala, și nu poate fi aprobat.',

    'role_other_line' => 'Acest rol aparține altei linii decât cea a atribuirii.',
    'overlapping_station' => 'Acest angajat are deja în această zi o atribuire la un post care se suprapune.',
    'overlapping_flexible' => 'Acest angajat are deja în această zi o atribuire cu program flexibil care se suprapune.',
    'task_needs_station' => 'O sarcină secundară necesită o atribuire la un post care se suprapune, pentru același angajat și aceeași zi.',

    'regenerate_locked' => 'Acest plan este blocat și nu poate fi regenerat în starea actuală.',
    'regenerate_approved' => 'Acest plan a fost aprobat anterior; poate fi editat doar manual, nu regenerat.',
    'run_unknown' => 'Această generare este necunoscută sau a expirat.',
    'generate_failed' => 'Planul nu a putut fi generat. Încearcă din nou.',

    'planner_unavailable' => 'Planificatorul de ture nu este disponibil, așa că nu s-a generat niciun plan: :reason. Încearcă din nou peste un minut; dacă eroarea persistă, serviciul planificatorului trebuie verificat.',
    'planner_not_configured' => 'serviciul planificatorului nu este configurat (PLANNER_URL)',
    'planner_unreachable' => 'serviciul planificatorului nu a putut fi contactat sau nu a răspuns la timp',
    'planner_error' => 'serviciul planificatorului a răspuns cu o eroare (:status)',
    'planner_error_message' => 'serviciul planificatorului a răspuns cu o eroare (:status: :message)',

    'rule_max_weekly_hours' => 'Ar depăși orele săptămânale cu :hours h',
    'rule_rest_before' => 'Doar :hours h de odihnă de la tura anterioară',
    'rule_rest_after' => 'Doar :hours h de odihnă până la tura următoare',

    'not_qualified_for' => 'Necalificat pentru :role',
    'not_qualified' => 'Necalificat pentru acest rol',
    'excluded_from' => 'Exclus de la :role',
    'excluded' => 'Exclus de la acest rol',
    'unavailable_slot' => 'Marcat ca indisponibil pentru această zi/tură',
    'needs_times' => 'Acest rol necesită o oră de început și de sfârșit.',

];
