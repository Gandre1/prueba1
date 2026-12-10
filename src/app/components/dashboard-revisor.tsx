import { FileText, Clock, CheckCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ReviewerAssignment, submissionService } from '../../services/submissionService';
import { i18n } from '../lib/i18n';

const FESC_RED = '#e30513';
const FESC_DARK_RED = '#9c0f06';
const FESC_GRAY = '#3c3c3b';

export function DashboardRevisor() {
  const [assignments, setAssignments] = useState<ReviewerAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    submissionService.getMyReviews()
      .then(({ reviews }) => {
        if (active) setAssignments(reviews);
      })
      .catch((cause: unknown) => {
        if (active) {
          console.error('Error al cargar las asignaciones del revisor:', cause);
          setError(cause instanceof Error ? cause.message : i18n.t('reviewerDashboard.loadError'));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const completed = assignments.filter((review) => review.estado_revision === 'completado').length;
  const stats = {
    total: assignments.length,
    pendientes: assignments.length - completed,
    completadas: completed,
  };

  return (
    <div className="space-y-6">
      {/* Header simple */}
      <div>
        <h1 className="text-3xl mb-2" style={{ color: FESC_DARK_RED, fontFamily: "'Roboto', Calibri, sans-serif" }}>
          {i18n.t('reviewerDashboard.title')}
        </h1>
        <p className="text-sm text-gray-600">
          {i18n.t('reviewerDashboard.description')}
        </p>
      </div>

      {/* Tarjetas de métricas */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <MetricCard
          icon={<FileText className="w-6 h-6" />}
          title={i18n.t('reviewerDashboard.assigned')}
          value={loading ? 0 : stats.total}
          subtitle={i18n.t('reviewerDashboard.articles')}
          color={FESC_RED}
        />
        <MetricCard
          icon={<Clock className="w-6 h-6" />}
          title={i18n.t('reviewerDashboard.pending')}
          value={loading ? 0 : stats.pendientes}
          subtitle={i18n.t('reviewerDashboard.toReview')}
          color="#f59e0b"
        />
        <MetricCard
          icon={<CheckCircle className="w-6 h-6" />}
          title={i18n.t('reviewerDashboard.completed')}
          value={loading ? 0 : stats.completadas}
          subtitle={i18n.t('reviewerDashboard.reviews')}
          color="#10b981"
        />
      </div>

      {/* Artículos asignados */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h2 className="text-xl mb-4" style={{ color: FESC_GRAY, fontFamily: "'Roboto', Calibri, sans-serif" }}>
          {i18n.t('reviewerDashboard.reviewing')}
        </h2>

        {error ? (
          <p role="alert" className="rounded border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </p>
        ) : loading ? (
          <p role="status" className="py-8 text-center text-sm text-gray-500">{i18n.t('reviewerDashboard.loading')}</p>
        ) : assignments.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            <FileText className="w-12 h-12 mx-auto mb-3 text-gray-400" />
            <p className="text-sm">{i18n.t('reviewerDashboard.empty')}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {assignments.map((review) => {
              const isCompleted = review.estado_revision === 'completado';
              const deadline = review.fecha_limite.slice(0, 10);
              const today = new Date();
              const todayString = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
              const isOverdue = !isCompleted && deadline < todayString;

              return (
                <Link
                  key={review.id}
                  to={`/revisor/asignados/${review.submission_id}`}
                  className="block rounded border border-gray-200 p-4 transition-all hover:border-gray-300 hover:shadow-sm"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium text-gray-900 truncate mb-1">
                        {review.titulo || i18n.t('reviewerDashboard.noTitle')}
                      </h3>
                      <p className="text-sm text-gray-600">
                        {review.seccion || i18n.t('reviewerDashboard.noSection')} · {i18n.t('reviewerDashboard.deadline')}{' '}
                        {new Date(`${deadline}T00:00:00`).toLocaleDateString(i18n.getCurrentLanguage() === 'es' ? 'es-ES' : 'en-US')}
                      </p>
                    </div>
                    <span
                      className="px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap"
                      style={{
                        backgroundColor: isCompleted ? '#dcfce7' : isOverdue ? '#fee2e2' : '#fef3c7',
                        color: isCompleted ? '#15803d' : isOverdue ? '#b91c1c' : '#b45309',
                      }}
                    >
                      {i18n.t(isCompleted ? 'reviewerDashboard.sent' : isOverdue ? 'reviewerDashboard.overdue' : 'reviewerDashboard.pending')}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {/* Información útil */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h3 className="text-sm font-medium text-blue-900 mb-2">{i18n.t('reviewerDashboard.process')}</h3>
        <ul className="text-sm text-blue-800 space-y-1">
          <li>• {i18n.t('reviewerDashboard.step1')}</li>
          <li>• {i18n.t('reviewerDashboard.step2')}</li>
          <li>• {i18n.t('reviewerDashboard.step4')}</li>
          <li>• {i18n.t('reviewerDashboard.step5')}</li>
        </ul>
      </div>
    </div>
  );
}

function MetricCard({ icon, title, value, subtitle, color }: {
  icon: React.ReactNode;
  title: string;
  value: number;
  subtitle: string;
  color: string;
}) {
  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
      <div className="flex items-center gap-4">
        <div className="p-3 rounded-lg" style={{ backgroundColor: color + '20' }}>
          <div style={{ color }}>
            {icon}
          </div>
        </div>
        <div className="flex-1">
          <p className="text-sm text-gray-600">{title}</p>
          <p className="text-2xl font-semibold text-gray-900">{value}</p>
          <p className="text-xs text-gray-500">{subtitle}</p>
        </div>
      </div>
    </div>
  );
}