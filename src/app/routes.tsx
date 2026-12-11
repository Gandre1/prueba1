import { cloneElement, type ReactElement } from 'react';
import { createBrowserRouter, useParams } from 'react-router';
import { Login } from './components/login';
import { ForgotPassword } from './components/forgot-password';
import { ResetPassword } from './components/reset-password';
import { Register } from './components/register';
import { SubmissionWizardNew } from './components/submission-wizard';
import { SubmissionSuccess } from './components/submission-success';
import { SubmissionsManagement } from './components/submissions-management';
import { SubmissionDetail } from './components/submission-detail';
import { AdminLayout } from './components/admin-layout';
import { AutorLayout } from './components/autor-layout';
import { EditorLayout } from './components/editor-layout';
import { RevisorLayout } from './components/revisor-layout';
import { Dashboard } from './components/dashboard';
import { DashboardAutor } from './components/dashboard-autor';
import { DashboardRevisor } from './components/dashboard-revisor';
import { ReviewerReviewHistory } from './components/reviewer-review-history';
import { Profile } from './components/profile';
import { Mensajeria } from './components/mensajeria';
import { Navigate } from 'react-router';
import { ProtectedRoute } from './components/protected-route';
import { IssuesManagement } from './components/issues-management';
import { PublicArchive } from './components/public-archive';
import { PublicSubmissionDetailPage } from './components/public-submission-detail';
import { PublicSearch } from './components/public-search';
import { EmailTemplatesManagement } from './components/email-templates-management';
import { AnalyticsDashboard } from './components/analytics-dashboard';
import { AuditLogsPage } from './components/audit-logs-page';
import { getDashboardPath, useAuth } from './components/auth-context';
import { PublicHelp } from './components/public-help';
import { HelpManagement } from './components/help-management';
import { SiteManagement } from './components/site-management';
import { PublicJournalInfo } from './components/public-journal-info';
import { UsersManagement } from './components/users-management';
import { PublicVisitTracker } from './components/public-visit-tracker';
import { PublicStatisticsPage } from './components/public-statistics-page';
import { PublicContactPage } from './components/public-contact-page';
import { PublicEditorialPoliciesPage } from './components/public-editorial-policies-page';
import { useLanguage } from './lib/i18n';

function LanguageAwareRoute({ element }: { element: ReactElement }) {
  useLanguage();
  return cloneElement(element);
}

function UnknownRouteRedirect() {
  const { user } = useAuth();
  return <Navigate to={user ? getDashboardPath(user.role) : '/login'} replace />;
}

// Admin
function AdminRoot() {
  return (
    <ProtectedRoute allowedRoles={['admin']}>
      <AdminLayout>
        <Navigate to="/admin/dashboard" replace />
      </AdminLayout>
    </ProtectedRoute>
  );
}

function AdminDashboardPage() {
  return (
    <ProtectedRoute allowedRoles={['admin']}>
      <AdminLayout>
        <Dashboard />
      </AdminLayout>
    </ProtectedRoute>
  );
}

function AdminSubmissionsPage() {
  return (
    <ProtectedRoute allowedRoles={['admin']}>
      <AdminLayout>
        <SubmissionsManagement />
      </AdminLayout>
    </ProtectedRoute>
  );
}

function AdminSubmissionDetailPage() {
  return (
    <ProtectedRoute allowedRoles={['admin']}>
      <AdminLayout>
        <SubmissionDetail />
      </AdminLayout>
    </ProtectedRoute>
  );
}

function AdminProfilePage() {
  return (
    <ProtectedRoute allowedRoles={['admin']}>
      <AdminLayout>
        <Profile />
      </AdminLayout>
    </ProtectedRoute>
  );
}

function AdminNewSubmissionPage() {
  return (
    <ProtectedRoute allowedRoles={['admin']}>
      <AdminLayout>
        <SubmissionWizardNew />
      </AdminLayout>
    </ProtectedRoute>
  );
}

function PublicAuthorSubmissionPage() {
  return (
    <ProtectedRoute allowedRoles={['author']}>
      <SubmissionWizardNew />
    </ProtectedRoute>
  );
}

function AdminMensajeriaPage() {
  return (
    <ProtectedRoute allowedRoles={['admin']}>
      <AdminLayout>
        <Mensajeria />
      </AdminLayout>
    </ProtectedRoute>
  );
}

