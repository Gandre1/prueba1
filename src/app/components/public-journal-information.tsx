import { Mail } from 'lucide-react';
import type { SiteSettings } from '../../services/siteSettingsService';

function InformationBlock({ title, content }: { title: string; content: string }) {
  if (!content.trim()) return null;
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-700">{content}</p>
    </section>
  );
}

export function PublicJournalInformation({ settings }: { settings: SiteSettings | null }) {
  if (!settings) {
    return <p className="rounded-lg border border-slate-200 bg-white p-5 text-sm text-slate-600">La información de la revista no está disponible en este momento.</p>;
  }

  const hasInformation = Boolean(
    settings.issn ||
    settings.tagline.trim() ||
    settings.description.trim() ||
    settings.scope.trim() ||
    settings.editorial_committee.trim() ||
    settings.author_guidelines.trim() ||
    settings.contact_email
  );

  return (
    <div className="space-y-4">
      {!hasInformation && (
        <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
          La información institucional de la revista aún no ha sido publicada.
        </p>
      )}
      {settings.issn && (
        <p className="text-sm font-medium text-slate-600">ISSN: {settings.issn}</p>
      )}
      <InformationBlock title="Sobre la revista" content={settings.description} />
      <InformationBlock title="Enfoque y alcance" content={settings.scope} />
      <InformationBlock title="Comité editorial" content={settings.editorial_committee} />
      <InformationBlock title="Directrices para autores" content={settings.author_guidelines} />
      {settings.contact_email && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Contacto</h2>
          <a href={`mailto:${settings.contact_email}`} className="mt-2 inline-flex items-center gap-2 text-sm font-medium text-[#c9000c] hover:underline">
            <Mail className="h-4 w-4" />
            {settings.contact_email}
          </a>
        </section>
      )}
    </div>
  );
}
