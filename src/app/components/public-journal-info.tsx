import { Link } from 'react-router';
import { PublicJournalInformation } from './public-journal-information';
import { PublicSiteHeader } from './public-site-header';
import { usePublicSiteSettings } from './use-public-site-settings';

export function PublicJournalInfo() {
  const { settings, error } = usePublicSiteSettings();

  return (
    <main className="min-h-screen bg-slate-50">
      <PublicSiteHeader settings={settings} settingsError={error} />
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-10">
        <nav className="text-sm text-[#c9000c]" aria-label="Migas de pan">
          <Link to="/" className="hover:underline">Inicio</Link>
          <span className="mx-2 text-slate-400">/</span>
          <span>Acerca de la revista</span>
        </nav>
        <header className="rounded-2xl bg-white p-6 shadow-sm sm:p-8">
          <p className="text-sm font-semibold uppercase tracking-wide text-[#e30513]">Información institucional</p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">
            {settings ? `Acerca de ${settings.journal_name}` : 'Acerca de la revista'}
          </h1>
          {settings?.tagline && <p className="mt-2 text-slate-600">{settings.tagline}</p>}
        </header>
        {error && !settings ? (
          <p className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700" role="alert">
            No fue posible cargar la información institucional.
          </p>
        ) : settings ? (
          <PublicJournalInformation settings={settings} />
        ) : (
          <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600" role="status">
            Cargando información de la revista...
          </p>
        )}
      </div>
    </main>
  );
}
