import type { LeaveMonthDto, LeaveMonthsDto } from '@leaves/shared/dto';
import { LEAVE_TYPES, type LeaveType } from '@leaves/shared/leaves';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../api/client';
import { currentLanguage } from '../i18n';
import { formatNumber, monthName } from '../i18n/format';
import { leaveMonthsKey } from '../layout/query-keys';
import { LoadError } from '../ui/LoadError';
import { Spinner } from '../ui/Spinner';

const daysOf = (month: LeaveMonthDto, type?: LeaveType): number =>
  month.byType
    .filter((x) => type === undefined || x.type === type)
    .reduce((sum, x) => sum + x.workDays, 0);

const total = (
  months: readonly LeaveMonthDto[],
  value: (month: LeaveMonthDto) => number,
): number => months.reduce((sum, m) => sum + value(m), 0);

/**
 * TB-01: working-time fund and approved leave days per month of one year,
 * by default the current one. `leaveYears`: years with a leave (SUM-01),
 * offered in the switcher together with last, this and next year.
 */
export function LeaveMonths({ leaveYears }: { leaveYears: readonly number[] }) {
  const { t } = useTranslation();
  const [currentYear] = useState(() => new Date().getFullYear());
  const [year, setYear] = useState(currentYear);
  const query = useQuery({
    queryKey: leaveMonthsKey(year),
    queryFn: () => api<LeaveMonthsDto>(`/leaves/months?year=${year}`),
    placeholderData: keepPreviousData,
    refetchOnMount: 'always',
  });
  const years = [
    ...new Set([
      ...leaveYears,
      currentYear - 1,
      currentYear,
      currentYear + 1,
      year,
    ]),
  ].sort((a, b) => b - a);

  return (
    <section aria-labelledby="leave-months" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="leave-months" className="section-title text-xl">
          {t('leaveMonths.title')}
        </h2>
        <label className="flex items-center gap-2 text-sm">
          {t('leaveMonths.year')}
          <select
            className="input"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
      </div>
      {query.isPending && <Spinner label={t('common.loading')} />}
      {query.isError && (
        <LoadError
          message={t('summary.loadError')}
          retrying={query.isFetching}
          onRetry={() => void query.refetch()}
        />
      )}
      {query.data && (
        <div aria-busy={query.isPlaceholderData}>
          <MonthsTable months={query.data.months} />
        </div>
      )}
    </section>
  );
}

function MonthsTable({ months }: { months: readonly LeaveMonthDto[] }) {
  const { t } = useTranslation();
  const lang = currentLanguage();
  // Only types used in the year get a column.
  const types = LEAVE_TYPES.filter((type) =>
    months.some((m) => m.byType.some((x) => x.type === type)),
  );
  const cell = 'cell-mono text-right';
  /** Empty months stay quiet: a dash instead of a column of zeros. */
  const days = (n: number) => (n === 0 ? '–' : formatNumber(n, lang));

  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>{t('leaveMonths.month')}</th>
            <th className="text-right">{t('leaveMonths.fund')}</th>
            {types.map((type) => (
              <th key={type} className="text-right">
                {t(`leaveType.${type}`)}
              </th>
            ))}
            <th className="text-right">{t('leaveMonths.totalDays')}</th>
          </tr>
        </thead>
        <tbody>
          {months.map((m) => (
            <tr key={m.month}>
              <td>{monthName(m.month, lang)}</td>
              <td className={cell}>{formatNumber(m.fundHours, lang)}</td>
              {types.map((type) => (
                <td key={type} className={cell}>
                  {days(daysOf(m, type))}
                </td>
              ))}
              <td className={cell}>{days(daysOf(m))}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="font-semibold">
            <td>{t('leaveMonths.yearTotal')}</td>
            <td className={cell}>
              {formatNumber(
                total(months, (m) => m.fundHours),
                lang,
              )}
            </td>
            {types.map((type) => (
              <td key={type} className={cell}>
                {days(total(months, (m) => daysOf(m, type)))}
              </td>
            ))}
            <td className={cell}>{days(total(months, (m) => daysOf(m)))}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
