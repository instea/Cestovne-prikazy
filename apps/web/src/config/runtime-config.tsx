import type { AuthConfigDto } from '@leaves/shared/dto';
import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../api/client';
import { FullPageSpinner } from '../ui/Spinner';
import { AUTH_CONFIG_KEY, RuntimeConfigContext } from './use-runtime-config';

/** Loads `GET /api/auth/config` once before any route renders. */
export function RuntimeConfigGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const query = useQuery({
    queryKey: AUTH_CONFIG_KEY,
    queryFn: () => api<AuthConfigDto>('/auth/config'),
    staleTime: Infinity,
    retry: false,
  });

  if (query.isPending) return <FullPageSpinner />;
  if (query.isError) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-4 text-center">
        <p role="alert" className="text-brand-ink/80">
          {t('errors.LOGIN_FAILED')}
        </p>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => void query.refetch()}
        >
          {t('app.retry')}
        </button>
      </div>
    );
  }
  return (
    <RuntimeConfigContext.Provider value={query.data}>
      {children}
    </RuntimeConfigContext.Provider>
  );
}
