import { Link, useLocation, useNavigate } from 'react-router';
import { BookOpen } from 'lucide-react';
import { getDashboardPath, useAuth } from './auth-context';
import type { SiteSettings } from '../../services/siteSettingsService';

const navigation = [
  { to: '/', label: 'Inicio' },
  { to: '/public/issues', label: 'Archivo' },
  { to: '/public/search', label: 'Búsqueda' },
  { to: '/public/about', label: 'Acerca de' },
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
                <>
                  <span className="hidden text-gray-600 sm:inline">Hola, {user.nombre}</span>
                  <Link to={getDashboardPath(user.role)} className="rounded-lg bg-[#e30513] px-4 py-2 font-semibold text-white transition-colors hover:bg-red-700">
                    Panel de gestión
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      navigate('/', { replace: true });
                    }}
                    className="text-gray-700 transition-colors hover:text-[#e30513]"
                  >
                    Cerrar sesión
                  </button>
                </>
              ) : (
                <>
                  <Link to="/register" className="text-gray-700 transition-colors hover:text-[#e30513]">Registrarse</Link>
                  <Link to="/login" className="rounded-lg bg-[#e30513] px-4 py-2 font-semibold text-white transition-colors hover:bg-red-700">Entrar</Link>
                </>
              )}
            </nav>
          </div>
          <nav className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm" aria-label="Navegación principal">
            {navigation.map(({ to, label }) => {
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
                  {label}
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
