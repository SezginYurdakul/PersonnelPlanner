import type { CSSProperties } from 'react';
import type {
  EmployeeSchedule,
  EmployeeScheduleAssignment,
  EmployeeScheduleShiftNotice,
  EmployeeScheduleWeekState,
} from '../../types/employee-schedule';
import type { SlotType } from '../../types/lines';
import { isOnLeave, shiftNoticeFor, weekStateFor } from './DayStatus';

export type DayKind = 'loading' | 'shift' | 'leave' | 'notice' | 'off' | 'unplanned' | 'updating';

export interface DayInfo {
  kind: DayKind;
  mine: EmployeeScheduleAssignment[];
  notice: EmployeeScheduleShiftNotice | undefined;
  onLeave: boolean;
  weekState: EmployeeScheduleWeekState;
}

export const SLOT_STYLES: Record<SlotType, { chip: string; bar: string; icon: string }> = {
  day: { chip: 'bg-amber-100 text-amber-800', bar: 'border-l-amber-400', icon: 'fa-sun' },
  afternoon: { chip: 'bg-orange-100 text-orange-800', bar: 'border-l-orange-400', icon: 'fa-cloud-sun' },
  night: { chip: 'bg-indigo-100 text-indigo-700', bar: 'border-l-indigo-400', icon: 'fa-moon' },
};

export const WEEK_STATE_DOT: Record<EmployeeScheduleWeekState, string> = {
  published: 'bg-emerald-500',
  updating: 'bg-amber-400',
  unplanned: 'bg-slate-300',
};

// Light diagonal stripes: a week whose plan isn't out yet, readable at a glance as "not
// decided" rather than "free".
export const UNPLANNED_BACKGROUND: CSSProperties = {
  backgroundImage: 'repeating-linear-gradient(135deg, #f8fafc 0, #f8fafc 6px, #eef2f6 6px, #eef2f6 12px)',
};

/**
 * What one calendar day shows. Approved leave wins (it shows even in a week that isn't
 * planned yet), then a sick/late notice, then the employee's own shifts; a day without any of
 * those is a day off only in a published week - anywhere else the plan just isn't out.
 */
export function buildDayInfo(
  schedule: EmployeeSchedule | undefined,
  myAssignmentsByDate: Map<string, EmployeeScheduleAssignment[]>,
  date: string,
): DayInfo {
  const mine = myAssignmentsByDate.get(date) ?? [];
  const onLeave = isOnLeave(schedule?.leave_days ?? [], date);
  const notice = shiftNoticeFor(schedule?.shift_notices ?? [], date);
  const weekState = weekStateFor(schedule?.weeks ?? [], date);

  let kind: DayKind;
  if (!schedule) kind = 'loading';
  else if (onLeave) kind = 'leave';
  else if (notice) kind = 'notice';
  else if (mine.length > 0) kind = 'shift';
  else if (weekState === 'published') kind = 'off';
  else kind = weekState;

  return { kind, mine, notice, onLeave, weekState };
}

export interface DayCounts {
  work: number;
  off: number;
  leave: number;
}

export function countDays(dates: string[], infoFor: (date: string) => DayInfo): DayCounts {
  const counts: DayCounts = { work: 0, off: 0, leave: 0 };
  for (const date of dates) {
    const { kind } = infoFor(date);
    if (kind === 'shift') counts.work += 1;
    else if (kind === 'off') counts.off += 1;
    else if (kind === 'leave') counts.leave += 1;
  }
  return counts;
}

/**
 * The card background a day gets: the week's own look (striped while unplanned, amber while
 * being corrected) is kept even under approved leave, so such a week never reads as planned.
 */
export function dayBackground(info: DayInfo): { className: string; style?: CSSProperties } {
  const showsUnplanned = info.kind === 'unplanned' || (info.kind === 'leave' && info.weekState === 'unplanned');
  const showsUpdating = info.kind === 'updating' || (info.kind === 'leave' && info.weekState === 'updating');

  if (showsUnplanned) return { className: 'border-slate-200', style: UNPLANNED_BACKGROUND };
  if (showsUpdating) return { className: 'border-amber-200 bg-amber-50' };
  return { className: 'border-x-border bg-white' };
}