function AdminIssuesPage() {
  return (
    <ProtectedRoute allowedRoles={['admin']}>
      <AdminLayout><IssuesManagement /></AdminLayout>
    </ProtectedRoute>
  );
}

function AdminEmailTemplatesPage() {
  return (
    <ProtectedRoute allowedRoles={['admin']}>
      <AdminLayout><EmailTemplatesManagement /></AdminLayout>
    </ProtectedRoute>
  );
}

function AdminAnalyticsPage() {
  const { section } = useParams();
  const sections = [
    'articulos',
    'numeros',
    'revista',
    'actividad-editorial',
    'usuarios',
    'informe-revision',
    'vistas',
  ];
  if (section && !sections.includes(section) && !['contador-iis', 'informes'].includes(section)) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  return (
    <ProtectedRoute allowedRoles={['admin']}>
      <AdminLayout>
        <AnalyticsDashboard />
      </AdminLayout>
    </ProtectedRoute>
  );
}

function AdminAuditLogsPage() {
  return (
    <ProtectedRoute allowedRoles={['admin']}>
      <AdminLayout>
        <AuditLogsPage />
      </AdminLayout>
    </ProtectedRoute>
  );
}

function AdminHelpManagementPage() {
  return (
    <ProtectedRoute allowedRoles={['admin']}>
      <AdminLayout>
        <HelpManagement />
      </AdminLayout>
    </ProtectedRoute>
  );
}

function AdminSiteManagementPage() {
  return (
    <ProtectedRoute allowedRoles={['admin']}>
      <AdminLayout>
        <SiteManagement />
      </AdminLayout>
    </ProtectedRoute>
  );
}

function AdminUsersManagementPage() {
  return (
    <ProtectedRoute allowedRoles={['admin']}>
      <AdminLayout>
        <UsersManagement />
      </AdminLayout>
    </ProtectedRoute>
  );
}

// Autor
function AutorRoot() {
  return (
    <ProtectedRoute allowedRoles={['author']}>
      <AutorLayout>
        <Navigate to="/autor/dashboard" replace />
      </AutorLayout>
    </ProtectedRoute>
  );
}

function AutorDashboardPage() {
  return (
    <ProtectedRoute allowedRoles={['author']}>
      <AutorLayout>
        <DashboardAutor />
      </AutorLayout>
    </ProtectedRoute>
  );
}

function AutorProfilePage() {
  return (
    <ProtectedRoute allowedRoles={['author']}>
      <AutorLayout>
        <Profile />
      </AutorLayout>
    </ProtectedRoute>
  );
}

function AutorNewSubmissionPage() {
  return (
    <ProtectedRoute allowedRoles={['author']}>
      <AutorLayout>
        <SubmissionWizardNew />
      </AutorLayout>
    </ProtectedRoute>
  );
}

function AutorSubmissionDetailPage() {
  return (
    <ProtectedRoute allowedRoles={['author']}>
      <AutorLayout>
        <SubmissionDetail />
      </AutorLayout>
    </ProtectedRoute>
  );
}

function AutorMensajeriaPage() {
  return (
    <ProtectedRoute allowedRoles={['author']}>
      <AutorLayout>
        <Mensajeria />
      </AutorLayout>
    </ProtectedRoute>
  );
}

// Editor
function EditorRoot() {
  return (
    <ProtectedRoute allowedRoles={['editor']}>
      <EditorLayout>
        <Navigate to="/editor/dashboard" replace />
      </EditorLayout>
    </ProtectedRoute>
  );
}

function EditorDashboardPage() {
  return (
    <ProtectedRoute allowedRoles={['editor']}>
      <EditorLayout>
        <Dashboard />
      </EditorLayout>
    </ProtectedRoute>
  );
}

function EditorSubmissionsPage() {
  return (
    <ProtectedRoute allowedRoles={['editor']}>
      <EditorLayout>
        <SubmissionsManagement />
      </EditorLayout>
    </ProtectedRoute>
  );
}

function EditorSubmissionDetailPage() {
  return (
    <ProtectedRoute allowedRoles={['editor']}>
      <EditorLayout>
        <SubmissionDetail />
      </EditorLayout>
    </ProtectedRoute>
  );
}

function EditorProfilePage() {
  return (
    <ProtectedRoute allowedRoles={['editor']}>
      <EditorLayout>
        <Profile />
      </EditorLayout>
    </ProtectedRoute>
  );
}

