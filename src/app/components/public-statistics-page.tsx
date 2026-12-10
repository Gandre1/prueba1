import { Link } from 'react-router';
import { PublicSiteHeader } from './public-site-header';
import { PublicVisitStatistics } from './public-visit-statistics';
import { usePublicSiteSettings } from './use-public-site-settings';
import { i18n, useLanguage } from '../lib/i18n';

export function PublicStatisticsPage() {
  useLanguage();
  const { settings, error: settingsError } = usePublicSiteSettings();

  return (
    <main className="min-h-screen bg-gray-50">
      <PublicSiteHeader settings={settings} settingsError={settingsError} />
      <div className="mx-auto max-w-6xl px-4 py-6">
        <nav className="text-sm text-[#e30513]" aria-label={i18n.t('public.archive.breadcrumb')}>
          <Link to="/" className="hover:underline">{i18n.t('public.nav.home')}</Link>
          <span className="mx-2 text-slate-400">/</span>
          <span>{i18n.t('public.statistics')}</span>
        </nav>
        <PublicVisitStatistics />
      </div>
    </main>
  );
}
