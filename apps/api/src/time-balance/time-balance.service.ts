import { Inject, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { TimeBalanceDto, TimeBalanceStatus } from '@leaves/shared/dto';
import { ErrorCode } from '@leaves/shared/enums';
import {
  balanceMonths,
  buildTimeBalance,
  type LoggedSeconds,
} from '@leaves/shared/time-balance';
import type { IsoDate } from '@leaves/shared/workdays';
import type { Model } from 'mongoose';
import {
  isEmployee,
  SsoClient,
  type SsoUser,
  SsoUnavailableError,
} from '../attendance/sso/sso.client';
import {
  entryDate,
  TogglClient,
  type TogglEntry,
  TogglUnavailableError,
  zonedDate,
} from '../attendance/toggl/toggl.client';
import type { AuthUser } from '../auth/auth-user';
import { AppException } from '../common/app-exception';
import { CLOCK, type Clock } from '../common/clock';
import { APP_CONFIG } from '../config/config.module';
import type { AppConfig } from '../config/env.schema';
import { LeavesService } from '../leaves/leaves.service';
import { User } from '../users/user.schema';

const without = (status: Exclude<TimeBalanceStatus, 'OK'>): TimeBalanceDto => ({
  status,
  lastMonth: null,
  currentToDate: null,
  currentMonth: null,
});

/**
 * The employee record of `email` (compared trimmed and lowercased, as the
 * app stores emails; a user may have several records).
 */
export function findEmployee(
  directory: readonly SsoUser[],
  email: string,
): SsoUser | undefined {
  return directory.find(
    (u) =>
      isEmployee(u) &&
      typeof u.email === 'string' &&
      u.email.trim().toLowerCase() === email,
  );
}

/**
 * Adds one entry to `logged`. The Toggl token can belong to a workspace
 * admin and read everybody's hours, so an entry of another user is an
 * error, never counted or skipped silently.
 */
export function addLogged(
  logged: Map<IsoDate, number>,
  entry: TogglEntry,
  togglUserId: unknown,
  timeZone: string,
): void {
  if (String(entry.userId) !== String(togglUserId))
    throw new TogglUnavailableError('entry of another user');
  if (typeof entry.seconds !== 'number' || !Number.isFinite(entry.seconds))
    throw new TogglUnavailableError('entry without seconds');
  const date = entryDate(entry.start, timeZone);
  if (date === null) throw new TogglUnavailableError('entry without start');
  logged.set(date, (logged.get(date) ?? 0) + entry.seconds);
}

/**
 * TB-02: the caller's own balance of last and the current month from the SSO
 * directory, Toggl (one search over both months) and the app's leaves.
 * Read-only; nothing is stored or cached.
 */
@Injectable()
export class TimeBalanceService {
  constructor(
    private readonly sso: SsoClient,
    private readonly toggl: TogglClient,
    private readonly leaves: LeavesService,
    @InjectModel(User.name) private readonly users: Model<User>,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async build(caller: AuthUser): Promise<TimeBalanceDto> {
    try {
      return await this.compute(caller);
    } catch (e) {
      if (e instanceof SsoUnavailableError)
        throw new AppException(503, ErrorCode.SSO_UNAVAILABLE, e.message);
      if (e instanceof TogglUnavailableError)
        throw new AppException(503, ErrorCode.TOGGL_UNAVAILABLE, e.message);
      throw e;
    }
  }

  private async compute(caller: AuthUser): Promise<TimeBalanceDto> {
    const user = await this.users
      .findOne({ id: caller.id }, { email: 1 })
      .lean();
    const employee =
      user && findEmployee(await this.sso.fetchDirectory(), user.email);
    if (!employee) return without('NOT_EMPLOYEE');
    if (!employee.togglUserId || !employee.togglWorkspaceId)
      return without('NO_TOGGL');

    const today = zonedDate(this.clock.now(), this.config.DEFAULT_TIMEZONE)!;
    const { last, current } = balanceMonths(today);
    const [logged, leaves] = await Promise.all([
      this.loggedSeconds(employee, last.start, today),
      this.leaves.approvedBetween(caller.id, last.start, current.end),
    ]);
    return { status: 'OK', ...buildTimeBalance(leaves, logged, today) };
  }

  private async loggedSeconds(
    employee: SsoUser,
    start: IsoDate,
    end: IsoDate,
  ): Promise<LoggedSeconds> {
    const { togglWorkspaceId, togglUserId, togglApiToken } = employee;
    const logged = new Map<IsoDate, number>();
    for await (const entry of this.toggl.timeEntries(
      { togglWorkspaceId, togglUserId, togglApiToken },
      start,
      end,
    )) {
      addLogged(logged, entry, togglUserId, this.config.DEFAULT_TIMEZONE);
    }
    return logged;
  }
}
