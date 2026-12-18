import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { dismissToast, getToasts, subscribeToasts } from './toast-store';

/** Toast area for mutation errors (SET-03) and success confirmations. */
export function Toaster() {
  const { t } = useTranslation();
  const items = useSyncExternalStore(subscribeToasts, getToasts);
  return (
    <div
      aria-live="polite"
      className="fixed right-4 bottom-4 z-50 flex flex-col gap-2"
    >
      {items.map((toast) => (
        <div
          key={toast.id}
          role={toast.kind === 'success' ? 'status' : 'alert'}
          className={`flex max-w-sm items-start gap-3 rounded-xl px-4 py-3 text-sm text-white shadow-elevated ${toast.kind === 'success' ? 'bg-brand-ink' : 'bg-destructive'}`}
        >
          <span>{toast.message()}</span>
          <button
            type="button"
            aria-label={t('common.dismiss')}
            className="-my-0.5 ml-auto rounded-full px-1.5 leading-6 font-semibold text-white/80 hover:bg-white/15 hover:text-white focus-visible:outline-white"
            onClick={() => dismissToast(toast.id)}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
