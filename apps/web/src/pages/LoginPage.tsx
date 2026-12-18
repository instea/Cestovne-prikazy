import type { SessionDto } from '@leaves/shared/dto';
import { ErrorCode } from '@leaves/shared/enums';
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useSearchParams } from 'react-router';
import { api } from '../api/client';
import { ApiError } from '../api/errors';
import { useGoogleSignIn } from '../auth/google-identity';
import { safeReturnTo } from '../auth/return-to';
import { sessionStore } from '../auth/session';
import { useSession } from '../auth/use-session';
import { useRuntimeConfig } from '../config/use-runtime-config';
import { LanguageSelect } from '../i18n/LanguageSelect';
import { FullPageSpinner } from '../ui/Spinner';

const STEPS = ['request', 'approve', 'plan'] as const;

type LoginError =
  | typeof ErrorCode.LOGIN_FAILED
  | typeof ErrorCode.WRONG_DOMAIN
  | typeof ErrorCode.USER_DEACTIVATED;

/** AUTH-01: only these get their own text; anything else is a failed login. */
function loginErrorOf(e: unknown): LoginError {
  if (e instanceof ApiError) {
    if (e.code === ErrorCode.WRONG_DOMAIN) return ErrorCode.WRONG_DOMAIN;
    if (e.code === ErrorCode.USER_DEACTIVATED) {
      return ErrorCode.USER_DEACTIVATED;
    }
  }
  return ErrorCode.LOGIN_FAILED;
}

/**
 * AUTH-01 sign-in: the Google button (client id and `hd` hint from
 * `GET /api/auth/config`) posts the ID token to `POST /api/auth/google`;
 * the session then redirects to the sanitized `returnTo`.
 */
export function LoginPage() {
  const { t, i18n } = useTranslation();
  const { status, endReason } = useSession();
  const [params] = useSearchParams();
  const config = useRuntimeConfig();
  const google = useGoogleSignIn();
  const buttonRef = useRef<HTMLDivElement>(null);
  const [pending, setPending] = useState(false);
  // Synchronous guard: GIS may deliver a second credential before React
  // re-renders the button as inert.
  const pendingRef = useRef(false);
  const [error, setError] = useState<LoginError | null>(null);
  const showButton = status === 'anonymous';
  const titleId = useId();
  const stepsId = useId();

  useEffect(() => {
    const container = buttonRef.current;
    if (!showButton || !container) return;
    return google.renderButton(container, {
      clientId: config.googleClientId,
      hostedDomain: config.hostedDomain,
      locale: i18n.language,
      onCredential: (idToken) => {
        if (pendingRef.current) return;
        pendingRef.current = true;
        setPending(true);
        setError(null);
        api<SessionDto>('/auth/google', {
          method: 'POST',
          body: { idToken },
        })
          .then((session) => sessionStore.start(session))
          .catch((e: unknown) => {
            setError(loginErrorOf(e));
            pendingRef.current = false;
            setPending(false);
          });
      },
      onError: () => setError(ErrorCode.LOGIN_FAILED),
    });
  }, [google, config, i18n.language, showButton]);

  if (status === 'unknown') return <FullPageSpinner />;
  if (status === 'authenticated') {
    return <Navigate to={safeReturnTo(params.get('returnTo'))} replace />;
  }
  // A session ended by deactivation shows the same text as a refused login.
  const shown: LoginError | null =
    error ??
    (endReason === ErrorCode.USER_DEACTIVATED
      ? ErrorCode.USER_DEACTIVATED
      : null);
  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-page items-center justify-between gap-4 px-4 py-5 sm:px-6 lg:px-8">
        <img
          src="/brand/instea-logo-full.svg"
          alt="Instea"
          width={122}
          height={17}
          className="h-[17px] w-auto"
        />
        <LanguageSelect />
      </header>

      {/* Hero: copy left, sign-in card right; stacked on phones (§6). */}
      <main className="mx-auto grid w-full max-w-page flex-1 items-center gap-10 px-4 pt-8 pb-16 sm:px-6 sm:pt-12 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-16 lg:px-8 lg:pt-16 lg:pb-24">
        <div className="space-y-6">
          <p className="section-label">{t('login.eyebrow')}</p>
          <h1 className="display-title">{t('login.heroTitle')}</h1>
          <p className="lead max-w-xl">{t('login.lead')}</p>
        </div>

        <section
          aria-labelledby={titleId}
          className="w-full space-y-6 rounded-3xl border border-brand-ink/10 bg-surface-card p-6 shadow-card sm:p-10 lg:justify-self-end lg:max-w-md"
        >
          <div className="space-y-2">
            <h2 id={titleId} className="page-title">
              {t('login.title')}
            </h2>
            <p className="text-sm text-brand-ink/70">{t('login.cardHint')}</p>
          </div>
          {shown && (
            <p role="alert" className="alert-error">
              {t(`errors.${shown}`)}
            </p>
          )}
          <div
            className="relative flex min-h-11 justify-center"
            aria-busy={pending}
          >
            {/* The GIS button is a Google iframe and has no disabled state;
              `inert` blocks clicks and keyboard focus inside it. */}
            <div
              ref={buttonRef}
              data-testid="google-button"
              className={pending ? 'pointer-events-none opacity-50' : ''}
              aria-disabled={pending}
              inert={pending}
            />
            {pending && (
              <span
                role="status"
                className="absolute inset-0 flex items-center justify-center"
              >
                <span className="spinner size-6 border-[3px]" />
                <span className="sr-only">{t('common.loading')}</span>
              </span>
            )}
          </div>
        </section>
      </main>

      {/* Full-bleed ink band (§6 section rhythm, §4 dashed cards on dark). */}
      <section aria-labelledby={stepsId} className="bg-brand-ink text-white">
        <div className="mx-auto max-w-page space-y-8 px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="space-y-5">
            <p className="section-label section-label-dark">
              {t('login.stepsLabel')}
            </p>
            <h2 id={stepsId} className="display-title-sm text-white">
              {t('login.stepsTitle')}
            </h2>
          </div>
          <ol className="grid gap-4 sm:grid-cols-3">
            {STEPS.map((step, i) => (
              <li
                key={step}
                className="space-y-3 rounded-2xl border border-dashed border-white/30 p-6"
              >
                <span className="font-mono text-xs tracking-[0.08em] text-white/60">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <h3 className="font-mono text-base leading-snug font-semibold">
                  {t(`login.steps.${step}.title`)}
                </h3>
                <p className="text-sm leading-relaxed text-white/75">
                  {t(`login.steps.${step}.body`)}
                </p>
              </li>
            ))}
          </ol>
        </div>
        <footer className="border-t border-white/10">
          <div className="mx-auto flex max-w-page flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-5 font-mono text-xs tracking-wider text-white/60 sm:px-6 lg:px-8">
            <span>
              {t('login.copyright', { year: new Date().getFullYear() })}
            </span>
            <span>{`v${__APP_VERSION__}`}</span>
          </div>
        </footer>
      </section>
    </div>
  );
}
