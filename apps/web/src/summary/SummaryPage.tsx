import type { LeaveSummaryDto } from '@leaves/shared/dto';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '../api/client';
import { currentLanguage } from '../i18n';
import { formatNumber } from '../i18n/format';
import { LEAVE_SUMMARY_KEY } from '../layout/query-keys';
import { LoadError } from '../ui/LoadError';
import { Spinner } from '../ui/Spinner';
import { LeaveMonths } from './LeaveMonths';
import { TimeBalance } from './TimeBalance';

/**
 * SUM-01 `/summary`: work days of the caller's APPROVED leaves per year
 * (descending) and type. The query key starts with `'leaves'`, so leave
 * create / delete / approve / reject invalidate it; reopening the page
 * always refetches. Above it the time balance (TB-02) and the leaves per
 * month (TB-01); each part loads and fails on its own.
 */
export function SummaryPage() {
  const { t } = useTranslation();
  const lang = currentLanguage();
  const summary = useQuery({
    queryKey: LEAVE_SUMMARY_KEY,
    queryFn: () => api<LeaveSummaryDto>('/leaves/summary'),
    // Every open of /summary fetches fresh data, also within the global
    // staleTime (user decision 2026-11-11).
    refetchOnMount: 'always',
  });
  const years = summary.data?.years;

  return (
    <div className="page">
      <h1 className="page-title">{t('summary.title')}</h1>
      <TimeBalance />
      <LeaveMonths leaveYears={years?.map((y) => y.year) ?? []} />
      {summary.isPending && <Spinner label={t('common.loading')} />}
      {summary.isError && (
        <LoadError
          message={t('summary.loadError')}
          retrying={summary.isFetching}
          onRetry={() => void summary.refetch()}
        />
      )}
      {years?.length === 0 && (
        <p className="empty-state">{t('summary.empty')}</p>
      )}
      {years?.map(({ year, byType }) => (
        <section
          key={year}
          aria-labelledby={`summary-${year}`}
          className="max-w-xl space-y-3"
        >
          <h2 id={`summary-${year}`} className="section-title text-xl">
            {year}
          </h2>
          {byType.length === 0 ? (
            <p className="empty-state">{t('summary.emptyYear')}</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{t('summary.tableType')}</th>
                    <th className="text-right">{t('summary.tableWorkDays')}</th>
                  </tr>
                </thead>
                <tbody>
                  {byType.map(({ type, workDays }) => (
                    <tr key={type}>
                      <td>{t(`leaveType.${type}`)}</td>
                      <td className="cell-mono text-right">
                        {formatNumber(workDays, lang)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
