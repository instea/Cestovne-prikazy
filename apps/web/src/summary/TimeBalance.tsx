import type { TimeBalanceDto, TimeBalanceLineDto } from '@leaves/shared/dto';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '../api/client';
import { ApiError } from '../api/errors';
import { currentLanguage } from '../i18n';
import {
  formatDateRange,
  formatNumber,
  translateErrorCode,
} from '../i18n/format';
import { TIME_BALANCE_KEY } from '../layout/query-keys';
import { LoadError } from '../ui/LoadError';
import { Spinner } from '../ui/Spinner';

/** Every load reads Toggl for several seconds: keep the answer for a while. */
const STALE_MS = 10 * 60_000;

/**
 * TB-02: logged hours and approved leaves against the working-time fund, for
 * last month and the current one. Hidden for people who are not employees.
 */
export function TimeBalance() {
  const { t } = useTranslation();
  const balance = useQuery({
    queryKey: TIME_BALANCE_KEY,
    queryFn: () => api<TimeBalanceDto>('/time-balance'),
    staleTime: STALE_MS,
    // A retry repeats the whole slow Toggl read; the user has a button.
    retry: false,
  });
  const data = balance.data;
  if (data?.status === 'NOT_EMPLOYEE') return null;

  return (
    <section aria-labelledby="time-balance" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="time-balance" className="section-title text-xl">
          {t('timeBalance.title')}
        </h2>
        {data?.status === 'OK' && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={balance.isFetching}
            onClick={() => void balance.refetch()}
          >
            {balance.isFetching
              ? t('timeBalance.refreshing')
              : t('timeBalance.refresh')}
          </button>
        )}
      </div>
      {balance.isPending && <Spinner label={t('timeBalance.loading')} />}
      {balance.isError && (
        <LoadError
          message={
            balance.error instanceof ApiError
              ? translateErrorCode(balance.error.code)
              : t('timeBalance.loadError')
          }
          retrying={balance.isFetching}
          onRetry={() => void balance.refetch()}
        />
      )}
      {data?.status === 'NO_TOGGL' && (
        <p className="empty-state">{t('timeBalance.noToggl')}</p>
      )}
      {data?.status === 'OK' && <BalanceTable data={data} />}
    </section>
  );
}

function BalanceTable({ data }: { data: TimeBalanceDto }) {
  const { t } = useTranslation();
  return (
    <>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>{t('timeBalance.period')}</th>
              <th className="text-right">{t('timeBalance.fund')}</th>
              <th className="text-right">{t('timeBalance.worked')}</th>
              <th className="text-right">{t('timeBalance.leave')}</th>
              <th className="text-right">{t('timeBalance.balance')}</th>
              <th className="text-right">{t('timeBalance.needed')}</th>
            </tr>
          </thead>
          <tbody>
            <BalanceRow
              label={t('timeBalance.lastMonth')}
              line={data.lastMonth}
            />
            <BalanceRow
              label={t('timeBalance.toDate')}
              line={data.currentToDate}
              // The month is not over: the missing hours can still be worked.
              showNeeded={false}
            />
            <BalanceRow
              label={t('timeBalance.currentMonth')}
              line={data.currentMonth}
            />
          </tbody>
        </table>
      </div>
      <p className="text-sm text-brand-ink/70">{t('timeBalance.note')}</p>
    </>
  );
}

function BalanceRow({
  label,
  line,
  showNeeded = true,
}: {
  label: string;
  line: TimeBalanceLineDto | null;
  showNeeded?: boolean;
}) {
  const lang = currentLanguage();
  if (!line) return null;
  const cell = 'cell-mono text-right';
  return (
    <tr>
      <td>
        <span className="block">{label}</span>
        <span className="block text-xs text-brand-ink/65">
          {formatDateRange(line.start, line.end, lang)}
        </span>
      </td>
      <td className={cell}>{formatNumber(line.fundHours, lang)}</td>
      <td className={cell}>{formatNumber(line.workedHours, lang)}</td>
      <td className={cell}>{formatNumber(line.leaveHours, lang)}</td>
      <td
        className={`${cell} font-semibold ${line.balanceHours < 0 ? 'text-danger-fg' : ''}`}
      >
        {line.balanceHours > 0 && '+'}
        {formatNumber(line.balanceHours, lang)}
      </td>
      <td className={cell}>
        {showNeeded ? formatNumber(line.vacationDaysNeeded, lang) : '–'}
      </td>
    </tr>
  );
}
