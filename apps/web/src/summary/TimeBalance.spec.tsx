import type { TimeBalanceDto, TimeBalanceLineDto } from '@leaves/shared/dto';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { setLanguage } from '../i18n';
import { renderApp } from '../test/render-app';
import { error, loggedIn, server } from '../test/server';

const line = (over: Partial<TimeBalanceLineDto>): TimeBalanceLineDto => ({
  start: '2026-11-01',
  end: '2026-11-30',
  fundHours: 168,
  workedHours: 170.5,
  leaveHours: 0,
  balanceHours: 2.5,
  vacationDaysNeeded: 0,
  ...over,
});

const balance = (over: Partial<TimeBalanceDto> = {}): TimeBalanceDto => ({
  status: 'OK',
  lastMonth: line({}),
  currentToDate: line({
    start: '2026-12-01',
    end: '2026-12-20',
    fundHours: 112,
    workedHours: 100,
    leaveHours: 4,
    balanceHours: -8,
    vacationDaysNeeded: 1,
  }),
  currentMonth: line({
    start: '2026-12-01',
    end: '2026-12-31',
    workedHours: 140,
    leaveHours: 16,
    balanceHours: -12,
    vacationDaysNeeded: 1.5,
  }),
  ...over,
});

const serve = (dto: () => TimeBalanceDto) =>
  server.use(
    loggedIn(),
    http.get('*/api/time-balance', () => HttpResponse.json(dto())),
  );

const rows = async (name: string) => {
  const section = await screen.findByRole('region', { name });
  const table = await within(section).findByRole('table');
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole('cell')
        .map((c) => c.textContent),
    );
};

describe('time balance on /summary (TB-02)', () => {
  it('shows last month, this month to date and the whole month', async () => {
    serve(() => balance());
    renderApp('/summary');
    expect(await rows('Time balance')).toEqual([
      [
        'Last monthNov 1, 2026 - Nov 30, 2026',
        '168',
        '170.5',
        '0',
        '+2.5',
        '0',
      ],
      [
        'This month up to todayDec 1, 2026 - Dec 20, 2026',
        '112',
        '100',
        '4',
        '-8',
        '–',
      ],
      [
        'This whole month, with no more workDec 1, 2026 - Dec 31, 2026',
        '168',
        '140',
        '16',
        '-12',
        '1.5',
      ],
    ]);
  });

  it('SK texts; on the last day there is no "to date" row', async () => {
    await setLanguage('sk');
    serve(() => balance({ currentToDate: null }));
    renderApp('/summary');
    const all = await rows('Fond pracovného času');
    expect(all).toHaveLength(2);
    expect(all[1]!.at(-1)).toBe('1,5');
  });

  it('is hidden for people who are not employees', async () => {
    server.use(loggedIn());
    renderApp('/summary');
    await screen.findByText('You have no approved leaves yet.');
    await screen.findByRole('cell', { name: 'Whole year' });
    expect(screen.queryByRole('region', { name: 'Time balance' })).toBeNull();
  });

  it('says when the Toggl account is missing', async () => {
    serve(() => ({
      status: 'NO_TOGGL',
      lastMonth: null,
      currentToDate: null,
      currentMonth: null,
    }));
    renderApp('/summary');
    expect(
      await screen.findByText(/Your Toggl account is not set up/),
    ).toBeInTheDocument();
  });

  it('a Toggl failure is shown here only, asked once; Retry loads it', async () => {
    let fail = true;
    let calls = 0;
    server.use(
      loggedIn(),
      http.get('*/api/time-balance', () => {
        calls++;
        return fail
          ? error(503, 'TOGGL_UNAVAILABLE')
          : HttpResponse.json(balance());
      }),
    );
    renderApp('/summary');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Toggl is not reachable. Try again later.');
    expect(calls).toBe(1);
    expect(
      await screen.findByText('You have no approved leaves yet.'),
    ).toBeInTheDocument();
    fail = false;
    await userEvent.click(within(alert).getByRole('button', { name: 'Retry' }));
    expect(await rows('Time balance')).toHaveLength(3);
  });

  it('Refresh reads the hours again', async () => {
    let workedHours = 150;
    serve(() => balance({ lastMonth: line({ workedHours }) }));
    renderApp('/summary');
    expect(await screen.findByRole('cell', { name: '150' })).toBeVisible();
    workedHours = 155;
    await userEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(await screen.findByRole('cell', { name: '155' })).toBeVisible();
  });
});
