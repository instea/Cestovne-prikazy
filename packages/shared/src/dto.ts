/** API data transfer objects shared by api and web. Dates are ISO-8601 strings. */

import type { IsoDate, LeaveState, LeaveType } from './leaves.js';

/** DATA-01 `UserDto`. */
export interface UserDto {
  id: string;
  email: string;
  firstName: string;
  surname: string;
  isAdmin: boolean;
  active: boolean;
  deactivatedAt: string | null;
  anonymizedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** NFR-08 `POST /api/admin/users/:id/anonymize` body. */
export interface AnonymizeUserBody {
  /** The target's email, typed by the admin; compared trimmed, lowercased. */
  confirmEmail: string;
}

/**
 * DATA-01 `UserRefDto`: a user embedded in another DTO (e.g. `requester` /
 * `approver` of a leave). Never carries the email.
 */
export interface UserRefDto {
  id: string;
  firstName: string;
  surname: string;
  active: boolean;
  anonymized: boolean;
}

/**
 * DATA-02 `LeaveDto`: response shape of every leave endpoint. Dates are
 * calendar dates (`YYYY-MM-DD`); `createdAt` / `updatedAt` are ISO-8601.
 * `requester` / `approver` are `null` when the user is missing (defensive);
 * `approver` is `null` before the first approve / reject.
 */
export interface LeaveDto {
  id: string;
  requester: UserRefDto | null;
  approver: UserRefDto | null;
  startDate: IsoDate;
  endDate: IsoDate;
  isHalfDay: boolean;
  type: LeaveType;
  state: LeaveState;
  numDays: number;
  createdAt: string;
  updatedAt: string;
}

/**
 * LV-01 `POST /api/leaves` body. `numDays`, `state`, requester and approver
 * are set by the server; sending them is a 400 `VALIDATION_FAILED`.
 */
export interface CreateLeaveBody {
  startDate: IsoDate;
  endDate: IsoDate;
  /** Default `ANNUAL`. */
  type?: LeaveType;
  /** Default `false`; `true` only when `startDate === endDate`. */
  isHalfDay?: boolean;
}

/** SUM-01: work days of one leave type in one year. */
export interface LeaveSummaryTypeDto {
  type: LeaveType;
  workDays: number;
}

/** SUM-01: one year; `byType` is empty for a year without approved leaves. */
export interface LeaveSummaryYearDto {
  year: number;
  byType: LeaveSummaryTypeDto[];
}

/** SUM-01 `GET /api/leaves/summary`: years descending. */
export interface LeaveSummaryDto {
  years: LeaveSummaryYearDto[];
}

/** TB-01: one month; `byType` is empty for a month without approved leaves. */
export interface LeaveMonthDto {
  /** 1–12. */
  month: number;
  /** Working days of the month × 8 h. */
  fundHours: number;
  byType: LeaveSummaryTypeDto[];
}

/** TB-01 `GET /api/leaves/months?year=`: always 12 months, ascending. */
export interface LeaveMonthsDto {
  year: number;
  months: LeaveMonthDto[];
}

/** TB-02: logged and leave hours of one period against its fund. */
export interface TimeBalanceLineDto {
  start: IsoDate;
  end: IsoDate;
  fundHours: number;
  /** Toggl hours, rounded to 0.1. */
  workedHours: number;
  leaveHours: number;
  /** `workedHours + leaveHours - fundHours`; negative = hours missing. */
  balanceHours: number;
  /** Leave that covers a negative balance, rounded up to half days. */
  vacationDaysNeeded: number;
}

/**
 * TB-02: `NOT_EMPLOYEE` = no employee record in the SSO directory (e.g. a
 * contractor), `NO_TOGGL` = an employee without Toggl ids there.
 */
export type TimeBalanceStatus = 'OK' | 'NOT_EMPLOYEE' | 'NO_TOGGL';

/** TB-02 `GET /api/time-balance`; the lines are `null` unless `OK`. */
export interface TimeBalanceDto {
  status: TimeBalanceStatus;
  lastMonth: TimeBalanceLineDto | null;
  /** Current month up to today; also `null` on its last day. */
  currentToDate: TimeBalanceLineDto | null;
  /** Whole current month as if no more hours were logged. */
  currentMonth: TimeBalanceLineDto | null;
}

/** AUTH-01 / AUTH-02 session response (login and refresh). */
export interface SessionDto {
  accessToken: string;
  accessTokenExpiresAt: string;
  user: UserDto;
}

/** AUTH-01 `GET /api/auth/config`. */
export interface AuthConfigDto {
  googleClientId: string;
  hostedDomain: string;
}
