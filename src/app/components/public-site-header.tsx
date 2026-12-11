import { Link, useLocation, useNavigate } from 'react-router';
import { BookOpen, ChevronDown } from 'lucide-react';
import { getDashboardPath, useAuth } from './auth-context';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';
import { i18n, useLanguage } from '../lib/i18n';
import { LanguageSelector } from './language-selector';
import type { SiteSettings } from '../../services/siteSettingsService';

const navigationBeforePolicies = [
  { to: '/', labelKey: 'public.nav.home' },
  { to: '/public/issues', labelKey: 'public.nav.archive' },
  { to: '/public/search', labelKey: 'public.nav.search' },
  { to: '/public/about', labelKey: 'public.nav.about' },
];

const navigationAfterPolicies = [
  { to: '/public/statistics', labelKey: 'public.statistics' },
  { to: '/contacto', labelKey: 'public.nav.contact' },
  { to: '/help', labelKey: 'public.nav.help' },
];

export function PublicSiteHeader({
  settings,
  settingsError,
}: {
  settings: SiteSettings | null;
  settingsError: string | null;
}) {
  useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const editorialPolicies = (settings?.editorial_policies ?? [])
    .filter((policy) => policy.is_active && (policy.title || policy.content))
    .slice()
    .sort((a, b) => a.display_order - b.display_order);
  const policiesActive = location.pathname.startsWith('/politicas-editoriales');
  return (
    <>
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Link to="/" className="flex min-w-0 items-center gap-3 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#e30513]">
                <BookOpen className="h-6 w-6 text-white" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-base font-semibold leading-tight text-gray-900">
                  {settings ? settings.journal_name : 'Mundo FESC'}
                </span>
                <span className="block truncate text-xs text-gray-500">
                  {settings ? settings.tagline : i18n.t('public.fallbackTagline')}
                </span>
              </span>
            </Link>
            <nav className="flex flex-wrap items-center gap-3 text-sm sm:gap-5" aria-label={i18n.t('public.nav.systemAccess')}>
              {user ? (
                <DropdownMenu>
                  <DropdownMenuTrigger className="inline-flex items-center gap-2 rounded-lg bg-[#e30513] px-4 py-2 font-semibold text-white transition-colors hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2">
                    <span>{i18n.t('public.nav.greeting')}, {user.nombre}</span>
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56 border-gray-200 bg-white text-gray-900">
                    <DropdownMenuItem asChild className="focus:bg-red-50 focus:text-[#9c0f06]">
                      <Link to={getDashboardPath(user.role)}>{i18n.t('public.userMenu.dashboard')}</Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className="focus:bg-red-50 focus:text-[#9c0f06]"
                      onSelect={() => {
                        logout();
                        navigate('/', { replace: true });
                      }}
                    >
                      {i18n.t('public.userMenu.logout')}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <>
                  <Link to="/register" className="text-gray-700 transition-colors hover:text-[#e30513]">{i18n.t('public.nav.register')}</Link>
                  <Link to="/login" className="rounded-lg bg-[#e30513] px-4 py-2 font-semibold text-white transition-colors hover:bg-red-700">{i18n.t('public.nav.signIn')}</Link>
                </>
              )}
              <LanguageSelector />
            </nav>
          </div>
          <nav className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm" aria-label={i18n.t('public.nav.main')}>
            {navigationBeforePolicies.map(({ to, labelKey }) => {
              const active = to === '/'
                ? location.pathname === '/'
                : location.pathname === to || location.pathname.startsWith(`${to}/`);
              return (
                <Link
                  key={to}
                  to={to}
                  aria-current={active ? 'page' : undefined}
                  className={active ? 'font-semibold text-[#e30513]' : 'text-gray-700 transition-colors hover:text-[#e30513]'}
                >
                  {i18n.t(labelKey)}
                </Link>
              );
            })}
            <DropdownMenu>
              <DropdownMenuTrigger
                type="button"
                aria-current={policiesActive ? 'page' : undefined}
                className={`border-0 bg-transparent p-0 text-left text-sm leading-normal ${
                  policiesActive
                    ? 'font-semibold text-[#e30513]'
                    : 'font-normal text-gray-700 transition-colors hover:text-[#e30513]'
                }`}
              >
                {i18n.t('public.nav.editorialPolicies')}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-72 border-gray-200 bg-white text-gray-900">
                {editorialPolicies.length > 0 ? editorialPolicies.map((policy) => (
                  <DropdownMenuItem key={policy.display_order} asChild className="focus:bg-red-50 focus:text-[#9c0f06]">
                    <Link to={`/politicas-editoriales?politica=${policy.display_order}`}>{policy.title}</Link>
                  </DropdownMenuItem>
                )) : (
                  <DropdownMenuItem disabled>{i18n.t('public.policies.empty')}</DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
            {navigationAfterPolicies.map(({ to, labelKey }) => {
              const active = location.pathname === to || location.pathname.startsWith(`${to}/`);
              return (
                <Link
                  key={to}
                  to={to}
                  aria-current={active ? 'page' : undefined}
                  className={active ? 'font-semibold text-[#e30513]' : 'text-gray-700 transition-colors hover:text-[#e30513]'}
                >
                  {i18n.t(labelKey)}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>
      {settingsError && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-sm text-amber-900" role="alert">
        {i18n.t('public.error.settings')} {settingsError}
        </div>
      )}
    </>
  );
}