function EditorMensajeriaPage() {
  return (
    <ProtectedRoute allowedRoles={['editor']}>
      <EditorLayout>
        <Mensajeria />
      </EditorLayout>
    </ProtectedRoute>
  );
}

function EditorIssuesPage() {
  return (
    <ProtectedRoute allowedRoles={['editor']}>
      <EditorLayout><IssuesManagement /></EditorLayout>
    </ProtectedRoute>
  );
}

function EditorEmailTemplatesPage() {
  return (
    <ProtectedRoute allowedRoles={['editor']}>
      <EditorLayout><EmailTemplatesManagement /></EditorLayout>
    </ProtectedRoute>
  );
}

function EditorHelpManagementPage() {
  return (
    <ProtectedRoute allowedRoles={['editor']}>
      <EditorLayout>
        <HelpManagement />
      </EditorLayout>
    </ProtectedRoute>
  );
}

function EditorAnalyticsPage() {
  return (
    <ProtectedRoute allowedRoles={['editor']}>
      <EditorLayout>
        <AnalyticsDashboard />
      </EditorLayout>
    </ProtectedRoute>
  );
}

// Revisor
function RevisorRoot() {
  return (
    <ProtectedRoute allowedRoles={['reviewer']}>
      <RevisorLayout>
        <Navigate to="/revisor/dashboard" replace />
      </RevisorLayout>
    </ProtectedRoute>
  );
}

function RevisorDashboardPage() {
  return (
    <ProtectedRoute allowedRoles={['reviewer']}>
      <RevisorLayout>
        <DashboardRevisor />
      </RevisorLayout>
    </ProtectedRoute>
  );
}

function RevisorReviewHistoryPage() {
  return (
    <ProtectedRoute allowedRoles={['reviewer']}>
      <RevisorLayout>
        <ReviewerReviewHistory />
      </RevisorLayout>
    </ProtectedRoute>
  );
}

function RevisorSubmissionDetailPage() {
  return (
    <ProtectedRoute allowedRoles={['reviewer']}>
      <RevisorLayout>
        <SubmissionDetail />
      </RevisorLayout>
    </ProtectedRoute>
  );
}

function RevisorProfilePage() {
  return (
    <ProtectedRoute allowedRoles={['reviewer']}>
      <RevisorLayout>
        <Profile />
      </RevisorLayout>
    </ProtectedRoute>
  );
}

function RevisorMensajeriaPage() {
  return (
    <ProtectedRoute allowedRoles={['reviewer']}>
      <RevisorLayout>
        <Mensajeria />
      </RevisorLayout>
    </ProtectedRoute>
  );
}

