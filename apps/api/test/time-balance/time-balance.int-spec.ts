import type { LeaveMonthsDto, TimeBalanceDto } from '@leaves/shared/dto';
import { ErrorCode } from '@leaves/shared/enums';
import { LeaveState, LeaveType } from '@leaves/shared/leaves';
import { beforeEach, describe, expect, it } from 'vitest';
import { useHttpFakes } from '../mocks/http-fakes';
import { useTestApp } from '../support/app';
import { loginAs } from '../support/auth';
import { TEST_TOGGL } from '../support/env';
import { seedLeave, seedUser } from '../support/seed';

/**
 * TB-01 `GET /api/leaves/months` and TB-02 `GET /api/time-balance` against
 * MongoDB 8 and the SSO / Toggl fakes. The clock stands at 2026-12-21 09:00
 * in Bratislava.
 */
const fakes = useHttpFakes();
const ctx = useTestApp();

async function bearer(options: Parameters<typeof seedUser>[1] = {}) {
  const user = await seedUser(ctx().app, options);
  const { accessToken } = await loginAs(ctx().app, user);
  return { user, headers: { Authorization: `Bearer ${accessToken}` } };
}

const get = (path: string, headers: Record<string, string>) =>
  ctx().request().get(path).set(headers);

const record = (email: string, keys: Record<string, string>) => ({
  name: email,
  email,
  keys: Object.entries(keys).map(([key, value]) => ({ key, value })),
});

const EMPLOYEE = {
  employee: '1',
  togglUserId: '20',
  togglWorkspaceId: '42',
  togglApiToken: TEST_TOGGL.apiToken,
};

const row = (userId: number, start: string, hours: number) => ({
  user_id: userId,
  time_entries: [{ seconds: hours * 3600, start }],
});

const togglBodies = () =>
  fakes.requests
    .filter((r) => r.url.includes('/search/time_entries'))
    .map((r) => r.body);

const NOTHING = { lastMonth: null, currentToDate: null, currentMonth: null };

describe('GET /api/leaves/months (TB-01)', () => {
  it("returns the caller's approved leaves per month, not others'", async () => {
    const { user, headers } = await bearer();
    const other = await seedUser(ctx().app);
    const approved = { state: LeaveState.APPROVED };
    await seedLeave(ctx().app, {
      ...approved,
      requester: user,
      startDate: '2026-04-29',
      endDate: '2026-05-05',
    });
    await seedLeave(ctx().app, {
      ...approved,
      requester: other,
      startDate: '2026-04-20',
      endDate: '2026-04-24',
    });
    await seedLeave(ctx().app, {
      requester: user,
      startDate: '2026-06-01',
      endDate: '2026-06-05',
    });

    const res = await get('/api/leaves/months?year=2026', headers);

    expect(res.status).toBe(200);
    const body = res.body as LeaveMonthsDto;
    expect(body.year).toBe(2026);
    expect(body.months).toHaveLength(12);
    expect(body.months.filter((m) => m.byType.length > 0)).toEqual([
      {
        month: 4,
        fundHours: 160,
        byType: [{ type: LeaveType.ANNUAL, workDays: 2 }],
      },
      {
        month: 5,
        fundHours: 160,
        byType: [{ type: LeaveType.ANNUAL, workDays: 2 }],
      },
    ]);
    // Works without SSO and Toggl.
    expect(fakes.requests).toEqual([]);
  });

  it.each([
    '',
    '?year=',
    '?year=abc',
    '?year=1999',
    '?year=2101',
    '?year=2026&x=1',
  ])('query "%s" → 400 VALIDATION_FAILED', async (query) => {
    const { headers } = await bearer();
    const res = await get(`/api/leaves/months${query}`, headers);
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ code: ErrorCode.VALIDATION_FAILED });
  });
});

