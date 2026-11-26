<?php

return [

    'locked' => 'This schedule is locked and cannot be edited in its current status.',
    'submit_only_draft' => 'Only a draft schedule can be submitted for review.',
    'approve_only_proposed' => 'Only a schedule submitted for review can be approved.',
    'another_approved' => 'Another schedule for this week has already been approved. Reject or delete it before approving this one.',
    'reject_only_proposed' => 'Only a schedule submitted for review can be rejected.',
    'unlock_only_approved' => 'Only an approved schedule can be unlocked.',
    'delete_proposed' => 'A schedule submitted for review cannot be deleted - reject it first.',
    'delete_approved' => 'An approved schedule cannot be deleted.',
    'unfilled_mandatory' => 'This schedule has unfilled mandatory-coverage stations and cannot be approved.',
    'leave_conflicts' => 'This schedule assigns employees who are on approved leave or reported sick, and cannot be approved.',

    'role_other_line' => 'This role belongs to a different line than the assignment.',
    'overlapping_station' => 'This employee already holds an overlapping station assignment on this day.',
    'overlapping_flexible' => 'This employee already holds an overlapping flexible-hours assignment on this day.',
    'task_needs_station' => 'A secondary task requires an overlapping station assignment for the same employee and day.',

    'regenerate_locked' => 'This schedule is locked and cannot be regenerated in its current status.',
    'regenerate_approved' => 'This schedule was previously approved; it can only be edited manually, not regenerated.',
    'run_unknown' => 'This generate run is unknown or has expired.',
    'generate_failed' => 'The schedule could not be generated. Please try again.',

    'planner_unavailable' => 'The roster planner is not available, so no schedule was generated: :reason. Try again in a minute; if it keeps failing, the planner service needs checking.',
    'planner_not_configured' => 'the planner service is not configured (PLANNER_URL)',
    'planner_unreachable' => 'the planner service could not be reached or did not answer in time',
    'planner_error' => 'the planner service answered with an error (:status)',
    'planner_error_message' => 'the planner service answered with an error (:status: :message)',

    'rule_max_weekly_hours' => 'Would exceed the weekly hours by :hours h',
    'rule_rest_before' => 'Only :hours h rest since the previous shift',
    'rule_rest_after' => 'Only :hours h rest before the next shift',

    'not_qualified_for' => 'Not qualified for :role',
    'not_qualified' => 'Not qualified for this role',
    'excluded_from' => 'Excluded from :role',
    'excluded' => 'Excluded from this role',
    'unavailable_slot' => 'Marked unavailable for this day/shift',
    'needs_times' => 'This role requires a start and end time.',

];
