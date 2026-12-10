import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import axios from 'axios';
import {
  AlertCircle,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Clock3,
  Download,
  Eye,
  FileText,
  Layers3,
  RefreshCw,
  Send,
  Users,
} from 'lucide-react';
import {
  AnalyticsOverview,
  AnalyticsFilters,
  ArticleStatus,
  EditorialTimes,
  IssuesSummary,
  ReviewersPerformance,
  ViewsSummary,
  exportAnalyticsReport,
  getEditorialTimes,
  getIssuesSummary,
  getOverview,
  getReviewersPerformance,
  getViewsSummary,
} from '../../services/analyticsService';
import { getIssues, Issue } from '../../services/issueService';
import { useLanguage } from '../lib/i18n';

interface DashboardData {
  overview: AnalyticsOverview;
  editorialTimes: EditorialTimes;
  issuesSummary: IssuesSummary;
  reviewersPerformance: ReviewersPerformance;
  viewsSummary: ViewsSummary;
}

type AnalyticsSection = 'articulos' | 'numeros' | 'revista' | 'actividad-editorial' | 'usuarios' | 'informe-revision' | 'vistas';

const SECTION_DETAILS: Record<AnalyticsSection, { title: string; description: string }> = {
  articulos: {
    title: 'Estadísticas de artículos',
    description: 'Flujo editorial, estados y secciones de los artículos.',
  },
  numeros: {
    title: 'Estadísticas de números',
    description: 'Publicaciones y artículos agrupados por volumen y número.',
  },
  revista: {
    title: 'Panorama de la revista',
    description: 'Resumen de producción editorial, publicaciones y participación.',
  },
  'actividad-editorial': {
    title: 'Actividad editorial',
    description: 'Tiempos de decisión y avance de las revisiones editoriales.',
  },
  usuarios: {
    title: 'Estadísticas de usuarios/as',
    description: 'Participación de la comunidad editorial por rol.',
  },
  'informe-revision': {
    title: 'Informe de revisión',
    description: 'Revisiones asignadas, dictámenes completados y actividad de evaluadores.',
  },
  vistas: {
    title: 'Vistas y descargas',
    description: 'Consultas de artículos publicados y descargas de sus galeradas.',
  },
};

const SECTION_DETAILS_EN: Record<AnalyticsSection, { title: string; description: string }> = {
  articulos: { title: 'Article statistics', description: 'Editorial workflow, statuses, and article sections.' },
  numeros: { title: 'Issue statistics', description: 'Publications and articles grouped by volume and issue.' },
  revista: { title: 'Journal overview', description: 'Summary of editorial output, publications, and participation.' },
  'actividad-editorial': { title: 'Editorial activity', description: 'Decision times and progress of editorial reviews.' },
  usuarios: { title: 'User statistics', description: 'Editorial community participation by role.' },
  'informe-revision': { title: 'Review report', description: 'Assigned reviews, completed reports, and reviewer activity.' },
  vistas: { title: 'Views and downloads', description: 'Views of published articles and downloads of their galleys.' },
};

function getAnalyticsSection(pathname: string): AnalyticsSection {
  const slug = pathname.split('/').filter(Boolean).pop();
  if (slug === 'contador-iis') return 'informe-revision';
  if (slug === 'informes') return 'vistas';
  return slug && Object.prototype.hasOwnProperty.call(SECTION_DETAILS, slug)
    ? slug as AnalyticsSection
    : 'revista';
}

const STATUS_ROWS: { status: ArticleStatus; label: string; color: string }[] = [
  { status: 'submitted', label: 'Enviados', color: 'bg-cyan-500' },
  { status: 'under_review', label: 'En revisión', color: 'bg-amber-500' },
  { status: 'changes_requested', label: 'Cambios solicitados', color: 'bg-orange-500' },
  { status: 'accepted', label: 'Aceptados', color: 'bg-emerald-500' },
  { status: 'rejected', label: 'Rechazados', color: 'bg-rose-500' },
  { status: 'published', label: 'Publicados', color: 'bg-indigo-500' },
];

