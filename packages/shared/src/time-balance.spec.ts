import { LeaveState, LeaveType } from '@leaves/shared/leaves';
import type { SummaryLeave } from '@leaves/shared/summary';
import {
  balanceLine,
  buildLeaveMonths,
  buildTimeBalance,
  leaveHours,
  monthDates,
  vacationDaysNeeded,
} from '@leaves/shared/time-balance';
import { describe, expect, it } from 'vitest';

const leave = (
  startDate: string,
  endDate = startDate,
  extra: Partial<SummaryLeave> = {},
): SummaryLeave => ({
  startDate,
  endDate,
  isHalfDay: false,
  type: LeaveType.ANNUAL,
  state: LeaveState.APPROVED,
  ...extra,
});

const hours = (days: Record<string, number>) =>
  new Map(Object.entries(days).map(([d, h]) => [d, h * 3600]));

const december = monthDates(2026, 12);

describe('buildLeaveMonths (TB-01)', () => {
  it('gives the fund of all 12 months without public holidays', () => {
    const { year, months } = buildLeaveMonths([], 2026);
    expect(year).toBe(2026);
    expect(months.map((m) => m.month)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
    ]);
    expect(months.map((m) => m.fundHours)).toEqual([
      160, 160, 176, 160, 160, 176, 184, 168, 176, 176, 168, 168,
    ]);
    expect(months.every((m) => m.byType.length === 0)).toBe(true);
  });

  it('splits a leave over a month and a year boundary', () => {
    const leaves = [
      leave('2025-12-29', '2026-01-02'), // 2026: only Fri 2 Jan
      leave('2026-04-29', '2026-05-05'), // 2 days in April, 2 in May
    ];
    const { months } = buildLeaveMonths(leaves, 2026);
    const days = months.map((m) => m.byType[0]?.workDays);
    expect(days.slice(0, 5)).toEqual([1, undefined, undefined, 2, 2]);
  });

  it('counts APPROVED only, per type in type order, half-days as 0.5', () => {
    const { months } = buildLeaveMonths(
      [
        leave('2026-03-03', '2026-03-03', {
          type: LeaveType.DOCTOR,
          isHalfDay: true,
        }),
        leave('2026-03-02'),
        leave('2026-03-09', '2026-03-13', { state: LeaveState.PENDING }),
        leave('2026-03-16', '2026-03-20', { state: LeaveState.REJECTED }),
      ],
      2026,
    );
    expect(months[2]!.byType).toEqual([
      { type: LeaveType.ANNUAL, workDays: 1 },
      { type: LeaveType.DOCTOR, workDays: 0.5 },
    ]);
  });
});

describe('leaveHours', () => {
  it('8 h a working day, 4 h a half-day, nothing on days off', () => {
    expect(leaveHours([leave('2026-12-23', '2026-12-28')], december)).toBe(16);
    expect(
      leaveHours(
        [
          leave('2026-12-02', '2026-12-02', {
            type: LeaveType.DOCTOR,
            isHalfDay: true,
          }),
        ],
        december,
      ),
    ).toBe(4);
  });

  it('overlapping leaves give at most 8 h a day', () => {
    const half = { isHalfDay: true };
    const day = '2026-12-02';
    expect(leaveHours([leave(day), leave(day, day, half)], december)).toBe(8);
    expect(
      leaveHours([leave(day, day, half), leave(day, day, half)], december),
    ).toBe(8);
  });

  it('ignores leaves that are not approved', () => {
    const pending = leave('2026-12-02', '2026-12-02', {
      state: LeaveState.PENDING,
    });
    expect(leaveHours([pending], december)).toBe(0);
  });
});

describe('vacationDaysNeeded', () => {
  it.each([
    [10, 0],
    [0, 0],
    [-0.1, 0.5],
    [-4, 0.5],
    [-4.1, 1],
    [-8, 1],
    [-12, 1.5],
  ])('balance %d h → %d days', (balance, days) => {
    expect(vacationDaysNeeded(balance)).toBe(days);
  });
});

describe('balanceLine', () => {
  it('worked example: 140 h + 2 days of leave in December 2026 → −12 h, 1.5 days', () => {
    const line = balanceLine(
      [leave('2026-12-21', '2026-12-22')],
      hours({ '2026-12-01': 100, '2026-12-12': 40 }), // Saturday counts too
      december,
    );
    expect(line).toEqual({
      start: '2026-12-01',
      end: '2026-12-31',
      fundHours: 168,
      workedHours: 140,
      leaveHours: 16,
      balanceHours: -12,
      vacationDaysNeeded: 1.5,
    });
  });

  it('under 3 missing minutes are rounded away', () => {
    const line = balanceLine([], hours({ '2026-12-01': 167.97 }), december);
    expect(line).toMatchObject({
      workedHours: 168,
      balanceHours: 0,
      vacationDaysNeeded: 0,
    });
    expect(Object.is(line.balanceHours, -0)).toBe(false);
  });

  it('overtime needs no leave', () => {
    expect(
      balanceLine([], hours({ '2026-12-01': 170 }), december),
    ).toMatchObject({ balanceHours: 2, vacationDaysNeeded: 0 });
  });
});

describe('buildTimeBalance (TB-02)', () => {
  const logged = hours({
    '2026-11-30': 160,
    '2026-12-01': 8,
    '2026-12-02': 6,
    '2026-12-03': 5, // today
    '2026-12-04': 9, // planned entry in the future: not worked yet
  });

  it('to date includes today; the whole month also has future leave', () => {
    const result = buildTimeBalance(
      [leave('2026-12-21', '2026-12-22')],
      logged,
      '2026-12-03',
    );
    expect(result.lastMonth).toMatchObject({
      start: '2026-11-01',
      end: '2026-11-30',
      balanceHours: -8,
      vacationDaysNeeded: 1,
    });
    expect(result.currentToDate).toMatchObject({
      start: '2026-12-01',
      end: '2026-12-03',
      fundHours: 24,
      workedHours: 19,
      leaveHours: 0,
      balanceHours: -5,
    });
    expect(result.currentMonth).toMatchObject({
      fundHours: 168,
      workedHours: 19,
      leaveHours: 16,
      balanceHours: -133,
    });
  });

  it('5 working days so far and 42 h → +2 h now, −126 h with no more work', () => {
    const result = buildTimeBalance(
      [],
      hours({ '2026-12-01': 20, '2026-12-07': 22 }),
      '2026-12-07',
    );
    expect(result.currentToDate).toMatchObject({
      fundHours: 40,
      workedHours: 42,
      balanceHours: 2,
      vacationDaysNeeded: 0,
    });
    expect(result.currentMonth).toMatchObject({
      balanceHours: -126,
      vacationDaysNeeded: 16,
    });
  });

  it('a surplus of last month does not lower this month', () => {
    const result = buildTimeBalance(
      [],
      hours({ '2026-11-30': 200 }),
      '2026-12-03',
    );
    expect(result.lastMonth.balanceHours).toBe(32);
    expect(result.currentMonth.balanceHours).toBe(-168);
  });

  it('on the last day there is no separate "to date"', () => {
    const result = buildTimeBalance([], new Map(), '2026-12-31');
    expect(result.currentToDate).toBeNull();
  });

  it('in January last month is December of the previous year', () => {
    const result = buildTimeBalance([], new Map(), '2027-01-01');
    expect(result.currentToDate).toMatchObject({ fundHours: 0 }); // holiday
    expect(result.lastMonth).toMatchObject({
      start: '2026-12-01',
      end: '2026-12-31',
    });
  });
});
