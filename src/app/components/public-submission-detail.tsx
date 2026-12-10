import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { Download, ExternalLink, Eye } from 'lucide-react';
import { toast } from 'sonner';
import {
  downloadPublicArticleCitation,
  downloadScieloXml,
  getPublicArticleCitation,
  getPublicArticleMetrics,
  getPublicSubmissionDetail,
  getScieloXmlUrl,
  type PublicArticleCitation,
  type PublicArticleMetrics,
  type PublicSubmissionDetail,
} from '../../services/publicService';
import { resolveApiUrl } from '../lib/api';
import { PublicSiteHeader } from './public-site-header';
import { usePublicSiteSettings } from './use-public-site-settings';
import { i18n, useLanguage } from '../lib/i18n';

export function PublicSubmissionDetailPage() {
  useLanguage();
  const { id } = useParams();
  const { settings, error: settingsError } = usePublicSiteSettings();
  const [detail, setDetail] = useState<PublicSubmissionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [citationFormat, setCitationFormat] = useState<'apa' | 'ieee'>('apa');
  const [citation, setCitation] = useState<PublicArticleCitation | null>(null);
  const [citationLoading, setCitationLoading] = useState(false);
  const [metrics, setMetrics] = useState<PublicArticleMetrics | null>(null);
  const [citationDownload, setCitationDownload] = useState<'bibtex' | 'ris' | null>(null);

  useEffect(() => {
    if (!id) {
      setError(i18n.t('public.article.invalidId'));
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setError(null);
    getPublicSubmissionDetail(id)
      .then((result) => {
        if (active) setDetail(result);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : i18n.t('public.article.loadError'));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const article = detail?.article;
  const issue = detail?.issue;

  useEffect(() => {
    if (!article?.id) {
      setCitation(null);
      return;
    }

    let active = true;
    setCitation(null);
    setCitationLoading(true);
    getPublicArticleCitation(article.id, citationFormat)
      .then((result) => {
        if (active) setCitation(result);
      })
      .catch((cause: unknown) => {
        if (active) {
          toast.error(cause instanceof Error ? cause.message : i18n.t('public.article.citationError'));
        }
      })
      .finally(() => {
        if (active) setCitationLoading(false);
      });

    return () => {
      active = false;
    };
  }, [article?.id, citationFormat]);

  useEffect(() => {
    if (!article?.id) {
      setMetrics(null);
      return;
    }

    let active = true;
    setMetrics(null);
    getPublicArticleMetrics(article.id)
      .then((result) => {
        if (active) setMetrics(result);
      })
      .catch((cause: unknown) => {
        if (active) {
          toast.error(cause instanceof Error ? cause.message : i18n.t('public.article.metricsError'));
        }
      });

    return () => {
      active = false;
    };
  }, [article?.id]);

  const copyCitation = async () => {
    if (!citation || citationLoading) return;
    try {
      await navigator.clipboard.writeText(citation.citation);
      toast.success(i18n.tWith('public.article.citationCopied', { style: citation.style === 'apa' ? 'APA 7' : 'IEEE' }));
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : i18n.t('public.article.citationCopyError'));
    }
  };

  const downloadCitation = async (format: 'bibtex' | 'ris') => {
    if (!article || citationDownload) return;
    setCitationDownload(format);
    try {
      await downloadPublicArticleCitation(article.id, format);
      toast.success(i18n.tWith('public.article.referenceDownloaded', { format: format === 'bibtex' ? 'BibTeX' : 'RIS' }));
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : i18n.t('public.article.referenceDownloadError'));
    } finally {
      setCitationDownload(null);
    }
  };

  return (
    <main className="min-h-screen bg-gray-50">
      <PublicSiteHeader settings={settings} settingsError={settingsError} />
      <div className="mx-auto max-w-4xl px-4 py-10">

        {loading && (
          <p className="mt-10 rounded-lg border border-slate-200 bg-white p-6 text-slate-500" role="status">
            {i18n.t('public.article.loading')}
          </p>
        )}

        {error && (
          <div className="mt-8 rounded-lg border border-red-200 bg-red-50 p-6" role="alert">
            <p className="font-semibold text-red-700">{error}</p>
            <Link to="/" className="mt-3 inline-block text-sm font-semibold text-[#e30513]">
              {i18n.t('public.article.back')}
            </Link>
          </div>
        )}

        {!loading && !error && article && (
          <article className="mt-6 rounded-xl border border-gray-200 bg-white p-6 shadow-sm md:p-10">
            {issue && (
              <Link to={`/public/issues/${issue.id}`} className="text-sm font-semibold text-[#e30513]">
                {i18n.tWith('public.search.volumeIssue', { volume: String(issue.volume), issue: String(issue.number), year: String(issue.year) })}
              </Link>
            )}
            {article.seccion && (
              <p className="mt-5 text-xs font-bold uppercase tracking-wide text-slate-500">
                {article.seccion}
              </p>
            )}
            <h1 className="mt-2 text-3xl font-bold leading-tight text-slate-950 md:text-4xl">
              {article.titulo}
            </h1>

            <section className="mt-5 flex flex-wrap gap-3" aria-label={i18n.t('public.article.metrics')}>
              <div className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 text-sm text-slate-700">
                <Eye className="h-4 w-4 text-slate-500" aria-hidden="true" />
                <span>{metrics ? metrics.views.toLocaleString() : '—'} {i18n.t('public.article.views')}</span>
              </div>
              <div className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 text-sm text-slate-700">
                <Download className="h-4 w-4 text-slate-500" aria-hidden="true" />
                <span>{metrics ? metrics.downloads.toLocaleString() : '—'} {i18n.t('public.article.galleyDownloads')}</span>
              </div>
            </section>

            {article.authors.length > 0 && (
              <section className="mt-5" aria-label={i18n.t('public.article.authors')}>
                <h2 className="text-sm font-bold text-slate-900">{i18n.t('public.article.authors')}</h2>
                <div className="mt-1 space-y-1 text-slate-700">
                  {article.authors.map((author, index) => (
                    <p key={`${author.nombre}-${author.apellidos}-${index}`}>
                      {[author.nombre, author.apellidos].filter(Boolean).join(' ').trim()}
                      {author.afiliacion ? ` — ${author.afiliacion}` : ''}
                    </p>
                  ))}
                </div>
              </section>
            )}

            <section className="mt-8" aria-labelledby="abstract-heading">
              <h2 id="abstract-heading" className="text-lg font-bold text-slate-900">{i18n.t('public.article.abstract')}</h2>
              <p className="mt-3 whitespace-pre-line leading-7 text-slate-700">
                {article.resumen || i18n.t('public.article.abstractUnavailable')}
              </p>
            </section>

            {article.palabras_clave && (
              <section className="mt-6" aria-label={i18n.t('public.article.keywords')}>
                <h2 className="text-sm font-bold text-slate-900">{i18n.t('public.article.keywords')}</h2>
                <p className="mt-1 text-slate-700">{article.palabras_clave}</p>
              </section>
            )}

            {article.doi && (
              <section className="mt-6" aria-label="DOI">
                <h2 className="text-sm font-bold text-slate-900">DOI</h2>
                <p className="mt-1 break-all text-slate-700">{article.doi}</p>
              </section>
            )}

            <section className="mt-8 rounded-lg border border-slate-200 bg-slate-50 p-5" aria-labelledby="export-heading">
              <h2 id="export-heading" className="text-sm font-bold text-slate-900">
                {i18n.t('public.article.cite')}
              </h2>
              <div className="mt-4 border-b border-slate-200" role="tablist" aria-label={i18n.t('public.article.citationFormat')}>
                <button
                  type="button"
                  role="tab"
                  aria-selected={citationFormat === 'apa'}
                  onClick={() => setCitationFormat('apa')}
                  className={`mr-2 border-b-2 px-3 py-2 text-sm font-semibold ${
                    citationFormat === 'apa'
                      ? 'border-[#e30513] text-[#e30513]'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  APA 7
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={citationFormat === 'ieee'}
                  onClick={() => setCitationFormat('ieee')}
                  className={`border-b-2 px-3 py-2 text-sm font-semibold ${
                    citationFormat === 'ieee'
                      ? 'border-[#e30513] text-[#e30513]'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  IEEE
                </button>
              </div>
              <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-start">
                <p aria-live="polite" className="min-w-0 flex-1 rounded-md border border-slate-200 bg-white p-3 text-sm leading-6 text-slate-700">
                  {citationLoading
                    ? i18n.t('public.article.citationLoading')
                    : citation?.citation || i18n.t('public.article.citationUnavailable')}
                </p>
                <button
                  type="button"
                  onClick={() => void copyCitation()}
                  disabled={!citation || citationLoading}
                  className="shrink-0 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
                >
                  {i18n.t('public.article.copyCitation')}
                </button>
              </div>
              <div className="mt-3 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => void downloadCitation('bibtex')}
                  disabled={citationDownload !== null}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Download className="h-4 w-4" />
                  {citationDownload === 'bibtex' ? i18n.t('public.article.downloadingBibtex') : i18n.t('public.article.downloadBibtex')}
                </button>
                <button
                  type="button"
                  onClick={() => void downloadCitation('ris')}
                  disabled={citationDownload !== null}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Download className="h-4 w-4" />
                  {citationDownload === 'ris' ? i18n.t('public.article.downloadingRis') : i18n.t('public.article.downloadRis')}
                </button>
                <button
                  type="button"
                  onClick={() => window.open(getScieloXmlUrl(article.id), '_blank', 'noopener,noreferrer')}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#e30513] px-4 py-2 text-sm font-semibold text-[#e30513] transition hover:bg-red-50"
                >
                  <ExternalLink className="h-4 w-4" />
                  {i18n.t('public.article.viewXml')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void downloadScieloXml(article.id).catch((cause: unknown) => {
                      setError(cause instanceof Error ? cause.message : i18n.t('public.article.downloadXmlError'));
                    });
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#e30513] px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700"
                >
                  <Download className="h-4 w-4" />
                  {i18n.t('public.article.downloadXml')}
                </button>
              </div>
            </section>

            {(article.pdf_galley_url || article.html_galley_url) && (
              <section className="mt-8 flex flex-wrap gap-3" aria-label={i18n.t('public.article.galleys')}>
                {article.pdf_galley_url && (
                  <a
                    href={resolveApiUrl(article.pdf_galley_url) || undefined}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg bg-[#e30513] px-5 py-3 font-semibold text-white transition hover:bg-red-700"
                  >
                    {i18n.t('public.article.viewDownloadPdf')}
                  </a>
                )}
                {article.html_galley_url && (
                  <a
                    href={resolveApiUrl(article.html_galley_url) || undefined}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg border border-[#e30513] px-5 py-3 font-semibold text-[#e30513] transition hover:bg-red-50"
                  >
                    {i18n.t('public.article.viewHtml')}
                  </a>
                )}
              </section>
            )}
          </article>
        )}
      </div>
    </main>
  );
}
