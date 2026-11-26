<?php

return [

    'locked' => 'Deze planning is vergrendeld en kan in de huidige status niet worden bewerkt.',
    'submit_only_draft' => 'Alleen een conceptplanning kan ter beoordeling worden ingediend.',
    'approve_only_proposed' => 'Alleen een planning die ter beoordeling is ingediend, kan worden goedgekeurd.',
    'another_approved' => 'Er is al een andere planning voor deze week goedgekeurd. Wijs die af of verwijder die voordat je deze goedkeurt.',
    'reject_only_proposed' => 'Alleen een planning die ter beoordeling is ingediend, kan worden afgewezen.',
    'unlock_only_approved' => 'Alleen een goedgekeurde planning kan worden ontgrendeld.',
    'delete_proposed' => 'Een planning die ter beoordeling is ingediend, kan niet worden verwijderd - wijs hem eerst af.',
    'delete_approved' => 'Een goedgekeurde planning kan niet worden verwijderd.',
    'unfilled_mandatory' => 'Deze planning heeft verplichte stations die niet bezet zijn en kan niet worden goedgekeurd.',
    'leave_conflicts' => 'Deze planning deelt medewerkers in die goedgekeurd verlof hebben of zich ziek hebben gemeld, en kan niet worden goedgekeurd.',

    'role_other_line' => 'Deze rol hoort bij een andere lijn dan de toewijzing.',
    'overlapping_station' => 'Deze medewerker heeft op deze dag al een overlappende stationstoewijzing.',
    'overlapping_flexible' => 'Deze medewerker heeft op deze dag al een overlappende toewijzing met flexibele uren.',
    'task_needs_station' => 'Een neventaak vereist een overlappende stationstoewijzing voor dezelfde medewerker en dag.',

    'regenerate_locked' => 'Deze planning is vergrendeld en kan in de huidige status niet opnieuw worden gegenereerd.',
    'regenerate_approved' => 'Deze planning is eerder goedgekeurd; hij kan alleen handmatig worden bewerkt, niet opnieuw gegenereerd.',
    'run_unknown' => 'Deze genereeropdracht is onbekend of verlopen.',
    'generate_failed' => 'De planning kon niet worden gegenereerd. Probeer het opnieuw.',

    'planner_unavailable' => 'De roosterplanner is niet beschikbaar, dus er is geen planning gegenereerd: :reason. Probeer het over een minuut opnieuw; blijft het mislukken, dan moet de plannerservice worden gecontroleerd.',
    'planner_not_configured' => 'de plannerservice is niet geconfigureerd (PLANNER_URL)',
    'planner_unreachable' => 'de plannerservice was niet bereikbaar of antwoordde niet op tijd',
    'planner_error' => 'de plannerservice gaf een fout (:status)',
    'planner_error_message' => 'de plannerservice gaf een fout (:status: :message)',

    'rule_max_weekly_hours' => 'Zou de weekuren met :hours uur overschrijden',
    'rule_rest_before' => 'Slechts :hours uur rust sinds de vorige dienst',
    'rule_rest_after' => 'Slechts :hours uur rust voor de volgende dienst',

    'not_qualified_for' => 'Niet bevoegd voor :role',
    'not_qualified' => 'Niet bevoegd voor deze rol',
    'excluded_from' => 'Uitgesloten van :role',
    'excluded' => 'Uitgesloten van deze rol',
    'unavailable_slot' => 'Niet beschikbaar gemarkeerd voor deze dag/dienst',
    'needs_times' => 'Deze rol vereist een begin- en eindtijd.',

];
