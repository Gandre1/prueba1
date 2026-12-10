import { FileText, Clock, CheckCircle, TrendingUp, PlusCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import {
  EditorialSubmission,
  getSubmissionStats,
  SubmissionStats,
  submissionService,
} from '../../services/submissionService';
import { useAuth } from './auth-context';
import {
  getSubmissionStatusColor,
  getSubmissionStatusLabel,
} from '../lib/submission-status';
import { i18n } from '../lib/i18n';

const FESC_RED = '#e30513';
const FESC_DARK_RED = '#9c0f06';
const FESC_GRAY = '#3c3c3b';

export function Dashboard() {
  const { user } = useAuth();
  const [submissions, setSubmissions] = useState<EditorialSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<SubmissionStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    submissionService.getEditorialSubmissions()
      .then(({ submissions: result }) => {
        if (active) {
          setSubmissions(result);
          setError(null);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          console.error('Error al cargar el resumen editorial:', cause);
          setError(cause instanceof Error ? cause.message : i18n.t('dashboard.summaryError'));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    getSubmissionStats()
      .then((result) => {
        if (active) {
          setStats(result);
          setStatsError(null);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          console.error('Error al cargar las estadísticas de envíos:', cause);
          setStatsError(cause instanceof Error ? cause.message : i18n.t('dashboard.statsError'));
        }
      })
      .finally(() => {
        if (active) setStatsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      {/* Header con botón de acción */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl mb-2" style={{ color: FESC_DARK_RED, fontFamily: "'Roboto', Calibri, sans-serif" }}>
            {i18n.t('dashboard.allSubmissions')}
          </h1>
          <p className="text-sm text-gray-600">
            {i18n.t('dashboard.overview')}
          </p>
        </div>
        {user?.role === 'admin' && (
          <Link
            to="/admin/new-submission"
            className="px-6 py-3 text-white rounded-lg hover:opacity-90 transition-all flex items-center gap-2 shadow-sm"
            style={{ backgroundColor: FESC_RED }}
          >
            <PlusCircle className="w-5 h-5" />
            <span className="font-medium">{i18n.t('dashboard.newSubmission')}</span>
          </Link>
        )}
      </div>

      {/* Tarjetas de métricas principales */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          icon={<FileText className="w-6 h-6" />}
          title={i18n.t('dashboard.totalSubmissions')}
          value={statsLoading ? '…' : statsError ? '—' : stats?.total ?? 0}
          subtitle={i18n.t('dashboard.allTime')}
          color={FESC_RED}
        />
        <MetricCard
          icon={<Clock className="w-6 h-6" />}
          title={i18n.t('status.inReview')}
          value={statsLoading ? '…' : statsError ? '—' : stats?.estados.en_revision.conteo ?? 0}
          subtitle={i18n.t('dashboard.pending')}
          color="#f59e0b"
        />
        <MetricCard
          icon={<CheckCircle className="w-6 h-6" />}
          title={i18n.t('status.accepted')}
          value={statsLoading ? '…' : statsError ? '—' : stats?.estados.aceptados.conteo ?? 0}
          subtitle={i18n.t('dashboard.acceptedArticles')}
          color="#10b981"
        />
        <MetricCard
          icon={<TrendingUp className="w-6 h-6" />}
          title={i18n.t('status.published')}
          value={statsLoading ? '…' : statsError ? '—' : stats?.estados.publicados.conteo ?? 0}
          subtitle={i18n.t('dashboard.publishedArticles')}
          color="#6366f1"
        />
      </div>

      {statsError && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {i18n.t('dashboard.statsError')} {statsError}
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {i18n.t('dashboard.submissionsError')} {error}
        </div>
      )}

      {/* Estado de envíos */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h2 className="text-xl mb-4" style={{ color: FESC_GRAY, fontFamily: "'Roboto', Calibri, sans-serif" }}>
          {i18n.t('dashboard.submissionStatus')}
        </h2>
        {statsLoading ? (
          <p className="text-sm text-gray-500">{i18n.t('dashboard.loadingStats')}</p>
        ) : stats ? (
          <div className="space-y-3">
            <StatusBar label={i18n.t('dashboard.new')} {...stats.estados.nuevos} color="#3b82f6" />
            <StatusBar label={i18n.t('status.inReview')} {...stats.estados.en_revision} color="#f59e0b" />
            <StatusBar label={i18n.t('dashboard.revisionRequested')} {...stats.estados.ajustes_solicitados} color="#ea580c" />
            <StatusBar label={i18n.t('status.accepted')} {...stats.estados.aceptados} color="#10b981" />
            <StatusBar label={i18n.t('status.rejected')} {...stats.estados.rechazados} color="#ef4444" />
            <StatusBar label={i18n.t('status.published')} {...stats.estados.publicados} color="#8b5cf6" />
          </div>
        ) : (
          <p className="text-sm text-gray-500">{i18n.t('dashboard.statsUnavailable')}</p>
        )}
      </div>

      {/* Lista de TODOS los envíos */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl" style={{ color: FESC_GRAY, fontFamily: "'Roboto', Calibri, sans-serif" }}>
            {i18n.tWith('dashboard.allArticles', { count: String(submissions.length) })}
          </h2>
          <Link
            to={user?.role === 'editor' ? '/editor/submissions' : '/admin/submissions'}
            className="text-sm hover:underline"
            style={{ color: FESC_RED }}
          >
            {i18n.t('dashboard.viewAllManagement')}
          </Link>
        </div>

        {loading ? (
          <p className="py-8 text-center text-sm text-gray-500">{i18n.t('dashboard.loadingSubmissions')}</p>
        ) : submissions.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            <FileText className="w-12 h-12 mx-auto mb-3 text-gray-400" />
            <p className="text-sm">{i18n.t('dashboard.noSubmissions')}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {submissions.map((submission) => (
              <Link
                key={submission.id}
                to={`${user?.role === 'editor' ? '/editor/submissions' : '/admin/submissions'}/${encodeURIComponent(submission.id)}`}
                className="block p-4 border border-gray-200 rounded hover:border-gray-300 hover:shadow-sm transition-all"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-mono text-gray-500">{submission.id}</span>
                      <span
                        className="px-2 py-0.5 rounded text-xs font-medium"
                        style={{
                          backgroundColor: `${getSubmissionStatusColor(submission.estado)}20`,
                          color: getSubmissionStatusColor(submission.estado),
                        }}
                      >
                        {getSubmissionStatusLabel(submission.estado)}
                      </span>
                    </div>
                    <h3 className="font-medium text-gray-900 mb-1">
                      {submission.titulo}
                    </h3>
                    <p className="text-sm text-gray-600">
                      {submission.autor_nombre} • {submission.seccion || i18n.t('dashboard.sectionMissing')} • {formatDate(submission.fecha_envio || submission.created_at)}
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Envíos recientes */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h2 className="text-xl mb-4" style={{ color: FESC_GRAY, fontFamily: "'Roboto', Calibri, sans-serif" }}>
          {i18n.t('dashboard.recentSubmissions')}
        </h2>
        <RecentActivity submissions={submissions.slice(0, 5)} />
      </div>
    </div>
  );
}

function MetricCard({ icon, title, value, subtitle, color }: {
  icon: React.ReactNode;
  title: string;
  value: number | string;
  subtitle: string;
  color: string;
}) {
  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="p-2 rounded" style={{ backgroundColor: `${color}20` }}>
          <div style={{ color }}>{icon}</div>
        </div>
      </div>
      <h3 className="text-sm text-gray-600 mb-1">{title}</h3>
      <p className="text-2xl font-bold mb-1" style={{ color: FESC_DARK_RED }}>
        {value}
      </p>
      <p className="text-xs text-gray-500">{subtitle}</p>
    </div>
  );
}

function StatusBar({ label, conteo, porcentaje, color }: {
  label: string;
  conteo: number;
  porcentaje: number;
  color: string;
}) {
  const formattedPercentage = Number.isInteger(porcentaje) ? String(porcentaje) : porcentaje.toFixed(2);

  return (
    <div>
      <div className="flex justify-between items-center mb-1">
        <span className="text-sm" style={{ color: FESC_GRAY }}>{label}</span>
        <span className="text-sm font-semibold" style={{ color: FESC_GRAY }}>
          {conteo} ({formattedPercentage}%)
        </span>
      </div>
      <div className="w-full bg-gray-200 rounded-full h-2">
        <div
          className="h-2 rounded-full transition-all"
          style={{ width: `${porcentaje}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

function RecentActivity({ submissions }: { submissions: EditorialSubmission[] }) {
  if (submissions.length === 0) {
    return <p className="text-sm text-gray-500">{i18n.t('dashboard.noRecent')}</p>;
  }
  return (
    <div className="space-y-4">
      {submissions.map((submission) => (
        <div key={submission.id} className="flex items-center gap-3">
          <div className="p-2 rounded" style={{ backgroundColor: `${FESC_RED}20` }}>
            <FileText className="w-5 h-5" style={{ color: FESC_RED }} />
          </div>
          <div>
            <p className="text-sm font-semibold" style={{ color: FESC_GRAY }}>{submission.titulo}</p>
            <p className="text-xs text-gray-500">
              {submission.autor_nombre} · {formatDate(submission.fecha_envio || submission.created_at)}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}

function formatDate(value: string | null): string {
  if (!value) return 'Fecha pendiente';
  const date = new Date(value.replace(' ', 'T'));
  return Number.isNaN(date.getTime())
    ? i18n.t('submissions.dateUnavailable')
    : date.toLocaleDateString(i18n.getCurrentLanguage() === 'es' ? 'es-ES' : 'en-US');
}