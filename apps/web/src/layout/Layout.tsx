import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, Outlet } from 'react-router';
import { api } from '../api/client';
import { LOGOUT_REASON, sessionStore } from '../auth/session';
import { useSession } from '../auth/use-session';
import { LanguageSelect } from '../i18n/LanguageSelect';
import { clearUserData } from '../query-cache';
import { pendingLeavesQuery } from './pending-leaves';

function PendingBadge() {
  const { t } = useTranslation();
  const { data } = useQuery(pendingLeavesQuery);
  const count = data?.length ?? 0;
  if (count === 0) return null;
  return (
    <span aria-label={t('nav.pendingCount', { count })} className="count-badge">
      {count}
    </span>
  );
}

/** NavLink adds `active` itself; `.nav-link.active` draws the orange dot. */
const linkClass = 'nav-link';

export function Layout() {
  const { t } = useTranslation();
  const { user } = useSession();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const isAdmin = user?.isAdmin === true;

  /**
   * AUTH-03: the local session ends first, so a slow or hanging request can
   * never keep the user on the page, and the epoch bump makes any in-flight
   * renewal stale (no `/login?returnTo`). RequireAuth then shows /login.
   * The request is cookie-identified (`/auth/logout` never renews) and its
   * outcome is ignored.
   */
  function logout() {
    setUserMenuOpen(false);
    sessionStore.end(LOGOUT_REASON);
    clearUserData(queryClient);
    void api('/auth/logout', { method: 'POST' }).catch(() => undefined);
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-brand-ink/10 bg-surface-card">
        <nav className="mx-auto flex max-w-page flex-wrap items-center gap-2 px-4 py-3 sm:px-6 lg:px-8">
          <NavLink
            to="/leaves"
            className="mr-4 flex items-center gap-3 rounded-sm"
          >
            <img
              src="/brand/instea-logo-full.svg"
              alt=""
              width={122}
              height={17}
              className="h-[17px] w-auto"
            />
            <span className="border-l border-brand-ink/15 pl-3 text-sm font-medium text-brand-ink/60">
              {t('app.name')}
            </span>
          </NavLink>
          <button
            type="button"
            className="btn btn-ghost btn-sm ml-auto md:hidden"
            aria-label={t('nav.toggle')}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
          >
            {t('nav.menu')}
          </button>
          <div
            className={`${menuOpen ? 'flex' : 'hidden'} w-full flex-col items-start gap-1 pt-2 md:flex md:w-auto md:flex-1 md:flex-row md:items-center md:pt-0`}
          >
            <NavLink to="/leaves" end className={linkClass}>
              {t('nav.leaves')}
            </NavLink>
            {isAdmin && (
              <>
                <NavLink to="/approval" className={linkClass}>
                  {t('nav.approval')}
                  <PendingBadge />
                </NavLink>
                <NavLink to="/users" className={linkClass}>
                  {t('nav.users')}
                </NavLink>
                <NavLink to="/audit" className={linkClass}>
                  {t('nav.audit')}
                </NavLink>
              </>
            )}
            <div className="relative md:ml-auto">
              <button
                type="button"
                className="btn btn-ghost btn-sm font-medium"
                aria-haspopup="menu"
                aria-expanded={userMenuOpen}
                onClick={() => setUserMenuOpen((o) => !o)}
              >
                {user ? `${user.firstName} ${user.surname}` : ''}
              </button>
              {userMenuOpen && (
                <div
                  role="menu"
                  className="menu absolute right-0 z-10 mt-2 w-56"
                >
                  <NavLink
                    role="menuitem"
                    to="/profile"
                    className="menu-item"
                    onClick={() => setUserMenuOpen(false)}
                  >
                    {t('nav.profile')}
                  </NavLink>
                  <NavLink
                    role="menuitem"
                    to="/summary"
                    className="menu-item"
                    onClick={() => setUserMenuOpen(false)}
                  >
                    {t('nav.summary')}
                  </NavLink>
                  <LanguageSelect className="px-3 py-2" />
                  <button
                    type="button"
                    role="menuitem"
                    className="menu-item"
                    onClick={logout}
                  >
                    {t('nav.logout')}
                  </button>
                </div>
              )}
            </div>
          </div>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-page flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <Outlet />
      </main>
      <footer className="py-6 text-center font-mono text-xs tracking-wider text-brand-ink/60">
        {`v${__APP_VERSION__}`}
      </footer>
    </div>
  );
}