describe('GET /api/time-balance (TB-02)', () => {
  let caller: Awaited<ReturnType<typeof bearer>>;
  beforeEach(async () => {
    caller = await bearer();
    fakes.sso.serve([
      record('someone.else@instea.co', { ...EMPLOYEE, togglUserId: '10' }),
      record(caller.user.email, EMPLOYEE),
    ]);
  });

  it('adds up Toggl pages and approved leaves of last and this month', async () => {
    const { user, headers } = caller;
    await seedLeave(ctx().app, {
      requester: user,
      state: LeaveState.APPROVED,
      startDate: '2026-12-30',
      endDate: '2027-01-08',
    });
    await seedLeave(ctx().app, {
      requester: user,
      state: LeaveState.APPROVED,
      type: LeaveType.DOCTOR,
      startDate: '2026-12-02',
      isHalfDay: true,
    });
    await seedLeave(ctx().app, { requester: user, startDate: '2026-12-29' });
    fakes.toggl.servePages([
      [row(20, '2026-11-30T09:00:00+01:00', 170)],
      [
        // 30 Nov 23:30 UTC is already December in Bratislava.
        row(20, '2026-11-30T23:30:00+00:00', 100),
        row(20, '2026-12-21T08:00:00+01:00', 1),
      ],
    ]);

    const res = await get('/api/time-balance', headers);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: 'OK',
      lastMonth: {
        start: '2026-11-01',
        end: '2026-11-30',
        fundHours: 168,
        workedHours: 170,
        leaveHours: 0,
        balanceHours: 2,
        vacationDaysNeeded: 0,
      },
      currentToDate: {
        start: '2026-12-01',
        end: '2026-12-21',
        fundHours: 120,
        workedHours: 101,
        leaveHours: 4,
        balanceHours: -15,
        vacationDaysNeeded: 2,
      },
      currentMonth: {
        start: '2026-12-01',
        end: '2026-12-31',
        fundHours: 168,
        workedHours: 101,
        leaveHours: 20,
        balanceHours: -47,
        vacationDaysNeeded: 6,
      },
    } satisfies TimeBalanceDto);
    // One search over both months, only for the caller.
    expect(togglBodies()).toEqual([
      { start_date: '2026-11-01', end_date: '2026-12-21', user_ids: [20] },
      {
        start_date: '2026-11-01',
        end_date: '2026-12-21',
        user_ids: [20],
        first_row_number: 2,
      },
    ]);
  });

  it('not an employee or not in SSO → NOT_EMPLOYEE, Toggl is not called', async () => {
    fakes.sso.serve([
      record(caller.user.email, { ...EMPLOYEE, employee: '0' }),
    ]);
    const res = await get('/api/time-balance', caller.headers);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'NOT_EMPLOYEE', ...NOTHING });
    fakes.sso.serve([]);
    expect((await get('/api/time-balance', caller.headers)).body).toEqual({
      status: 'NOT_EMPLOYEE',
      ...NOTHING,
    });
    expect(togglBodies()).toEqual([]);
  });

  it('an employee without Toggl ids → NO_TOGGL', async () => {
    fakes.sso.serve([record(caller.user.email, { employee: '1' })]);
    const res = await get('/api/time-balance', caller.headers);
    expect(res.body).toEqual({ status: 'NO_TOGGL', ...NOTHING });
  });

  it('SSO down → 503 SSO_UNAVAILABLE', async () => {
    fakes.sso.fail({ status: 500 });
    const res = await get('/api/time-balance', caller.headers);
    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({ code: ErrorCode.SSO_UNAVAILABLE });
  });

  it("Toggl down, or answering with another user's entry → 503 TOGGL_UNAVAILABLE", async () => {
    fakes.toggl.servePages([[row(10, '2026-12-01T09:00:00+01:00', 8)]]);
    const foreign = await get('/api/time-balance', caller.headers);
    expect(foreign.status).toBe(503);
    expect(foreign.body).toMatchObject({ code: ErrorCode.TOGGL_UNAVAILABLE });
    fakes.toggl.fail({ status: 402 });
    const down = await get('/api/time-balance', caller.headers);
    expect(down.status).toBe(503);
    expect(down.body).toMatchObject({ code: ErrorCode.TOGGL_UNAVAILABLE });
  });
});
