import type { LeaveMonthsDto } from '@leaves/shared/dto';
import { LeaveType } from '@leaves/shared/leaves';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { renderApp } from '../test/render-app';
import { loggedIn, server } from '../test/server';

const thisYear = new Date().getFullYear();

/** January: 2.5 days in 2 types; this year only. Every fund 160 h. */
const months = (year: number): LeaveMonthsDto => ({
  year,
  months: Array.from({ length: 12 }, (_, i) => ({
    month: i + 1,
    fundHours: 160,
    byType:
      i === 0 && year === thisYear
        ? [
            { type: LeaveType.ANNUAL, workDays: 2 },
            { type: LeaveType.DOCTOR, workDays: 0.5 },
          ]
        : [],
  })),
});

const section = () => screen.findByRole('region', { name: 'Leave by month' });
const cells = (row: HTMLElement) =>
  within(row)
    .getAllByRole('cell')
    .map((c) => c.textContent);

describe('leave by month on /summary (TB-01)', () => {
  it('opens on the current year; the switcher loads another one', async () => {
    const asked: string[] = [];
    server.use(
      loggedIn(),
      http.get('*/api/leaves/summary', () =>
        HttpResponse.json({ years: [{ year: 2019, byType: [] }] }),
      ),
      http.get('*/api/leaves/months', ({ request }) => {
        const year = new URL(request.url).searchParams.get('year')!;
        asked.push(year);
        return HttpResponse.json(months(Number(year)));
      }),
    );
    renderApp('/summary');
    const region = within(await section());
    await region.findByRole('columnheader', { name: 'Doctor visit' });
    expect(
      region.getAllByRole('columnheader').map((h) => h.textContent),
    ).toEqual([
      'Month',
      'Fund (h)',
      'Annual leave',
      'Doctor visit',
      'Total days',
    ]);
    const rows = region.getAllByRole('row');
    expect(rows).toHaveLength(14);
    expect(cells(rows[1]!)).toEqual(['January', '160', '2', '0.5', '2.5']);
    expect(cells(rows[2]!)).toEqual(['February', '160', '–', '–', '–']);
    expect(cells(rows[13]!)).toEqual([
      'Whole year',
      '1,920',
      '2',
      '0.5',
      '2.5',
    ]);

    const select = region.getByRole('combobox', { name: 'Year' });
    expect(select).toHaveValue(String(thisYear));
    await region.findByRole('option', { name: '2019' });
    await userEvent.selectOptions(select, String(thisYear - 1));
    await vi.waitFor(() =>
      expect(
        region.queryByRole('columnheader', { name: 'Doctor visit' }),
      ).toBeNull(),
    );
    expect(asked).toEqual([String(thisYear), String(thisYear - 1)]);
  });
});
