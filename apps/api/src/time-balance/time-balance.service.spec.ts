import { describe, expect, it } from 'vitest';
import {
  entryDate,
  TogglUnavailableError,
} from '../attendance/toggl/toggl.client';
import { addLogged, findEmployee } from './time-balance.service';

const TZ = 'Europe/Bratislava';

describe('findEmployee (TB-02)', () => {
  const email = 'jana.nova@instea.co';

  it('matches the email trimmed and case-insensitively', () => {
    const user = { name: 'Jana', email: ' Jana.Nova@instea.co', employee: '1' };
    expect(findEmployee([user], email)).toBe(user);
  });

  it('skips non-employees, other emails and records without an email', () => {
    expect(
      findEmployee(
        [
          { name: 'a', email, employee: '0' },
          { name: 'b', email, employee: undefined },
          { name: 'c', email: 'other@instea.co', employee: '1' },
          { name: 'd', email: null, employee: '1' },
        ],
        email,
      ),
    ).toBeUndefined();
  });
});

describe('entryDate', () => {
  it.each([
    ['2026-11-30T23:30:00Z', '2026-12-01'], // UTC evening = next day here
    ['2026-12-01T00:10:00+01:00', '2026-12-01'],
    ['2026-12-01T00:10:00', '2026-12-01'],
    ['nonsense', null],
    [undefined, null],
    [null, null],
  ])('%s → %s', (start, date) => {
    expect(entryDate(start, TZ)).toBe(date);
  });
});

describe('addLogged', () => {
  const start = '2026-12-01T08:00:00+01:00';

  it('sums seconds per day', () => {
    const logged = new Map<string, number>();
    addLogged(logged, { userId: 7, seconds: 60, start }, '7', TZ);
    addLogged(logged, { userId: 7, seconds: 30, start }, '7', TZ);
    expect([...logged]).toEqual([['2026-12-01', 90]]);
  });

  it.each([
    ['another user', { userId: 8, seconds: 60, start }],
    ['no seconds', { userId: 7, seconds: undefined, start }],
    ['no start', { userId: 7, seconds: 60, start: undefined }],
  ])('%s → TogglUnavailableError, nothing added', (_name, entry) => {
    const logged = new Map<string, number>();
    expect(() => addLogged(logged, entry, '7', TZ)).toThrow(
      TogglUnavailableError,
    );
    expect(logged.size).toBe(0);
  });
});
