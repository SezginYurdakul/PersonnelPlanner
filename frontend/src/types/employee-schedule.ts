import type { VisibilityScope } from './auth';
import type { SlotType } from './lines';

export interface EmployeeScheduleAssignment {
  id: number;
  work_date: string;
  employee: {
    id: number;
    first_name: string | null;
    last_name: string | null;
  };
  line: { id: number; name: string; code: string } | null;
  role: { id: number; name: string; role_kind: string; attachment_type: string | null } | null;
  shift_pattern: { id: number; slot_type: SlotType } | null;
  starts_at: string | null;
  ends_at: string | null;
  crosses_midnight: boolean;
}

export interface EmployeeScheduleLeaveDay {
  start_date: string | null;
  end_date: string | null;
}

export interface EmployeeScheduleShiftNotice {
  work_date: string | null;
  type: 'sick' | 'late';
  delay_minutes: number | null;
  status: 'submitted' | 'acknowledged';
}

/**
 * Whether a week's plan is out: `published` (approved - a day without a shift is a day off),
 * `updating` (an approved plan unlocked for a correction, its shifts hidden until approved
 * again) or `unplanned` (nothing approved yet).
 */
export type EmployeeScheduleWeekState = 'published' | 'updating' | 'unplanned';

export interface EmployeeScheduleWeek {
  week_start_date: string;
  state: EmployeeScheduleWeekState;
}

export interface EmployeeSchedule {
  week_start_date: string;
  range_end_date: string;
  visibility_scope: VisibilityScope;
  weeks: EmployeeScheduleWeek[];
  assignments: EmployeeScheduleAssignment[];
  leave_days: EmployeeScheduleLeaveDay[];
  shift_notices: EmployeeScheduleShiftNotice[];
}
