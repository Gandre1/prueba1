import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ExternalLink, Loader2, RefreshCw, Save } from 'lucide-react';
import { toast } from 'sonner';
import { useLanguage } from '../lib/i18n';
import { getSiteSettings, updateSiteSettings } from '../../services/siteSettingsService';
import type { SiteSettings, SiteSettingsPayload } from '../../services/siteSettingsService';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';

type EditableField = Exclude<keyof SiteSettings, 'updated_at'>;

export function SiteManagement() {
  const language = useLanguage();
  const text = (es: string, en: string) => language === 'es' ? es : en;
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setSettings(await getSiteSettings());
    } catch (cause) {
      const message = cause instanceof Error
        ? cause.message
        : text('No fue posible cargar la configuración del sitio.', 'Could not load the site settings.');
      setLoadError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const updateField = (field: EditableField, value: string) => {
    setSettings((current) => current ? { ...current, [field]: value } : current);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!settings || saving) return;
    setSaving(true);
    try {
      const payload: SiteSettingsPayload = {
        journal_name: settings.journal_name,
        tagline: settings.tagline,
        issn: settings.issn,
        description: settings.description,
        scope: settings.scope,
        editorial_committee: settings.editorial_committee,
        author_guidelines: settings.author_guidelines,
        contact_email: settings.contact_email,
        featured_notice: settings.featured_notice,
      };
      setSettings(await updateSiteSettings(payload));
      toast.success(text('La configuración del portal se guardó correctamente.', 'Portal settings saved successfully.'));
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : text('No fue posible guardar la configuración del portal.', 'Could not save the portal settings.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-[#e30513]">{text('Portal público', 'Public portal')}</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">{text('Identidad e información de la revista', 'Journal identity and information')}</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            {text('Edita los datos institucionales que se muestran en la cabecera, la portada y la página «Acerca de».', 'Edit the institutional details shown in the header, home page, and “About” page.')}
          </p>
        </div>
        <Link
          to="/"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-lg bg-[#e30513] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-700"
        >
          <ExternalLink className="h-4 w-4" />
          {text('Ver portal público', 'View public portal')}
        </Link>
      </header>

      {loading && (
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600" role="status">
          <Loader2 className="h-4 w-4 animate-spin" />
          {text('Cargando configuración...', 'Loading settings...')}
        </div>
      )}

      {loadError && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-red-200 bg-red-50 p-5" role="alert">
          <div>
            <h2 className="font-semibold text-red-800">{text('No se pudo cargar la configuración', 'Could not load settings')}</h2>
            <p className="mt-1 text-sm text-red-700">{loadError}</p>
          </div>
          <Button type="button" variant="outline" onClick={() => void loadSettings()} disabled={loading}>
            <RefreshCw className="h-4 w-4" />
            {text('Reintentar', 'Retry')}
          </Button>
        </section>
      )}

      {!loading && !loadError && settings && (
        <form onSubmit={handleSubmit} className="space-y-5">
          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">{text('Identidad pública', 'Public identity')}</h2>
              <p className="mt-1 text-sm text-slate-500">{text('Se muestra en la cabecera y la información principal del portal.', 'Shown in the header and main portal information.')}</p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="block text-sm font-medium text-slate-700">
                {text('Nombre de la revista', 'Journal name')}
                <Input
                  className="mt-1"
                  required
                  maxLength={255}
                  value={settings.journal_name}
                  onChange={(event) => updateField('journal_name', event.target.value)}
                />
              </label>
              <label className="block text-sm font-medium text-slate-700">
                {text('Subtítulo o eslogan', 'Subtitle or tagline')}
                <Input
                  className="mt-1"
                  maxLength={255}
                  value={settings.tagline}
                  onChange={(event) => updateField('tagline', event.target.value)}
                />
              </label>
              <label className="block text-sm font-medium text-slate-700">
                ISSN
                <Input
                  className="mt-1"
                  maxLength={30}
                  placeholder="0000-0000"
                  value={settings.issn}
                  onChange={(event) => updateField('issn', event.target.value)}
                />
              </label>
              <label className="block text-sm font-medium text-slate-700">
                {text('Correo de contacto', 'Contact email')}
                <Input
                  className="mt-1"
                  type="email"
                  maxLength={255}
                  value={settings.contact_email}
                  onChange={(event) => updateField('contact_email', event.target.value)}
                />
              </label>
            </div>
            <label className="block text-sm font-medium text-slate-700">
              {text('Aviso destacado de portada', 'Featured home page notice')}
              <Textarea
                className="mt-1 min-h-24"
                maxLength={2000}
                value={settings.featured_notice}
                onChange={(event) => updateField('featured_notice', event.target.value)}
              />
              <span className="mt-1 block text-xs font-normal text-slate-500">{text('Déjalo vacío si no deseas mostrar un aviso.', 'Leave blank if you do not want to display a notice.')}</span>
            </label>
          </section>

          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">{text('Información de la revista', 'Journal information')}</h2>
              <p className="mt-1 text-sm text-slate-500">{text('Estos apartados se publican en «Acerca de la revista».', 'These sections appear on the “About the journal” page.')}</p>
            </div>
            <label className="block text-sm font-medium text-slate-700">
              {text('Descripción / Sobre la revista', 'Description / About the journal')}
              <Textarea
                className="mt-1 min-h-28"
                maxLength={20000}
                value={settings.description}
                onChange={(event) => updateField('description', event.target.value)}
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              {text('Enfoque y alcance', 'Focus and scope')}
              <Textarea
                className="mt-1 min-h-28"
                maxLength={20000}
                value={settings.scope}
                onChange={(event) => updateField('scope', event.target.value)}
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              {text('Comité / equipo editorial', 'Editorial committee / team')}
              <Textarea
                className="mt-1 min-h-28"
                maxLength={20000}
                value={settings.editorial_committee}
                onChange={(event) => updateField('editorial_committee', event.target.value)}
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              {text('Directrices para autores', 'Author guidelines')}
              <Textarea
                className="mt-1 min-h-28"
                maxLength={20000}
                value={settings.author_guidelines}
                onChange={(event) => updateField('author_guidelines', event.target.value)}
              />
            </label>
          </section>

          <div className="flex justify-end">
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {saving ? text('Guardando...', 'Saving...') : text('Guardar cambios', 'Save changes')}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
