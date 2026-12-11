import { Link, useSearchParams } from 'react-router';
import { FileText } from 'lucide-react';
import { PublicSiteHeader } from './public-site-header';
import { usePublicSiteSettings } from './use-public-site-settings';
import { i18n, useLanguage } from '../lib/i18n';

export function PublicEditorialPoliciesPage() {
  useLanguage();
  const { settings, error } = usePublicSiteSettings();
  const [searchParams] = useSearchParams();
  const selectedOrder = searchParams.get('politica');
  const policies = (settings?.editorial_policies ?? [])
    .filter((policy) => policy.is_active && (policy.title || policy.content))
    .slice()
    .sort((a, b) => a.display_order - b.display_order);
  const selectedPolicy = selectedOrder === null
    ? policies[0] ?? null
    : policies.find((policy) => String(policy.display_order) === selectedOrder) ?? null;

  return (
    <main className="min-h-screen bg-slate-50">
      <PublicSiteHeader settings={settings} settingsError={error} />
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:py-14">
        <nav className="text-sm text-[#c9000c]" aria-label={i18n.t('public.archive.breadcrumb')}>
          <Link to="/" className="hover:underline">{i18n.t('public.nav.home')}</Link>
          <span className="mx-2 text-slate-400">/</span>
          <span>{selectedPolicy?.title || i18n.t('public.nav.editorialPolicies')}</span>
        </nav>
        <header className="rounded-2xl bg-white p-6 shadow-sm sm:p-8">
          <p className="text-sm font-semibold uppercase tracking-wide text-[#e30513]">{i18n.t('public.contact.institutionalInfo')}</p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">{selectedPolicy?.title || i18n.t('public.nav.editorialPolicies')}</h1>
          {settings && <p className="mt-2 text-slate-600">{settings.journal_name}</p>}
        </header>

        {error && !settings ? (
          <p className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700" role="alert">
            {i18n.t('public.journal.loadError')}
          </p>
        ) : settings ? (
          selectedPolicy ? (
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-start gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-[#e30513]">
                  <FileText className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  {selectedPolicy.content ? (
                    <p className="whitespace-pre-line text-sm leading-7 text-slate-600">{selectedPolicy.content}</p>
                  ) : (
                    <p className="text-sm italic text-slate-400">{i18n.t('public.policies.emptySection')}</p>
                  )}
                </div>
              </div>
            </section>
          ) : selectedOrder !== null ? (
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900" role="alert">
              {i18n.t('public.policies.notFound')}
            </p>
          ) : (
            <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{i18n.t('public.policies.empty')}</p>
          )
        ) : (
          <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600" role="status">
            {i18n.t('public.journal.loading')}
          </p>
        )}
      </div>
    </main>
  );
}
