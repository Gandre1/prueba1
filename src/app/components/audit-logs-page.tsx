import axios from 'axios';
import { FormEvent, useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Filter,
  RefreshCw,
  Search,
  ShieldCheck,
  UserRound,
  X,
  type LucideIcon,
} from 'lucide-react';
import { i18n, useLanguage } from '../lib/i18n';
import {
  AuditLog,
  AuditLogsFilters,
  AuditLogsResponse,
  AuditSummary,
  getAuditLogs,
  getAuditSummary,
} from '../../services/auditService';

const PAGE_SIZE = 10;

function getErrorMessage(error: unknown): string {
  const language = i18n.getCurrentLanguage();
  const fallback = language === 'es' ? 'No fue posible cargar los logs de auditoría.' : 'Could not load audit logs.';
  if (axios.isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message || error.message || fallback;
  }
  return error instanceof Error ? error.message : fallback;
}

function formatDateTime(value: string, locale: string): string {
  const date = new Date(value.includes(' ') ? value.replace(' ', 'T') : value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function formatDetails(details: AuditLog['details']): string {
  if (details === null || details === undefined || details === '') return 'Sin detalles';
  if (typeof details === 'string') {
    try {
      return JSON.stringify(JSON.parse(details), null, 2);
    } catch {
      return details;
    }
  }
  return JSON.stringify(details, null, 2);
}

function MetricCard({
  label,
  value,
  icon: Icon,
  accent,
  percent,
  language,
}: {
  label: string;
  value: number;
  icon: LucideIcon;
  accent: string;
  percent?: number;
  language: 'es' | 'en';
}) {
  return (
    <article className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-gray-500">{label}</p>
          <p className="mt-3 text-3xl font-semibold tracking-tight text-gray-900">
            {value.toLocaleString(language === 'es' ? 'es-CO' : 'en-US')}
          </p>
        </div>
        <span className={`rounded-xl p-3 ${accent}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
      </div>
      {percent !== undefined && (
        <div className="mt-4">
          <div className="h-1.5 overflow-hidden rounded-full bg-gray-100">
            <div
              className="h-full rounded-full bg-current"
              style={{ width: `${percent}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-gray-500">{percent}% {language === 'es' ? 'del total' : 'of total'}</p>
        </div>
      )}
      {percent === undefined && (
        <p className="mt-3 text-sm text-gray-500">{language === 'es' ? 'Eventos registrados en el sistema' : 'Events recorded in the system'}</p>
      )}
    </article>
  );
}

function getActionAccent(index: number): string {
  const accents = [
    'bg-blue-50 text-blue-700',
    'bg-emerald-50 text-emerald-700',
    'bg-amber-50 text-amber-700',
    'bg-violet-50 text-violet-700',
    'bg-rose-50 text-rose-700',
  ];
  return accents[index % accents.length];
}

export function AuditLogsPage() {
  const language = useLanguage();
  const text = (es: string, en: string) => language === 'es' ? es : en;
  const locale = language === 'es' ? 'es-CO' : 'en-US';
  const [summary, setSummary] = useState<AuditSummary | null>(null);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [summaryReload, setSummaryReload] = useState(0);
  const [result, setResult] = useState<AuditLogsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [logsReload, setLogsReload] = useState(0);
  const [userFilter, setUserFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [appliedFilters, setAppliedFilters] = useState<AuditLogsFilters>({});

  useEffect(() => {
    let active = true;
    getAuditSummary()
      .then((data) => {
        if (active) {
          setSummary(data);
          setSummaryError(null);
        }
      })
      .catch((cause: unknown) => {
        if (active) setSummaryError(getErrorMessage(cause));
      });
    return () => {
      active = false;
    };
  }, [summaryReload]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    getAuditLogs({ ...appliedFilters, page, limit: PAGE_SIZE })
      .then((data) => {
        if (active) setResult(data);
      })
      .catch((cause: unknown) => {
        if (active) setError(getErrorMessage(cause));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [appliedFilters, page, logsReload]);

  const applyFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(1);
    setAppliedFilters({
      user: userFilter.trim() || undefined,
      action: actionFilter || undefined,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
    });
  };

  const clearFilters = () => {
    setUserFilter('');
    setActionFilter('');
    setStartDate('');
    setEndDate('');
    setPage(1);
    setAppliedFilters({});
  };

  const retryLogs = () => {
    setLogsReload((current) => current + 1);
  };

  const totalPages = result?.pagination.totalPages ?? 0;
  const currentPage = result?.pagination.page ?? page;
  const actionMetrics = summary?.byAction ?? [];

  return (
    <div className="space-y-7">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-[#e30513]">{text('Seguridad y seguimiento', 'Security and tracking')}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-gray-900 sm:text-3xl">
            {text('Logs de auditoría', 'Audit logs')}
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            {text('Consulta las acciones realizadas por los usuarios y su actividad reciente.', 'Review actions performed by users and their recent activity.')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setLogsReload((current) => current + 1);
            setSummaryReload((current) => current + 1);
          }}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 self-start rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 disabled:cursor-wait disabled:opacity-60 sm:self-auto"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          {text('Actualizar', 'Refresh')}
        </button>
      </header>

      {summaryError && (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
          <span>{summaryError}</span>
          <button
            type="button"
            onClick={() => setSummaryReload((current) => current + 1)}
            className="font-semibold underline underline-offset-2"
          >
            {text('Reintentar resumen', 'Retry summary')}
          </button>
        </div>
      )}

      <section aria-label={text('Resumen de auditoría', 'Audit summary')}>
        <div className="mb-3 flex items-center gap-2">
          <Activity className="h-4 w-4 text-gray-500" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-gray-800">{text('Actividad registrada', 'Recorded activity')}</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            label="Total de registros"
            value={summary?.total ?? 0}
            icon={ShieldCheck}
            accent="bg-red-50 text-[#e30513]"
            language={language}
          />
          {actionMetrics.map((item, index) => {
            const percent = summary?.total
              ? Math.round((item.total / summary.total) * 100)
              : 0;
            return (
              <MetricCard
                key={item.action}
                label={item.action.replace(/_/g, ' ')}
                value={item.total}
                icon={ClipboardList}
                accent={getActionAccent(index)}
                percent={percent}
                language={language}
              />
            );
          })}
          {summary && actionMetrics.length === 0 && (
            <div className="flex min-h-36 items-center rounded-2xl border border-dashed border-gray-300 bg-white p-5 text-sm text-gray-500">
              {text('Aún no hay acciones registradas.', 'No actions have been recorded yet.')}
            </div>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <Filter className="h-4 w-4 text-gray-500" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-gray-900">{text('Filtrar actividad', 'Filter activity')}</h2>
        </div>
        <form onSubmit={applyFilters} className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          <label className="xl:col-span-2">
            <span className="mb-1.5 block text-xs font-medium text-gray-600">{text('Usuario o correo', 'User or email')}</span>
            <span className="relative block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden="true" />
              <input
                type="search"
                value={userFilter}
                onChange={(event) => setUserFilter(event.target.value)}
                placeholder={text('Buscar por nombre o correo', 'Search by name or email')}
                className="w-full rounded-lg border border-gray-200 py-2 pl-9 pr-3 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-red-400 focus:ring-2 focus:ring-red-100"
              />
            </span>
          </label>
          <label>
            <span className="mb-1.5 block text-xs font-medium text-gray-600">{text('Tipo de acción', 'Action type')}</span>
            <select
              value={actionFilter}
              onChange={(event) => setActionFilter(event.target.value)}
              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-red-400 focus:ring-2 focus:ring-red-100"
            >
              <option value="">{text('Todas las acciones', 'All actions')}</option>
              {actionMetrics.map(({ action }) => (
                <option key={action} value={action}>{action.replace(/_/g, ' ')}</option>
              ))}
            </select>
          </label>
          <label>
            <span className="mb-1.5 block text-xs font-medium text-gray-600">{text('Desde', 'From')}</span>
            <span className="relative block">
              <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden="true" />
              <input
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                className="w-full rounded-lg border border-gray-200 py-2 pl-9 pr-2 text-sm text-gray-900 outline-none focus:border-red-400 focus:ring-2 focus:ring-red-100"
              />
            </span>
          </label>
          <label>
            <span className="mb-1.5 block text-xs font-medium text-gray-600">{text('Hasta', 'To')}</span>
            <span className="relative block">
              <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden="true" />
              <input
                type="date"
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
                min={startDate || undefined}
                className="w-full rounded-lg border border-gray-200 py-2 pl-9 pr-2 text-sm text-gray-900 outline-none focus:border-red-400 focus:ring-2 focus:ring-red-100"
              />
            </span>
          </label>
          <div className="flex flex-wrap items-end gap-2 md:col-span-2 xl:col-span-5">
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#e30513] px-4 py-2 text-sm font-medium text-white hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              {text('Aplicar filtros', 'Apply filters')}
            </button>
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              {text('Limpiar', 'Clear')}
            </button>
          </div>
        </form>
      </section>

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-1 border-b border-gray-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-gray-900">{text('Registro de actividad', 'Activity log')}</h2>
            <p className="mt-1 text-xs text-gray-500">
              {result ? `${result.pagination.total.toLocaleString(locale)} ${text('registros encontrados', 'records found')}` : text('Cargando registros…', 'Loading records…')}
            </p>
          </div>
          {loading && <span className="text-xs font-medium text-gray-500">{text('Actualizando…', 'Refreshing…')}</span>}
        </div>

        {error ? (
          <div className="px-6 py-12 text-center">
            <AlertCircle className="mx-auto h-9 w-9 text-rose-500" aria-hidden="true" />
            <h3 className="mt-3 font-semibold text-gray-900">{text('No se pudo cargar la actividad', 'Could not load activity')}</h3>
            <p className="mt-1 text-sm text-gray-600">{error}</p>
            <button
              type="button"
              onClick={retryLogs}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#e30513] px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              {text('Reintentar', 'Retry')}
            </button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-sm">
                <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                  <tr>
                    <th scope="col" className="px-5 py-3 font-semibold">{text('Fecha / hora', 'Date / time')}</th>
                    <th scope="col" className="px-5 py-3 font-semibold">{text('Usuario', 'User')}</th>
                    <th scope="col" className="px-5 py-3 font-semibold">{text('Acción', 'Action')}</th>
                    <th scope="col" className="px-5 py-3 font-semibold">{text('Objetivo', 'Target')}</th>
                    <th scope="col" className="px-5 py-3 font-semibold">{text('Detalles / IP', 'Details / IP')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {loading && !result ? (
                    Array.from({ length: 5 }, (_, index) => (
                      <tr key={index} className="animate-pulse">
                        {Array.from({ length: 5 }, (_, cell) => (
                          <td key={cell} className="px-5 py-5">
                            <div className="h-4 rounded bg-gray-100" />
                          </td>
                        ))}
                      </tr>
                    ))
                  ) : result?.logs.length ? (
                    result.logs.map((log) => (
                      <tr key={log.id} className="align-top transition-colors hover:bg-gray-50/70">
                        <td className="whitespace-nowrap px-5 py-4 text-gray-600">{formatDateTime(log.created_at, locale)}</td>
                        <td className="px-5 py-4">
                          <div className="flex items-start gap-2">
                            <span className="mt-0.5 rounded-full bg-gray-100 p-1.5 text-gray-500">
                              <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
                            </span>
                            <span>
                              <span className="block font-medium text-gray-900">{log.user_name || text('Usuario eliminado', 'Deleted user')}</span>
                              <span className="mt-0.5 block text-xs text-gray-500">{log.user_email || log.user_id || text('Sin usuario asociado', 'No associated user')}</span>
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <span className="inline-flex rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
                            {log.action.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <span className="block font-medium text-gray-800">{log.target_model}</span>
                          <span className="mt-0.5 block text-xs text-gray-500">{log.target_id || text('Sin identificador', 'No identifier')}</span>
                        </td>
                        <td className="max-w-sm px-5 py-4">
                          <pre className="max-h-24 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-gray-50 p-2 text-xs text-gray-600">
                            {formatDetails(log.details)}
                          </pre>
                          {log.ip_address && (
                            <span className="mt-2 inline-flex rounded bg-gray-100 px-2 py-1 font-mono text-[11px] text-gray-500">
                              IP {log.ip_address}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="px-5 py-12 text-center">
                        <ClipboardList className="mx-auto h-8 w-8 text-gray-300" aria-hidden="true" />
                        <p className="mt-3 font-medium text-gray-700">{text('No hay registros para mostrar', 'No records to display')}</p>
                        <p className="mt-1 text-sm text-gray-500">{text('Prueba modificando o limpiando los filtros.', 'Try changing or clearing the filters.')}</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="flex flex-col gap-3 border-t border-gray-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-gray-500">
                {text('Página', 'Page')} {currentPage} {text('de', 'of')} {Math.max(totalPages, 1)}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  disabled={loading || currentPage <= 1}
                  className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  {text('Anterior', 'Previous')}
                </button>
                <button
                  type="button"
                  onClick={() => setPage((current) => current + 1)}
                  disabled={loading || currentPage >= totalPages}
                  className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {text('Siguiente', 'Next')}
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