const routeDefinitions = [
  {
    path: '/',
    element: <PublicVisitTracker><PublicArchive /></PublicVisitTracker>,
  },
  {
    path: '/public/issues',
    element: <PublicVisitTracker><PublicArchive /></PublicVisitTracker>,
  },
  {
    path: '/public/issues/:id',
    element: <PublicVisitTracker><PublicArchive /></PublicVisitTracker>,
  },
  {
    path: '/public/search',
    element: <PublicVisitTracker><PublicSearch /></PublicVisitTracker>,
  },
  {
    path: '/public/about',
    element: <PublicVisitTracker><PublicJournalInfo /></PublicVisitTracker>,
  },
  {
    path: '/public/statistics',
    element: <PublicVisitTracker><PublicStatisticsPage /></PublicVisitTracker>,
  },
  {
    path: '/contacto',
    element: <PublicVisitTracker><PublicContactPage /></PublicVisitTracker>,
  },
  {
    path: '/politicas-editoriales',
    element: <PublicVisitTracker><PublicEditorialPoliciesPage /></PublicVisitTracker>,
  },
  {
    path: '/public/submissions/:id',
    element: <PublicVisitTracker><PublicSubmissionDetailPage /></PublicVisitTracker>,
  },
  {
    path: '/help',
    element: <PublicVisitTracker><PublicHelp /></PublicVisitTracker>,
  },
  {
    path: '/login',
    element: <Login />,
  },
  {
    path: '/forgot-password',
    element: <ForgotPassword />,
  },
  {
    path: '/reset-password',
    element: <ResetPassword />,
  },
  {
    path: '/register',
    element: <Register />,
  },
  {
    path: '/submission/new',
    element: <PublicAuthorSubmissionPage />,
  },
  {
    path: '/submission/success',
    element: <SubmissionSuccess />,
  },
  // Admin routes
  {
    path: '/admin',
    element: <AdminRoot />,
  },
  {
    path: '/admin/dashboard',
    element: <AdminDashboardPage />,
  },
  {
    path: '/admin/submissions',
    element: <AdminSubmissionsPage />,
  },
  {
    path: '/admin/submissions/:id',
    element: <AdminSubmissionDetailPage />,
  },
  {
    path: '/admin/profile',
    element: <AdminProfilePage />,
  },
  {
    path: '/admin/new-submission',
    element: <AdminNewSubmissionPage />,
  },
  {
    path: '/admin/mensajeria',
    element: <AdminMensajeriaPage />,
  },
  {
    path: '/admin/numeros',
    element: <AdminIssuesPage />,
  },
  {
    path: '/admin/plantillas-correo',
    element: <AdminEmailTemplatesPage />,
  },
  {
    path: '/admin/statistics',
    element: <AdminAnalyticsPage />,
  },
  {
    path: '/admin/statistics/:section',
    element: <AdminAnalyticsPage />,
  },
  {
    path: '/admin/audit-logs',
    element: <AdminAuditLogsPage />,
  },
  {
    path: '/admin/help',
    element: <AdminHelpManagementPage />,
  },
  {
    path: '/admin/portal',
    element: <AdminSiteManagementPage />,
  },
  {
    path: '/admin/users',
    element: <AdminUsersManagementPage />,
  },
  // Autor routes
  {
    path: '/autor',
    element: <AutorRoot />,
  },
  {
    path: '/autor/dashboard',
    element: <AutorDashboardPage />,
  },
  {
    path: '/autor/envios',
    element: <AutorDashboardPage />,
  },
  {
    path: '/autor/envios/:id',
    element: <AutorSubmissionDetailPage />,
  },
  {
    path: '/autor/profile',
    element: <AutorProfilePage />,
  },
  {
    path: '/autor/new-submission',
    element: <AutorNewSubmissionPage />,
  },
  {
    path: '/autor/new-submission/:id',
    element: <AutorNewSubmissionPage />,
  },
  {
    path: '/autor/submission-detail/:id',
    element: <AutorSubmissionDetailPage />,
  },
  {
    path: '/autor/mensajeria',
    element: <AutorMensajeriaPage />,
  },
  // Editor routes
  {
    path: '/editor',
    element: <EditorRoot />,
  },
  {
    path: '/editor/dashboard',
    element: <EditorDashboardPage />,
  },
  {
    path: '/editor/submissions',
    element: <EditorSubmissionsPage />,
  },
  {
    path: '/editor/submissions/:id',
    element: <EditorSubmissionDetailPage />,
  },
  {
    path: '/editor/profile',
    element: <EditorProfilePage />,
  },
  {
    path: '/editor/mensajeria',
    element: <EditorMensajeriaPage />,
  },
  {
    path: '/editor/numeros',
    element: <EditorIssuesPage />,
  },
  {
    path: '/editor/plantillas-correo',
    element: <EditorEmailTemplatesPage />,
  },
  {
    path: '/editor/help',
    element: <EditorHelpManagementPage />,
  },
  {
    path: '/editor/statistics',
    element: <EditorAnalyticsPage />,
  },
  {
    path: '/editor/statistics/articulos',
    element: <EditorAnalyticsPage />,
  },
  {
    path: '/editor/statistics/revista',
    element: <EditorAnalyticsPage />,
  },
  // Revisor routes
  {
    path: '/revisor',
    element: <RevisorRoot />,
  },
  {
    path: '/revisor/dashboard',
    element: <RevisorDashboardPage />,
  },
  {
    path: '/revisor/historial',
    element: <RevisorReviewHistoryPage />,
  },
  {
    path: '/revisor/asignados',
    element: <RevisorDashboardPage />,
  },
  {
    path: '/revisor/asignados/:id',
    element: <RevisorSubmissionDetailPage />,
  },
  {
    path: '/revisor/profile',
    element: <RevisorProfilePage />,
  },
  {
    path: '/revisor/mensajeria',
    element: <RevisorMensajeriaPage />,
  },
  // Fallback
  {
    path: '*',
    element: <UnknownRouteRedirect />,
  },
];

export const router = createBrowserRouter(routeDefinitions.map((route) => ({
  ...route,
  element: route.element ? <LanguageAwareRoute element={route.element} /> : undefined,
})));