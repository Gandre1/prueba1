import { ReactNode, useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { ChevronDown, LogOut, BookOpen, Menu, X } from 'lucide-react';
import { NotificationBell } from './notification-bell';
import { LanguageSelector } from './language-selector';
import { useAuth } from './auth-context';
import { i18n } from '../lib/i18n';

interface AdminLayoutProps {
  children: ReactNode;
}

const FESC_RED = '#e30513';

type AdminRole = 'admin' | 'editor' | 'reviewer' | 'author';

interface AdminNavigationItem {
  labelKey: string;
  href: string;
  roles: AdminRole[];
  external?: boolean;
}

interface AdminNavigationGroup {
  id: string;
  labelKey: string;
  items: AdminNavigationItem[];
}

const adminNavigationGroups: AdminNavigationGroup[] = [
  {
    id: 'submissions',
    labelKey: 'menu.submissions',
    items: [
      { labelKey: 'menu.newSubmission', href: '/admin/new-submission', roles: ['admin'] },
      { labelKey: 'menu.allSubmissions', href: '/admin/submissions', roles: ['admin'] },
      { labelKey: 'menu.issues', href: '/admin/numeros', roles: ['admin'] },
    ],
  },
  {
    id: 'statistics',
    labelKey: 'menu.statistics',
    items: [
      { labelKey: 'menu.articles', href: '/admin/statistics/articulos', roles: ['admin'] },
      { labelKey: 'menu.issues', href: '/admin/statistics/numeros', roles: ['admin'] },
      { labelKey: 'menu.magazine', href: '/admin/statistics/revista', roles: ['admin'] },
      { labelKey: 'menu.editorialActivity', href: '/admin/statistics/actividad-editorial', roles: ['admin'] },
      { labelKey: 'menu.users', href: '/admin/statistics/usuarios', roles: ['admin'] },
      { labelKey: 'menu.reviewReport', href: '/admin/statistics/informe-revision', roles: ['admin'] },
      { labelKey: 'menu.views', href: '/admin/statistics/vistas', roles: ['admin'] },
    ],
  },
  {
    id: 'tools',
    labelKey: 'menu.tools',
    items: [
      { labelKey: 'menu.emailTemplates', href: '/admin/plantillas-correo', roles: ['admin'] },
      { labelKey: 'menu.auditLogs', href: '/admin/audit-logs', roles: ['admin'] },
      { labelKey: 'menu.usersRoles', href: '/admin/users', roles: ['admin'] },
      { labelKey: 'menu.siteManagement', href: '/admin/portal', roles: ['admin'] },
      { labelKey: 'menu.helpCenter', href: '/admin/help', roles: ['admin'] },
      { labelKey: 'menu.viewPublicPortal', href: '/', roles: ['admin'], external: true },
    ],
  },
  {
    id: 'communication',
    labelKey: 'menu.communication',
    items: [
      { labelKey: 'menu.messaging', href: '/admin/mensajeria', roles: ['admin'] },
    ],
  },
  {
    id: 'profile',
    labelKey: 'menu.profile',
    items: [
      { labelKey: 'menu.myProfile', href: '/admin/profile', roles: ['admin'] },
    ],
  },
];

function getActiveNavigationGroup(pathname: string) {
  return adminNavigationGroups.find(group =>
    group.items.some(item => !item.external && pathname.startsWith(item.href)),
  )?.id ?? null;
}

export function AdminLayout({ children }: AdminLayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [expandedGroup, setExpandedGroup] = useState(() => getActiveNavigationGroup(location.pathname));
  const [, forceUpdate] = useState({});
  const { user, logout } = useAuth();

  useEffect(() => {
    const activeGroup = getActiveNavigationGroup(location.pathname);
    if (activeGroup) {
      setExpandedGroup(activeGroup);
    }
  }, [location.pathname]);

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

        <nav className="flex-1 p-4 space-y-3 overflow-y-auto h-[calc(100vh-240px)]">
          {adminNavigationGroups.map(group => {
            const items = group.items.filter(item => user && item.roles.includes(user.role));
            if (items.length === 0) {
              return null;
            }

            const isExpanded = expandedGroup === group.id;
            const contentId = `admin-navigation-${group.id}`;

            return (
              <section key={group.id}>
                <h3>
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    aria-controls={contentId}
                    onClick={() => setExpandedGroup(isExpanded ? null : group.id)}
                    className="flex w-full items-center justify-between rounded px-3 py-2 text-left text-xs font-semibold uppercase tracking-wider text-gray-900 hover:bg-gray-100"
                  >
                    {i18n.t(group.labelKey)}
                    <ChevronDown
                      aria-hidden="true"
                      className={`h-4 w-4 transition-transform ${isExpanded ? '' : '-rotate-90'}`}
                    />
                  </button>
                </h3>
                <div id={contentId} hidden={!isExpanded} className="mt-1">
                  {items.map(item => {
                    const active = !item.external && isActive(item.href);
                    const className = `block px-3 py-2 text-sm transition-colors ${
                      active ? 'font-semibold' : 'text-gray-700 hover:text-gray-900 hover:bg-gray-100'
                    }`;

                    return item.external ? (
                      <a
                        key={item.href}
                        href={item.href}
                        target="_blank"
                        rel="noreferrer"
                        className={className}
                        onClick={() => setSidebarOpen(false)}
                      >
                        {i18n.t(item.labelKey)}
                      </a>
                    ) : (
                      <Link
                        key={item.href}
                        to={item.href}
                        onClick={() => setSidebarOpen(false)}
                        className={className}
                        style={{ color: active ? FESC_RED : undefined }}
                      >
                        {i18n.t(item.labelKey)}
                      </Link>
                    );
                  })}
                </div>
              </section>
            );
          })}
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