import { useTranslation } from 'react-i18next';

/** Red load-error alert with a Retry button (LST-01, SUM-01). */
export function LoadError({
  message,
  onRetry,
  retrying = false,
}: {
  message: string;
  onRetry: () => void;
  retrying?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div role="alert" className="alert-error flex flex-wrap items-center gap-3">
      <span>{message}</span>
      <button
        type="button"
        className="btn btn-danger-outline btn-sm"
        disabled={retrying}
        onClick={onRetry}
      >
        {t('app.retry')}
      </button>
    </div>
  );
}
