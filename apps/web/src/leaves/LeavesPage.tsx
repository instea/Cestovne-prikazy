import type { LeaveDto } from '@leaves/shared/dto';
import { useQuery } from '@tanstack/react-query';
import { lazy, Suspense, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { api } from '../api/client';
import { currentLanguage, type Language } from '../i18n';
import { LEAVES_KEY } from '../layout/query-keys';
import { LoadError } from '../ui/LoadError';
import { Spinner } from '../ui/Spinner';
import { CalendarErrorBoundary } from './CalendarErrorBoundary';
import { DeleteLeaveAction } from './DeleteLeaveAction';
import {
  clearLeavesFilter,
  filterLeaves,
  useLeavesFilter,
} from './filter-store';
import { LeaveDecisionButtons } from './LeaveDecisionButtons';
import { LeaveStateChip } from './LeaveStateChip';
import { formatDaysCell, formatUserRefLabel } from './leave-format';
import { LeavesFilters } from './LeavesFilters';
import { loadLeavesCalendar } from './load-calendar';
import { type LeavesView, setLeavesView, useLeavesView } from './view-store';

function ViewToggle() {
  const { t } = useTranslation();
  const view = useLeavesView();
  const button = (value: LeavesView, label: string) => (
    <button
      type="button"
      aria-pressed={view === value}
      className="segmented-item"
      onClick={() => setLeavesView(value)}
    >
      {label}
    </button>
  );
  return (
    <div
      role="group"
      aria-label={t('leaves.view.label')}
      className="segmented ml-auto"
    >
      {button('list', t('leaves.view.list'))}
      {button('calendar', t('leaves.view.calendar'))}
    </div>
  );
}

function LeavesTable({ leaves, lang }: { leaves: LeaveDto[]; lang: Language }) {
  const { t } = useTranslation();
  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>{t('leaves.table.requester')}</th>
            <th>{t('leaves.table.days')}</th>
            <th>{t('leaves.table.type')}</th>
            <th>{t('leaves.table.state')}</th>
            <th>{t('leaves.table.approver')}</th>
            {/* Actions (no header): LV-03 Delete, APR-02 Approve / Reject. */}
            <th />
          </tr>
        </thead>
        <tbody>
          {leaves.map((leave) => (
            <tr key={leave.id}>
              <td className="font-medium">
                {formatUserRefLabel(leave.requester, lang)}
              </td>
              <td className="cell-mono">{formatDaysCell(leave, lang)}</td>
              <td>{t(`leaveType.${leave.type}`)}</td>
              <td>
                <LeaveStateChip state={leave.state} />
              </td>
              <td>
                {leave.approver ? formatUserRefLabel(leave.approver, lang) : ''}
              </td>
              <td className="whitespace-nowrap">
                <div className="flex flex-nowrap justify-end gap-2">
                  <LeaveDecisionButtons leave={leave} />
                  <DeleteLeaveAction leave={leave} />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * LST-01 `/leaves`: all leaves of all users with List | Calendar toggle.
 * LST-02 filters (toolbar) apply to both views.
 */
export function LeavesPage() {
  const { t } = useTranslation();
  const lang = currentLanguage();
  const view = useLeavesView();
  const leaves = useQuery({
    queryKey: LEAVES_KEY,
    queryFn: () => api<LeaveDto[]>('/leaves'),
  });
  const data = leaves.data;
  const filter = useLeavesFilter();
  const filtered = useMemo(
    () => (data ? filterLeaves(data, filter) : undefined),
    [data, filter],
  );
  // LST-03: FullCalendar loads only when the Calendar view opens. `lazy`
  // keeps a failed import, so Retry creates a new one (imports again).
  const [calendarLoad, setCalendarLoad] = useState(() => ({
    attempt: 0,
    Calendar: lazy(loadLeavesCalendar),
  }));
  const { Calendar } = calendarLoad;
  const retryCalendar = () =>
    setCalendarLoad(({ attempt }) => ({
      attempt: attempt + 1,
      Calendar: lazy(loadLeavesCalendar),
    }));

  return (
    <div className="page">
      <h1 className="page-title">{t('leaves.list.title')}</h1>
      <div className="toolbar">
        <Link to="/leaves/new" className="btn btn-primary">
          {t('leaves.list.add')}
        </Link>
        <LeavesFilters leaves={data} disabled={leaves.isPending} />
        <ViewToggle />
      </div>
      {/* The calendar (LST-03) shows its own loading overlay and alert. */}
      {view === 'list' && leaves.isPending && (
        <Spinner label={t('leaves.list.loading')} />
      )}
      {/* A failed background refetch keeps the last data below the alert. */}
      {view === 'list' && leaves.isError && (
        <LoadError
          message={t('leaves.list.loadError')}
          retrying={leaves.isFetching}
          onRetry={() => void leaves.refetch()}
        />
      )}
      {view === 'calendar' ? (
        <CalendarErrorBoundary
          resetKey={calendarLoad.attempt}
          fallback={
            <LoadError
              message={t('leaves.calendar.loadError')}
              onRetry={retryCalendar}
            />
          }
        >
          <Suspense fallback={<Spinner label={t('leaves.list.loading')} />}>
            <Calendar
              leaves={filtered}
              loading={leaves.isPending}
              error={leaves.isError}
              retrying={leaves.isFetching}
              onRetry={() => void leaves.refetch()}
            />
          </Suspense>
        </CalendarErrorBoundary>
      ) : (
        data &&
        filtered &&
        (data.length === 0 ? (
          <p className="empty-state">{t('leaves.list.empty')}</p>
        ) : filtered.length === 0 ? (
          <p className="empty-state">
            {t('leaves.filter.noMatch')}{' '}
            <button
              type="button"
              className="link underline"
              onClick={clearLeavesFilter}
            >
              {t('leaves.filter.clear')}
            </button>
          </p>
        ) : (
          <LeavesTable leaves={filtered} lang={lang} />
        ))
      )}
    </div>
  );
}
