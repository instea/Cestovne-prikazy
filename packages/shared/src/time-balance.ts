/**
 * TB-01 / TB-02 working-time fund ("fond pracovného času"): leave days per
 * month, and logged hours + leave hours against the fund. Pure rules used by
 * `GET /api/leaves/months` and `GET /api/time-balance`.
 */
import type {
  LeaveMonthDto,
  LeaveMonthsDto,
  TimeBalanceLineDto,
} from './dto.js';
import { LEAVE_TYPES, LeaveState, type LeaveType } from './leaves.js';
import type { SummaryLeave } from './summary.js';
import {
  addDays,
  countWorkingDays,
  type IsoDate,
  isWorkingDay,
  leaveWorkDays,
} from './workdays.js';

/** Hours of one working day. The same for everybody: no part-time data. */
export const HOURS_PER_DAY = 8;

export interface DateRange {
  start: IsoDate;
  end: IsoDate;
}

/** First and last day of `month` (1–12). */
export function monthDates(year: number, month: number): DateRange {
  const ym = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { start: `${ym}-01`, end: `${ym}-${String(days).padStart(2, '0')}` };
}

/** Part of `leave` inside `range`, or `null` when they do not overlap. */
function clip(leave: DateRange, range: DateRange): DateRange | null {
  const start = leave.start > range.start ? leave.start : range.start;
  const end = leave.end < range.end ? leave.end : range.end;
  return start <= end ? { start, end } : null;
}

const approvedOnly = (leaves: readonly SummaryLeave[]) =>
  leaves.filter((l) => l.state === LeaveState.APPROVED);

/**
 * TB-01: the fund and the work days of APPROVED leaves per type for each of
 * the 12 months of `year`. A leave crossing a month boundary counts in each
 * month only with its own part. `byType` as in SUM-01 (types with a leave in
 * the month, in `LEAVE_TYPES` order).
 */
export function buildLeaveMonths(
  leaves: readonly SummaryLeave[],
  year: number,
): LeaveMonthsDto {
  const approved = approvedOnly(leaves);
  const months: LeaveMonthDto[] = [];
  for (let month = 1; month <= 12; month++) {
    const range = monthDates(year, month);
    const totals = new Map<LeaveType, number>();
    for (const leave of approved) {
      const part = clip({ start: leave.startDate, end: leave.endDate }, range);
      if (!part) continue;
      const days = leaveWorkDays({
        startDate: part.start,
        endDate: part.end,
        isHalfDay: leave.isHalfDay,
      });
      totals.set(leave.type, (totals.get(leave.type) ?? 0) + days);
    }
    months.push({
      month,
      fundHours: countWorkingDays(range.start, range.end) * HOURS_PER_DAY,
      byType: LEAVE_TYPES.filter((type) => totals.has(type)).map((type) => ({
        type,
        workDays: totals.get(type)!,
      })),
    });
  }
  return { year, months };
}

/**
 * Hours of APPROVED leaves (any type) in `range`: 8 per working day, 4 for a
 * half-day. Overlapping leaves never give more than 8 hours a day.
 */
export function leaveHours(
  leaves: readonly SummaryLeave[],
  range: DateRange,
): number {
  const perDay = new Map<IsoDate, number>();
  for (const leave of approvedOnly(leaves)) {
    const part = clip({ start: leave.startDate, end: leave.endDate }, range);
    if (!part) continue;
    const hours = leave.isHalfDay ? HOURS_PER_DAY / 2 : HOURS_PER_DAY;
    for (let d = part.start; d <= part.end; d = addDays(d, 1)) {
      if (!isWorkingDay(d)) continue;
      perDay.set(d, Math.min(HOURS_PER_DAY, (perDay.get(d) ?? 0) + hours));
    }
  }
  return [...perDay.values()].reduce((sum, h) => sum + h, 0);
}

/** One decimal, as the UI shows it; never `-0`. */
const round1 = (n: number): number => Math.round(n * 10) / 10 + 0;

/** Days of leave that cover a negative balance, rounded up to half days. */
export function vacationDaysNeeded(balanceHours: number): number {
  if (balanceHours >= 0) return 0;
  return Math.ceil((-balanceHours / HOURS_PER_DAY) * 2) / 2;
}

/** Seconds logged per calendar day. */
export type LoggedSeconds = ReadonlyMap<IsoDate, number>;

/**
 * Balance of `range`: logged + leave − fund. Logged hours (any day, also
 * weekends and holidays) are rounded to 0.1 h first, so the shown numbers
 * add up and a few missing minutes do not ask for half a day of leave.
 */
export function balanceLine(
  leaves: readonly SummaryLeave[],
  logged: LoggedSeconds,
  range: DateRange,
  loggedUntil: IsoDate = range.end,
): TimeBalanceLineDto {
  let seconds = 0;
  for (const [date, s] of logged) {
    if (date >= range.start && date <= range.end && date <= loggedUntil)
      seconds += s;
  }
  const fundHours = countWorkingDays(range.start, range.end) * HOURS_PER_DAY;
  const workedHours = round1(seconds / 3600);
  const onLeave = leaveHours(leaves, range);
  const balanceHours = round1(workedHours + onLeave - fundHours);
  return {
    start: range.start,
    end: range.end,
    fundHours,
    workedHours,
    leaveHours: onLeave,
    balanceHours,
    vacationDaysNeeded: vacationDaysNeeded(balanceHours),
  };
}

/** Last month and the current month of `today`. */
export function balanceMonths(today: IsoDate): {
  last: DateRange;
  current: DateRange;
} {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  return {
    last: month === 1 ? monthDates(year - 1, 12) : monthDates(year, month - 1),
    current: monthDates(year, month),
  };
}

/**
 * TB-02: last month, the current month up to and including today (`null` on
 * the last day, when it equals the whole month) and the whole current month
 * as if no more hours were logged (every approved leave of it counts). Overtime is paid out monthly, so the months
 * are never added up.
 */
export function buildTimeBalance(
  leaves: readonly SummaryLeave[],
  logged: LoggedSeconds,
  today: IsoDate,
): {
  lastMonth: TimeBalanceLineDto;
  currentToDate: TimeBalanceLineDto | null;
  currentMonth: TimeBalanceLineDto;
} {
  const { last, current } = balanceMonths(today);
  return {
    lastMonth: balanceLine(leaves, logged, last),
    currentToDate:
      today === current.end
        ? null
        : balanceLine(leaves, logged, { start: current.start, end: today }),
    currentMonth: balanceLine(leaves, logged, current, today),
  };
}
