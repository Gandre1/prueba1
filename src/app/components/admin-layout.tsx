import { ReactNode, useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { LogOut, BookOpen, Menu, X } from 'lucide-react';
import { NotificationBell } from './notification-bell';
import { LanguageSelector } from './language-selector';
import { useAuth } from './auth-context';
import { i18n } from '../lib/i18n';

interface AdminLayoutProps {
  children: ReactNode;
}

const FESC_RED = '#e30513';

export function AdminLayout({ children }: AdminLayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [, forceUpdate] = useState({});
  const { user, logout } = useAuth();

  useEffect(() => {
    const handleLanguageChange = () => {
      forceUpdate({});
    };
    window.addEventListener('languageChange', handleLanguageChange);
    return () => {
      window.removeEventListener('languageChange', handleLanguageChange);
    };
  }, []);

  const isActive = (href: string) => {
    return location.pathname.startsWith(href);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Mobile header */}
      <div className="lg:hidden bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between sticky top-0 z-50">
        <Link
          to="/admin/dashboard"
          aria-label="Ir al inicio del panel de administración"
          className="flex items-center gap-3 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          onClick={() => setSidebarOpen(false)}
        >
          <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ backgroundColor: FESC_RED }}>
            <BookOpen className="w-5 h-5 text-white" />
          </div>
          <span className="text-gray-900 text-sm font-medium">Revista Mundo FESC</span>
        </Link>
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="w-10 h-10 rounded-xl bg-gray-50 flex items-center justify-center"
        >
          {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Overlay */}
      {sidebarOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/30 z-40"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`fixed left-0 top-0 h-screen w-72 bg-gray-50 border-r border-gray-200 z-50 transition-transform lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="p-6 border-b border-gray-200 bg-white">
          <Link
            to="/admin/dashboard"
            aria-label="Ir al inicio del panel de administración"
            className="flex items-center gap-3 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
            onClick={() => setSidebarOpen(false)}
          >
            <div className="w-11 h-11 rounded-xl flex items-center justify-center" style={{ backgroundColor: FESC_RED }}>
              <BookOpen className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="text-gray-900 text-base leading-tight font-semibold">Mundo FESC</h2>
              <p className="text-xs text-gray-500">{i18n.t('layout.adminPanel')}</p>
            </div>
          </Link>
        </div>

        <nav className="flex-1 p-4 space-y-6 overflow-y-auto h-[calc(100vh-240px)]">
          {/* Sección: Envíos */}
          <div>
            <h3 className="px-3 text-xs font-semibold text-gray-900 uppercase tracking-wider mb-2">
              {i18n.t('menu.submissions')}
            </h3>
            <Link
              to="/admin/new-submission"
              onClick={() => setSidebarOpen(false)}
              className={`block px-3 py-2 text-sm transition-colors ${
                isActive('/admin/new-submission')
                  ? 'font-semibold'
                  : 'text-gray-700 hover:text-gray-900 hover:bg-gray-100'
              }`}
              style={{
                color: isActive('/admin/new-submission') ? FESC_RED : undefined,
              }}
            >
              {i18n.t('menu.newSubmission')}
            </Link>
            <Link
              to="/admin/submissions"
              onClick={() => setSidebarOpen(false)}
              className={`block px-3 py-2 text-sm transition-colors ${
                isActive('/admin/submissions')
                  ? 'font-semibold'
                  : 'text-gray-700 hover:text-gray-900 hover:bg-gray-100'
              }`}
              style={{
                color: isActive('/admin/submissions') ? FESC_RED : undefined,
              }}
            >
              {i18n.t('menu.allSubmissions')}
            </Link>
            <Link
              to="/admin/numeros"
              onClick={() => setSidebarOpen(false)}
              className={`block px-3 py-2 text-sm transition-colors ${
                isActive('/admin/numeros')
                  ? 'font-semibold'
                  : 'text-gray-700 hover:text-gray-900 hover:bg-gray-100'
              }`}
              style={{ color: isActive('/admin/numeros') ? FESC_RED : undefined }}
            >
              {i18n.t('menu.issues')}
            </Link>
          </div>

          {/* Sección: Portal público */}
          <div>
            <h3 className="px-3 text-xs font-semibold text-gray-900 uppercase tracking-wider mb-2">
              Portal público
            </h3>
            <Link
              to="/admin/portal"
              onClick={() => setSidebarOpen(false)}
              className={`block px-3 py-2 text-sm transition-colors ${
                isActive('/admin/portal')
                  ? 'font-semibold'
                  : 'text-gray-700 hover:text-gray-900 hover:bg-gray-100'
              }`}
              style={{ color: isActive('/admin/portal') ? FESC_RED : undefined }}
            >
              Gestión del sitio
            </Link>
            <Link
              to="/admin/help"
              onClick={() => setSidebarOpen(false)}
              className={`block px-3 py-2 text-sm transition-colors ${
                isActive('/admin/help')
                  ? 'font-semibold'
                  : 'text-gray-700 hover:text-gray-900 hover:bg-gray-100'
              }`}
              style={{ color: isActive('/admin/help') ? FESC_RED : undefined }}
            >
              Centro de ayuda
            </Link>
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="block px-3 py-2 text-sm text-gray-700 transition-colors hover:bg-gray-100 hover:text-gray-900"
            >
              Ver portal público
            </a>
          </div>

          {/* Sección: Estadísticas */}
          <div>
            <h3 className="px-3 text-xs font-semibold text-gray-900 uppercase tracking-wider mb-2">
              {i18n.t('menu.statistics')}
            </h3>
            <Link
              to="/admin/statistics/articulos"
              onClick={() => setSidebarOpen(false)}
              className={`block px-3 py-2 text-sm transition-colors ${
                isActive('/admin/statistics/articulos')
                  ? 'font-semibold'
                  : 'text-gray-700 hover:text-gray-900 hover:bg-gray-100'
              }`}
              style={{
                color: isActive('/admin/statistics/articulos') ? FESC_RED : undefined,
              }}
            >
              {i18n.t('menu.articles')}
            </Link>
            <Link
              to="/admin/statistics/numeros"
              onClick={() => setSidebarOpen(false)}
              className={`block px-3 py-2 text-sm transition-colors ${
                isActive('/admin/statistics/numeros')
                  ? 'font-semibold'
                  : 'text-gray-700 hover:text-gray-900 hover:bg-gray-100'
              }`}
              style={{
                color: isActive('/admin/statistics/numeros') ? FESC_RED : undefined,
              }}
            >
              {i18n.t('menu.issues')}
            </Link>
            <Link
              to="/admin/statistics/revista"
              onClick={() => setSidebarOpen(false)}
              className={`block px-3 py-2 text-sm transition-colors ${
                isActive('/admin/statistics/revista')
                  ? 'font-semibold'
                  : 'text-gray-700 hover:text-gray-900 hover:bg-gray-100'
              }`}
              style={{
                color: isActive('/admin/statistics/revista') ? FESC_RED : undefined,
              }}
            >
              {i18n.t('menu.magazine')}
            </Link>
            <Link
              to="/admin/statistics/actividad-editorial"
              onClick={() => setSidebarOpen(false)}
              className={`block px-3 py-2 text-sm transition-colors ${
                isActive('/admin/statistics/actividad-editorial')
                  ? 'font-semibold'
                  : 'text-gray-700 hover:text-gray-900 hover:bg-gray-100'
              }`}
              style={{
                color: isActive('/admin/statistics/actividad-editorial') ? FESC_RED : undefined,
              }}
            >
              {i18n.t('menu.editorialActivity')}
            </Link>
            <Link
              to="/admin/statistics/usuarios"
              onClick={() => setSidebarOpen(false)}
              className={`block px-3 py-2 text-sm transition-colors ${
                isActive('/admin/statistics/usuarios')
                  ? 'font-semibold'
                  : 'text-gray-700 hover:text-gray-900 hover:bg-gray-100'
              }`}
              style={{
                color: isActive('/admin/statistics/usuarios') ? FESC_RED : undefined,
              }}
            >
              {i18n.t('menu.users')}
            </Link>
            <Link
              to="/admin/statistics/informe-revision"
              onClick={() => setSidebarOpen(false)}
              className={`block px-3 py-2 text-sm transition-colors ${
                isActive('/admin/statistics/informe-revision')
                  ? 'font-semibold'
                  : 'text-gray-700 hover:text-gray-900 hover:bg-gray-100'
              }`}
              style={{
                color: isActive('/admin/statistics/informe-revision') ? FESC_RED : undefined,
              }}
            >
              {i18n.t('menu.reviewReport')}
            </Link>
            <Link
              to="/admin/statistics/vistas"
              onClick={() => setSidebarOpen(false)}
              className={`block px-3 py-2 text-sm transition-colors ${
                isActive('/admin/statistics/vistas')
                  ? 'font-semibold'
                  : 'text-gray-700 hover:text-gray-900 hover:bg-gray-100'
              }`}
              style={{
                color: isActive('/admin/statistics/vistas') ? FESC_RED : undefined,
              }}
            >
              {i18n.t('menu.views')}
            </Link>
          </div>

          {/* Sección: Herramientas */}
          <div>
            <h3 className="px-3 text-xs font-semibold text-gray-900 uppercase tracking-wider mb-2">
              {i18n.t('menu.tools')}
            </h3>
            <Link
              to="/admin/plantillas-correo"
              onClick={() => setSidebarOpen(false)}
              className={`block px-3 py-2 text-sm transition-colors ${
                isActive('/admin/plantillas-correo')
                  ? 'font-semibold'
                  : 'text-gray-700 hover:text-gray-900 hover:bg-gray-100'
              }`}
              style={{ color: isActive('/admin/plantillas-correo') ? FESC_RED : undefined }}
            >
              Plantillas de correo
            </Link>
            <Link
              to="/admin/audit-logs"
              onClick={() => setSidebarOpen(false)}
              className={`block px-3 py-2 text-sm transition-colors ${
                isActive('/admin/audit-logs')
                  ? 'font-semibold'
                  : 'text-gray-700 hover:text-gray-900 hover:bg-gray-100'
              }`}
              style={{ color: isActive('/admin/audit-logs') ? FESC_RED : undefined }}
            >
              Logs de auditoría
            </Link>
            <Link
              to="/admin/users"
              onClick={() => setSidebarOpen(false)}
              className={`block px-3 py-2 text-sm transition-colors ${
                isActive('/admin/users')
                  ? 'font-semibold'
                  : 'text-gray-700 hover:text-gray-900 hover:bg-gray-100'
              }`}
              style={{ color: isActive('/admin/users') ? FESC_RED : undefined }}
            >
              Usuarios y roles
            </Link>
          </div>

          {/* Sección: Comunicación */}
          <div>
            <h3 className="px-3 text-xs font-semibold text-gray-900 uppercase tracking-wider mb-2">
              {i18n.t('menu.communication')}
            </h3>
            <Link
              to="/admin/mensajeria"
              onClick={() => setSidebarOpen(false)}
              className={`block px-3 py-2 text-sm transition-colors ${
                isActive('/admin/mensajeria')
                  ? 'font-semibold'
                  : 'text-gray-700 hover:text-gray-900 hover:bg-gray-100'
              }`}
              style={{
                color: isActive('/admin/mensajeria') ? FESC_RED : undefined,
              }}
            >
              {i18n.t('menu.messaging')}
            </Link>
          </div>

          {/* Sección: Perfil */}
          <div>
            <h3 className="px-3 text-xs font-semibold text-gray-900 uppercase tracking-wider mb-2">
              {i18n.t('menu.profile')}
            </h3>
            <Link
              to="/admin/profile"
              onClick={() => setSidebarOpen(false)}
              className={`block px-3 py-2 text-sm transition-colors ${
                isActive('/admin/profile')
                  ? 'font-semibold'
                  : 'text-gray-700 hover:text-gray-900 hover:bg-gray-100'
              }`}
              style={{
                color: isActive('/admin/profile') ? FESC_RED : undefined,
              }}
            >
              {i18n.t('menu.myProfile')}
            </Link>
          </div>
        </nav>

        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-gray-200 bg-white">
          <div className="rounded p-3 mb-3 bg-red-50">
            <p className="text-xs mb-1 font-medium" style={{ color: FESC_RED }}>{i18n.t('layout.activeSession')}</p>
            <p className="text-gray-900 text-sm font-medium">{user?.nombre || 'Usuario'} {user?.apellidos || ''}</p>
            <p className="text-gray-500 text-xs">{user?.email || ''}</p>
          </div>
          <button
            onClick={() => {
              logout();
              navigate('/login', { replace: true });
            }}
            className="flex items-center gap-3 px-3 py-2 text-gray-600 hover:bg-gray-100 rounded transition-colors text-sm w-full"
          >
            <LogOut className="w-4 h-4" />
            <span>{i18n.t('layout.logout')}</span>
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="lg:ml-72">
        {/* Top bar con notificaciones */}
        <div className="bg-white border-b border-gray-200 px-6 py-4 sticky top-0 z-30">
          <div className="flex items-center justify-between">
            <div>
            </div>
            <div className="flex items-center gap-4">
              <NotificationBell />
              <button
                onClick={() => navigate('/admin/profile')}
                className="flex items-center gap-3 hover:opacity-80 transition-opacity"
              >
                <div className="text-right">
                  <p className="text-sm font-medium text-gray-900">{user?.nombre || 'Usuario'} {user?.apellidos || ''}</p>
                  <p className="text-xs text-gray-500">{i18n.t('role.administrator')}</p>
                </div>
                <div className="w-10 h-10 rounded-full flex items-center justify-center text-white font-semibold cursor-pointer" style={{ backgroundColor: FESC_RED }}>
                  {user?.nombre?.charAt(0) || 'U'}
                </div>
              </button>
              <LanguageSelector />
            </div>
          </div>
        </div>
        
        <div className="p-6">
          {children}
        </div>
      </main>
    </div>
  );
}