import { Link } from 'react-router';
import { PublicSiteHeader } from './public-site-header';
import { PublicVisitStatistics } from './public-visit-statistics';
import { usePublicSiteSettings } from './use-public-site-settings';

export function PublicStatisticsPage() {
  const { settings, error: settingsError } = usePublicSiteSettings();

  return (
    <main className="min-h-screen bg-gray-50">
      <PublicSiteHeader settings={settings} settingsError={settingsError} />
      <div className="mx-auto max-w-6xl px-4 py-6">
        <nav className="text-sm text-[#e30513]" aria-label="Migas de pan">
          <Link to="/" className="hover:underline">Inicio</Link>
          <span className="mx-2 text-slate-400">/</span>
          <span>Estadísticas</span>
        </nav>
        <PublicVisitStatistics />
      </div>
    </main>
  );
}