function getErrorMessage(error: unknown, language: 'es' | 'en'): string {
  const fallback = language === 'es' ? 'No fue posible cargar las estadísticas.' : 'Could not load analytics.';
  if (axios.isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message || error.message || fallback;
  }
  return error instanceof Error ? error.message : fallback;
}

function formatPublicationDate(value: string | null, locale: string): string {
  if (!value) return '';
  const date = new Date(value.includes(' ') ? value.replace(' ', 'T') : value);
  if (Number.isNaN(date.getTime())) return value.slice(0, 10);
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
  iconClass,
}: {
  label: string;
  value: string;
  detail: string;
  icon: typeof Send;
  iconClass: string;
}) {
  return (
    <article className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-gray-500">{label}</p>
          <p className="mt-3 text-3xl font-semibold tracking-tight text-gray-900">{value}</p>
        </div>
        <div className={`rounded-xl p-3 ${iconClass}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      </div>
      <p className="mt-3 text-sm text-gray-500">{detail}</p>
    </article>
  );
}

function DashboardSkeleton({ language }: { language: 'es' | 'en' }) {
  return (
    <div className="space-y-6" aria-label={language === 'es' ? 'Cargando estadísticas' : 'Loading analytics'} aria-busy="true">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-36 animate-pulse rounded-2xl border border-gray-200 bg-white p-5">
            <div className="h-4 w-2/3 rounded bg-gray-200" />
            <div className="mt-5 h-8 w-1/3 rounded bg-gray-200" />
            <div className="mt-4 h-3 w-1/2 rounded bg-gray-100" />
          </div>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        {Array.from({ length: 2 }, (_, index) => (
          <div key={index} className="h-80 animate-pulse rounded-2xl border border-gray-200 bg-white p-6">
            <div className="h-5 w-1/3 rounded bg-gray-200" />
            <div className="mt-8 space-y-6">
              {Array.from({ length: 4 }, (_, row) => (
                <div key={row} className="h-8 rounded bg-gray-100" />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AnalyticsDashboard() {
  const language = useLanguage();
  const text = (es: string, en: string) => language === 'es' ? es : en;
  const locale = language === 'es' ? 'es-CO' : 'en-US';
  const { pathname } = useLocation();
  const section = getAnalyticsSection(pathname);
  const sectionDetails = (language === 'es' ? SECTION_DETAILS : SECTION_DETAILS_EN)[section];
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [filters, setFilters] = useState<AnalyticsFilters>({});
  const [issueOptions, setIssueOptions] = useState<Issue[]>([]);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [overview, editorialTimes, issuesSummary, reviewersPerformance, viewsSummary, issues] = await Promise.all([
        getOverview(filters),
        getEditorialTimes(filters),
        getIssuesSummary(filters),
        getReviewersPerformance(filters),
        getViewsSummary(filters),
        getIssues(),
      ]);
      setData({ overview, editorialTimes, issuesSummary, reviewersPerformance, viewsSummary });
      setIssueOptions(issues);
    } catch (cause) {
      setError(getErrorMessage(cause, language));
    } finally {
      setLoading(false);
    }
  }, [filters, language]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleExport = async () => {
    setExporting(true);
    setExportError(null);
    try {
      const blob = await exportAnalyticsReport(filters);
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = 'analytics-report.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (cause) {
      setExportError(getErrorMessage(cause, language));
    } finally {
      setExporting(false);
    }
  };

  if (loading) return <DashboardSkeleton language={language} />;

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm">
        <AlertCircle className="mx-auto h-10 w-10 text-rose-500" aria-hidden="true" />
        <h2 className="mt-4 text-lg font-semibold text-gray-900">{text('No se pudieron cargar las estadísticas', 'Could not load analytics')}</h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-gray-600">
          {error || text('Intenta nuevamente en unos momentos.', 'Please try again in a few moments.')}
        </p>
        <button
          type="button"
          onClick={() => void loadDashboard()}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#e30513] px-4 py-2 text-sm font-medium text-white hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          {text('Reintentar', 'Retry')}
        </button>
      </div>
    );
  }

  const { overview, editorialTimes, issuesSummary, reviewersPerformance, viewsSummary } = data;
  const publishedCount = overview.articlesByStatus.published;
  const maxStatusCount = Math.max(1, ...STATUS_ROWS.map(({ status }) => overview.articlesByStatus[status]));
  const sectionRows = Object.entries(overview.articlesBySection).sort((left, right) => right[1] - left[1]);
  const maxSectionCount = Math.max(1, ...sectionRows.map(([, count]) => count));

  return (
    <div className="space-y-7">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-[#e30513]">{text('Gestión editorial · Estadísticas', 'Editorial management · Analytics')}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-gray-900 sm:text-3xl">
            {sectionDetails.title}
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            {sectionDetails.description}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => void handleExport()}
            disabled={exporting}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 disabled:cursor-wait disabled:opacity-60"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {exporting ? text('Exportando…', 'Exporting…') : 'Export CSV'}
          </button>
          <button
            type="button"
            onClick={() => void loadDashboard()}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {text('Actualizar', 'Refresh')}
          </button>
        </div>
      </header>

      {exportError && (
        <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {text('No fue posible exportar el informe:', 'Could not export the report:')} {exportError}
        </p>
      )}

      {section !== 'usuarios' && (
      <section aria-label={text('Filtros de analíticas', 'Analytics filters')} className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[repeat(4,minmax(0,1fr))_auto] xl:items-end">
          <label className="block text-sm font-medium text-gray-700">
            {text('Fecha de inicio', 'Start date')}
            <input
              type="date"
              value={filters.startDate || ''}
              onChange={(event) => setFilters((current) => ({
                ...current,
                startDate: event.target.value || undefined,
              }))}
              className="mt-1.5 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-100"
            />
          </label>
          <label className="block text-sm font-medium text-gray-700">
            {text('Fecha final', 'End date')}
            <input
              type="date"
              value={filters.endDate || ''}
              onChange={(event) => setFilters((current) => ({
                ...current,
                endDate: event.target.value || undefined,
              }))}
              className="mt-1.5 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-100"
            />
          </label>
          <label className="block text-sm font-medium text-gray-700">
            {text('Volumen / número', 'Volume / issue')}
            <select
              value={filters.issueId || ''}
              onChange={(event) => setFilters((current) => ({
                ...current,
                issueId: event.target.value ? Number(event.target.value) : undefined,
              }))}
              className="mt-1.5 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-100"
            >
              <option value="">{text('Todos los volúmenes', 'All volumes')}</option>
              {issueOptions.map((issue) => (
                <option key={issue.id} value={issue.id}>
                  Vol. {issue.volume} · N.º {issue.number} · {issue.year}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium text-gray-700">
            {text('Sección', 'Section')}
            <select
              value={filters.section || ''}
              onChange={(event) => setFilters((current) => ({
                ...current,
                section: event.target.value || undefined,
              }))}
              className="mt-1.5 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-100"
            >
              <option value="">{text('Todas las secciones', 'All sections')}</option>
              {sectionRows.map(([sectionName]) => (
                <option key={sectionName} value={sectionName}>{sectionName}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => setFilters({})}
            disabled={!filters.startDate && !filters.endDate && !filters.issueId && !filters.section}
            className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {text('Limpiar filtros', 'Clear filters')}
          </button>
        </div>
      </section>
      )}

      {section === 'articulos' && (
        <>
          <section aria-label={text('Indicadores de artículos', 'Article indicators')} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <MetricCard label={text('Total de artículos', 'Total articles')} value={overview.totalArticles.toLocaleString(locale)}
              detail={text('Artículos recibidos en el flujo editorial', 'Articles received in the editorial workflow')} icon={Send} iconClass="bg-sky-50 text-sky-700" />
            <MetricCard label={text('Tasa de aceptación', 'Acceptance rate')} value={`${overview.acceptanceRate.toLocaleString(locale)}%`}
              detail={text('Aceptados o publicados sobre decisiones', 'Accepted or published out of all decisions')} icon={ArrowUpRight} iconClass="bg-emerald-50 text-emerald-700" />
            <MetricCard label={text('Secciones activas', 'Active sections')} value={sectionRows.length.toLocaleString(locale)}
              detail={text('Secciones con artículos en el periodo', 'Sections with articles during the period')} icon={Layers3} iconClass="bg-violet-50 text-violet-700" />
          </section>
          <section className="grid gap-6 lg:grid-cols-2">
            <article className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
              <h2 className="mb-6 text-lg font-semibold text-gray-900">{text('Artículos por estado', 'Articles by status')}</h2>
              <div className="space-y-5">
                {STATUS_ROWS.map(({ status, label, color }) => {
                  const count = overview.articlesByStatus[status];
                  return (
                    <div key={status}>
                      <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                        <span className="font-medium text-gray-700">{({
                          submitted: text('Enviados', 'Submitted'),
                          under_review: text('En revisión', 'Under review'),
                          changes_requested: text('Cambios solicitados', 'Changes requested'),
                          accepted: text('Aceptados', 'Accepted'),
                          rejected: text('Rechazados', 'Rejected'),
                          published: text('Publicados', 'Published'),
                        } as Record<ArticleStatus, string>)[status] || label}</span>
                        <span className="tabular-nums text-gray-500">{count.toLocaleString(locale)}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                        <div className={`h-full rounded-full ${color}`} style={{ width: `${(count / maxStatusCount) * 100}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </article>
            <article className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
              <h2 className="mb-6 text-lg font-semibold text-gray-900">{text('Artículos por sección', 'Articles by section')}</h2>
              {sectionRows.length === 0 ? (
                <p className="py-8 text-center text-sm text-gray-500">{text('No hay artículos para los filtros seleccionados.', 'No articles match the selected filters.')}</p>
              ) : (
                <div className="space-y-5">
                  {sectionRows.map(([name, count]) => (
                    <div key={name}>
                      <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                        <span className="font-medium text-gray-700">{name}</span>
                        <span className="tabular-nums text-gray-500">{count.toLocaleString(locale)}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                        <div className="h-full rounded-full bg-[#e30513]" style={{ width: `${(count / maxSectionCount) * 100}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </article>
          </section>
        </>
      )}

      {section === 'numeros' && (
        <>
          <section className="grid gap-4 sm:grid-cols-2">
            <MetricCard label={text('Números publicados', 'Published issues')} value={issuesSummary.issues.length.toLocaleString(locale)}
              detail={text('Números con artículos publicados', 'Issues containing published articles')} icon={BookOpen} iconClass="bg-indigo-50 text-indigo-700" />
            <MetricCard label={text('Artículos publicados', 'Published articles')} value={issuesSummary.issues.reduce((total, issue) => total + issue.articles_count, 0).toLocaleString(locale)}
              detail={text('Artículos agrupados en los números mostrados', 'Articles grouped in the displayed issues')} icon={FileText} iconClass="bg-sky-50 text-sky-700" />
          </section>
          <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
            <div className="border-b border-gray-100 p-5 sm:p-6">
              <h2 className="text-lg font-semibold text-gray-900">{text('Publicaciones por número y volumen', 'Publications by issue and volume')}</h2>
              <p className="mt-1 text-sm text-gray-500">{text('Conteo de artículos publicados en cada número.', 'Number of published articles in each issue.')}</p>
            </div>
            {issuesSummary.issues.length === 0 ? (
              <p className="p-8 text-center text-sm text-gray-500">{text('Aún no hay números publicados para los filtros seleccionados.', 'No published issues match the selected filters yet.')}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead><tr className="border-b border-gray-200 text-xs uppercase tracking-wide text-gray-500">
                    <th scope="col" className="px-5 py-3 font-medium">{text('Volumen / número', 'Volume / issue')}</th>
                    <th scope="col" className="px-5 py-3 font-medium">{text('Título', 'Title')}</th>
                    <th scope="col" className="px-5 py-3 font-medium">{text('Fecha de publicación', 'Publication date')}</th>
                    <th scope="col" className="px-5 py-3 text-right font-medium">{text('Artículos', 'Articles')}</th>
                  </tr></thead>
                  <tbody className="divide-y divide-gray-100">
                    {issuesSummary.issues.map((issue) => (
                      <tr key={issue.id} className="text-gray-700">
                        <th scope="row" className="px-5 py-4 font-medium text-gray-900">
                          Vol. {issue.volume} · N.º {issue.number} · {issue.year}
                        </th>
                        <td className="px-5 py-4">{issue.title || text('Número publicado', 'Published issue')}</td>
                        <td className="px-5 py-4">{formatPublicationDate(issue.published_at, locale) || text('Fecha no disponible', 'Date unavailable')}</td>
                        <td className="px-5 py-4 text-right tabular-nums">{issue.articles_count.toLocaleString(locale)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {section === 'revista' && (
        <>
          <section aria-label={text('Panorama de la revista', 'Journal overview')} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard label={text('Artículos recibidos', 'Articles received')} value={overview.totalArticles.toLocaleString(locale)}
              detail={text('Producción total en el flujo editorial', 'Total output in the editorial workflow')} icon={FileText} iconClass="bg-sky-50 text-sky-700" />
            <MetricCard label={text('Artículos publicados', 'Published articles')} value={publishedCount.toLocaleString(locale)}
              detail={text('Artículos publicados en la revista', 'Articles published in the journal')} icon={BookOpen} iconClass="bg-indigo-50 text-indigo-700" />
            <MetricCard label={text('Números publicados', 'Published issues')} value={issuesSummary.issues.length.toLocaleString(locale)}
              detail={text('Volúmenes con artículos publicados', 'Volumes containing published articles')} icon={Layers3} iconClass="bg-violet-50 text-violet-700" />
            <MetricCard label={text('Tasa de aceptación', 'Acceptance rate')} value={`${overview.acceptanceRate.toLocaleString(locale)}%`}
              detail={text('Aceptados o publicados sobre decisiones', 'Accepted or published out of all decisions')} icon={ArrowUpRight} iconClass="bg-emerald-50 text-emerald-700" />
          </section>
          <article className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="mb-5 text-lg font-semibold text-gray-900">{text('Publicaciones recientes', 'Recent publications')}</h2>
            {issuesSummary.issues.length === 0 ? (
              <p className="py-8 text-center text-sm text-gray-500">{text('Aún no hay artículos publicados en números.', 'There are no articles published in issues yet.')}</p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {issuesSummary.issues.slice(0, 6).map((issue) => (
                  <div key={issue.id} className="rounded-xl border border-gray-100 bg-gray-50 p-4">
                    <p className="font-semibold text-gray-900">Vol. {issue.volume} · {text('N.º', 'No.')} {issue.number} · {issue.year}</p>
                    <p className="mt-1 truncate text-sm text-gray-600">{issue.title || text('Número publicado', 'Published issue')}</p>
                    <p className="mt-3 text-xs text-gray-500">{formatPublicationDate(issue.published_at, locale) || text('Fecha no disponible', 'Date unavailable')}</p>
                    <p className="mt-2 text-sm font-medium text-[#e30513]">{issue.articles_count.toLocaleString(locale)} {text('artículos', 'articles')}</p>
                  </div>
                ))}
              </div>
            )}
          </article>
        </>
      )}

      {section === 'actividad-editorial' && (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <MetricCard label={text('Tiempo promedio hasta decisión', 'Average time to decision')}
              value={editorialTimes.averageDecisionDays === null ? '—' : editorialTimes.averageDecisionDays.toLocaleString(locale, { maximumFractionDigits: 2 })}
              detail={text('Días desde el envío hasta la primera decisión', 'Days from submission to the first decision')} icon={Clock3} iconClass="bg-amber-50 text-amber-700" />
            <MetricCard label={text('Revisiones completadas', 'Completed reviews')} value={editorialTimes.reviews.completed.toLocaleString(locale)}
              detail={`${text('De', 'Of')} ${editorialTimes.reviews.assigned.toLocaleString(locale)} ${text('revisiones asignadas', 'assigned reviews')}`} icon={CheckCircle2} iconClass="bg-emerald-50 text-emerald-700" />
            <MetricCard label={text('Revisiones pendientes', 'Pending reviews')} value={editorialTimes.reviews.pending.toLocaleString(locale)}
              detail={text('Asignaciones aún sin completar', 'Assignments not yet completed')} icon={Users} iconClass="bg-violet-50 text-violet-700" />
          </section>
          <article className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-2 flex justify-between gap-4 text-sm">
              <h2 className="font-semibold text-gray-900">{text('Cumplimiento de revisiones', 'Review completion rate')}</h2>
              <span className="font-semibold tabular-nums text-gray-800">{editorialTimes.reviews.completionRate.toLocaleString(locale)}%</span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-gray-100" role="progressbar"
              aria-label={text('Porcentaje de revisiones completadas', 'Percentage of completed reviews')} aria-valuemin={0} aria-valuemax={100}
              aria-valuenow={editorialTimes.reviews.completionRate}>
              <div className="h-full rounded-full bg-violet-600 transition-all"
                style={{ width: `${Math.min(100, Math.max(0, editorialTimes.reviews.completionRate))}%` }} />
            </div>
          </article>
        </>
      )}

      {section === 'usuarios' && (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Object.entries(overview.usersByRole).map(([role, total]) => (
              <MetricCard key={role} label={role === 'reviewer' ? text('Revisores/as', 'Reviewers') : role === 'author' ? text('Autores/as', 'Authors') : role === 'admin' ? text('Administradores/as', 'Administrators') : text('Editores/as', 'Editors')}
                value={total.toLocaleString(locale)} detail={text('Usuarios registrados con este rol', 'Users registered with this role')}
                icon={Users} iconClass="bg-sky-50 text-sky-700" />
            ))}
          </section>
          <article className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="mb-5 text-lg font-semibold text-gray-900">{text('Participación por rol', 'Participation by role')}</h2>
            <div className="divide-y divide-gray-100">
              {Object.entries(overview.usersByRole).map(([role, total]) => (
                <div key={role} className="flex items-center justify-between py-3 text-sm">
                  <span className="font-medium capitalize text-gray-700">{role}</span>
                  <span className="tabular-nums text-gray-600">{total.toLocaleString(locale)} {text('usuarios', 'users')}</span>
                </div>
              ))}
            </div>
          </article>
        </>
      )}

      {section === 'informe-revision' && (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard label={text('Revisiones asignadas', 'Assigned reviews')} value={editorialTimes.reviews.assigned.toLocaleString(locale)}
              detail={text('Asignaciones en el periodo filtrado', 'Assignments in the filtered period')} icon={Send} iconClass="bg-sky-50 text-sky-700" />
            <MetricCard label={text('Dictámenes completados', 'Completed reports')} value={editorialTimes.reviews.completed.toLocaleString(locale)}
              detail={text('Revisiones con dictamen registrado', 'Reviews with a submitted report')} icon={CheckCircle2} iconClass="bg-emerald-50 text-emerald-700" />
            <MetricCard label={text('Pendientes', 'Pending')} value={editorialTimes.reviews.pending.toLocaleString(locale)}
              detail={text('Revisiones aún sin completar', 'Reviews not yet completed')} icon={Clock3} iconClass="bg-amber-50 text-amber-700" />
            <MetricCard label={text('Cumplimiento', 'Completion rate')} value={`${editorialTimes.reviews.completionRate.toLocaleString(locale)}%`}
              detail={text('Porcentaje de revisiones completas', 'Percentage of completed reviews')} icon={ArrowUpRight} iconClass="bg-violet-50 text-violet-700" />
          </section>
          <article className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5">
              <h2 className="text-lg font-semibold text-gray-900">{text('Rendimiento de evaluadores', 'Reviewer performance')}</h2>
              <p className="mt-1 text-sm text-gray-500">{text('Asignaciones, cumplimiento y tiempo promedio de respuesta en el periodo.', 'Assignments, completion rate, and average response time during the period.')}</p>
            </div>
            {reviewersPerformance.reviewers.length === 0 ? (
              <p className="py-8 text-center text-sm text-gray-500">{text('No hay evaluadores para los filtros seleccionados.', 'No reviewers match the selected filters.')}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead><tr className="border-b border-gray-200 text-xs uppercase tracking-wide text-gray-500">
                    <th scope="col" className="px-3 py-3 font-medium">{text('Evaluador', 'Reviewer')}</th>
                    <th scope="col" className="px-3 py-3 text-right font-medium">{text('Asignadas', 'Assigned')}</th>
                    <th scope="col" className="px-3 py-3 text-right font-medium">{text('Completadas', 'Completed')}</th>
                    <th scope="col" className="px-3 py-3 text-right font-medium">{text('Pendientes', 'Pending')}</th>
                    <th scope="col" className="px-3 py-3 text-right font-medium">{text('Cumplimiento', 'Completion rate')}</th>
                    <th scope="col" className="px-3 py-3 text-right font-medium">{text('Días promedio', 'Average days')}</th>
                  </tr></thead>
                  <tbody className="divide-y divide-gray-100">
                    {reviewersPerformance.reviewers.map((reviewer) => (
                      <tr key={reviewer.correo} className="text-gray-700">
                        <th scope="row" className="px-3 py-3 font-medium text-gray-900">
                          <span className="block">{reviewer.nombre}</span>
                          <span className="mt-0.5 block text-xs font-normal text-gray-500">{reviewer.correo}</span>
                        </th>
                        <td className="px-3 py-3 text-right tabular-nums">{reviewer.assignedReviews.toLocaleString(locale)}</td>
                        <td className="px-3 py-3 text-right tabular-nums">{reviewer.completedReviews.toLocaleString(locale)}</td>
                        <td className="px-3 py-3 text-right tabular-nums">{reviewer.pendingReviews.toLocaleString(locale)}</td>
                        <td className="px-3 py-3 text-right tabular-nums">{reviewer.completionRate.toLocaleString(locale)}%</td>
                        <td className="px-3 py-3 text-right tabular-nums">
                          {reviewer.averageResponseDays === null ? '—' : reviewer.averageResponseDays.toLocaleString(locale, { maximumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </article>
        </>
      )}

      {section === 'vistas' && (
        <>
          <section className="grid gap-4 sm:grid-cols-2">
            <MetricCard label={text('Vistas de artículos', 'Article views')} value={viewsSummary.totalViews.toLocaleString(locale)}
              detail={text('Consultas a artículos publicados', 'Views of published articles')} icon={Eye} iconClass="bg-sky-50 text-sky-700" />
            <MetricCard label={text('Descargas de galeradas', 'Galley downloads')} value={viewsSummary.totalDownloads.toLocaleString(locale)}
              detail={text('Descargas registradas de PDF/HTML', 'Recorded PDF/HTML downloads')} icon={Download} iconClass="bg-indigo-50 text-indigo-700" />
          </section>
          <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
            <div className="border-b border-gray-100 p-5 sm:p-6">
              <h2 className="text-lg font-semibold text-gray-900">{text('Vistas y descargas por artículo', 'Views and downloads by article')}</h2>
            </div>
            {viewsSummary.articles.length === 0 ? (
              <p className="p-8 text-center text-sm text-gray-500">{text('No hay artículos publicados con estos filtros.', 'No published articles match these filters.')}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead><tr className="border-b border-gray-200 text-xs uppercase tracking-wide text-gray-500">
                    <th scope="col" className="px-5 py-3 font-medium">{text('Artículo', 'Article')}</th>
                    <th scope="col" className="px-5 py-3 font-medium">{text('Número', 'Issue')}</th>
                    <th scope="col" className="px-5 py-3 text-right font-medium">{text('Vistas', 'Views')}</th>
                    <th scope="col" className="px-5 py-3 text-right font-medium">{text('Descargas', 'Downloads')}</th>
                  </tr></thead>
                  <tbody className="divide-y divide-gray-100">
                    {viewsSummary.articles.map((article) => (
                      <tr key={article.articleId} className="text-gray-700">
                        <th scope="row" className="px-5 py-4 font-medium text-gray-900">{article.title}</th>
                        <td className="px-5 py-4">Vol. {article.volume} · {text('N.º', 'No.')} {article.number} · {article.year}</td>
                        <td className="px-5 py-4 text-right tabular-nums">{article.views.toLocaleString(locale)}</td>
                        <td className="px-5 py-4 text-right tabular-nums">{article.downloads.toLocaleString(locale)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
