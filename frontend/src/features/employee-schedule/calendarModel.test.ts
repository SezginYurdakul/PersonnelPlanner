import { describe, expect, it } from 'vitest';
import type { EmployeeSchedule, EmployeeScheduleAssignment } from '../../types/employee-schedule';
import { buildDayInfo, countDays, dayBackground, type DayKind } from './calendarModel';

const shift = (workDate: string) => ({ work_date: workDate }) as EmployeeScheduleAssignment;

const schedule: EmployeeSchedule = {
  week_start_date: '2026-09-20',
  range_end_date: '2026-10-10',
  visibility_scope: 'own',
  weeks: [
    { week_start_date: '2026-09-20', state: 'published' },
    { week_start_date: '2026-09-27', state: 'updating' },
    { week_start_date: '2026-10-04', state: 'unplanned' },
  ],
  assignments: [],
  leave_days: [
    { start_date: '2026-09-22', end_date: '2026-09-23' },
    { start_date: '2026-10-05', end_date: '2026-10-05' },
  ] as EmployeeSchedule['leave_days'],
  shift_notices: [{ work_date: '2026-09-24', type: 'sick', delay_minutes: null, status: 'submitted' }] as EmployeeSchedule['shift_notices'],
};

const mine = new Map(['2026-09-20', '2026-09-22', '2026-09-24'].map((date) => [date, [shift(date)]]));
const infoFor = (date: string) => buildDayInfo(schedule, mine, date);

describe('buildDayInfo', () => {
  it.each<[string, DayKind, string]>([
    ['2026-09-20', 'shift', 'an own shift'],
    ['2026-09-21', 'off', 'nothing in a published week'],
    ['2026-09-22', 'leave', 'leave, also over a shift'],
    ['2026-09-24', 'notice', 'reported sick for a shift'],
    ['2026-09-28', 'updating', 'nothing in a week being corrected'],
    ['2026-10-06', 'unplanned', 'nothing in a week without a plan'],
    ['2026-10-05', 'leave', 'leave in a week without a plan'],
    ['2026-11-01', 'unplanned', 'a day outside the answered weeks'],
  ])('%s is %s: %s', (date, kind) => {
    expect(infoFor(date).kind).toBe(kind);
  });

  it('is loading until the schedule is there', () => {
    expect(buildDayInfo(undefined, new Map(), '2026-09-20').kind).toBe('loading');
  });
});

it('counts work days, days off and leave, and nothing for weeks that are not published', () => {
  const dates = ['2026-09-20', '2026-09-21', '2026-09-22', '2026-09-23', '2026-09-24', '2026-09-28', '2026-10-06'];

  expect(countDays(dates, infoFor)).toEqual({ work: 1, off: 1, leave: 2 });
});

it('keeps an unplanned week striped under leave', () => {
  expect(dayBackground(infoFor('2026-10-05')).style).toBeDefined();
  expect(dayBackground(infoFor('2026-09-22')).style).toBeUndefined();
});
