import dayjs from 'dayjs';
import { describe, expect, it } from 'vitest';
import { formatWeekLabel, getMonthGridWeeks, getWeekStart, isoWeekNumber } from './week';

describe('getWeekStart', () => {
  it.each([
    ['sunday', '2026-09-20', '2026-09-20'],
    ['sunday', '2026-09-23', '2026-09-20'],
    ['sunday', '2026-09-26', '2026-09-20'],
    ['monday', '2026-09-20', '2026-09-14'],
    ['monday', '2026-09-21', '2026-09-21'],
    ['monday', '2026-09-27', '2026-09-21'],
  ] as const)('with weeks from %s, %s is in the week of %s', (weekStartDay, date, expected) => {
    expect(getWeekStart(weekStartDay, dayjs(date))).toBe(expected);
  });

  it('crosses the change of the clock', () => {
    // The clock goes back in the night to Sunday 25 October 2026.
    expect(getWeekStart('monday', dayjs('2026-10-25'))).toBe('2026-10-19');
    expect(getWeekStart('sunday', dayjs('2026-10-28'))).toBe('2026-10-25');
  });
});

describe('isoWeekNumber', () => {
  it.each([
    ['2026-09-20', 39],
    ['2026-09-21', 39],
    ['2025-12-28', 1],
    ['2026-12-27', 53],
  ])('the week starting %s is week %i', (weekStart, week) => {
    expect(isoWeekNumber(weekStart)).toBe(week);
  });
});

describe('getMonthGridWeeks', () => {
  it('covers the whole month with complete weeks', () => {
    expect(getMonthGridWeeks('sunday', dayjs('2026-09-15'))).toEqual([
      '2026-08-30',
      '2026-09-06',
      '2026-09-13',
      '2026-09-20',
      '2026-09-27',
    ]);
  });

  it('keeps its weeks seven days apart across the change of the clock', () => {
    expect(getMonthGridWeeks('monday', dayjs('2026-10-01'))).toEqual([
      '2026-09-28',
      '2026-10-05',
      '2026-10-12',
      '2026-10-19',
      '2026-10-26',
    ]);
  });
});

it('labels a week with its number and dates', () => {
  expect(formatWeekLabel('2026-09-20')).toBe('Week 39 (20 Sep - 26 Sep)');
});
