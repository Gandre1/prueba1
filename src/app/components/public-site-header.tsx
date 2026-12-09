import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { BookOpen, ChevronDown } from 'lucide-react';
import { getDashboardPath, useAuth } from './auth-context';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';
import { i18n, type Language } from '../lib/i18n';
import type { SiteSettings } from '../../services/siteSettingsService';

const navigation = [
  { to: '/', label: 'Inicio' },
  { to: '/public/issues', label: 'Archivo' },
  { to: '/public/search', label: 'Búsqueda' },
  { to: '/public/about', label: 'Acerca de' },
  { to: '/public/statistics', label: 'Estadísticas', labelKey: 'public.statistics' },
  { to: '/help', label: 'Ayuda' },
];

export function PublicSiteHeader({
  settings,
  settingsError,
}: {
  settings: SiteSettings | null;
  settingsError: string | null;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [language, setLanguage] = useState<Language>(() => i18n.getCurrentLanguage());

  useEffect(() => {
    const handleLanguageChange = (event: Event) => {
      const { detail } = event as CustomEvent<Language>;
      setLanguage(detail);
    };

    window.addEventListener('languageChange', handleLanguageChange);
    return () => window.removeEventListener('languageChange', handleLanguageChange);
  }, []);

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
                  {settings ? settings.tagline : 'Revista científica'}
                </span>
              </span>
            </Link>
            <nav className="flex flex-wrap items-center gap-3 text-sm sm:gap-5" aria-label="Acceso al sistema">
              {user ? (
                <DropdownMenu>
                  <DropdownMenuTrigger className="inline-flex items-center gap-2 rounded-lg bg-[#e30513] px-4 py-2 font-semibold text-white transition-colors hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2">
                    <span>Hola, {user.nombre}</span>
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56 border-gray-200 bg-white text-gray-900">
                    <DropdownMenuItem asChild className="focus:bg-red-50 focus:text-[#9c0f06]">
                      <Link to={getDashboardPath(user.role)}>{i18n.t('public.userMenu.dashboard')}</Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel className="text-[#9c0f06]">{i18n.t('public.userMenu.language')}</DropdownMenuLabel>
                    <DropdownMenuRadioGroup
                      value={language}
                      onValueChange={(value) => {
                        if (value === 'es' || value === 'en') {
                          i18n.setLanguage(value);
                        }
                      }}
                    >
                      <DropdownMenuRadioItem value="es" className="focus:bg-red-50 focus:text-[#9c0f06] [&_svg:not([class*='text-'])]:text-[#e30513]">Español (ES)</DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value="en" className="focus:bg-red-50 focus:text-[#9c0f06] [&_svg:not([class*='text-'])]:text-[#e30513]">English (EN)</DropdownMenuRadioItem>
                    </DropdownMenuRadioGroup>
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
                  <Link to="/register" className="text-gray-700 transition-colors hover:text-[#e30513]">Registrarse</Link>
                  <Link to="/login" className="rounded-lg bg-[#e30513] px-4 py-2 font-semibold text-white transition-colors hover:bg-red-700">Entrar</Link>
                </>
              )}
            </nav>
          </div>
          <nav className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm" aria-label="Navegación principal">
            {navigation.map(({ to, label, labelKey }) => {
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
                  {labelKey ? i18n.t(labelKey) : label}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>
      {settingsError && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-sm text-amber-900" role="alert">
          No fue posible cargar la información institucional: {settingsError}
        </div>
      )}
    </>
  );
}
