import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ExternalLink, Loader2, RefreshCw, Save } from 'lucide-react';
import { toast } from 'sonner';
import { getSiteSettings, updateSiteSettings } from '../../services/siteSettingsService';
import type { SiteSettings, SiteSettingsPayload } from '../../services/siteSettingsService';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';

type EditableField = Exclude<keyof SiteSettings, 'updated_at'>;

export function SiteManagement() {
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
        : 'No fue posible cargar la configuración del sitio.';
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
      toast.success('La configuración del portal se guardó correctamente.');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'No fue posible guardar la configuración del portal.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-[#e30513]">Portal público</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Identidad e información de la revista</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Edita los datos institucionales que se muestran en la cabecera, la portada y la página «Acerca de».
          </p>
        </div>
        <Link
          to="/"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-lg bg-[#e30513] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-700"
        >
          <ExternalLink className="h-4 w-4" />
          Ver portal público
        </Link>
      </header>

      {loading && (
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600" role="status">
          <Loader2 className="h-4 w-4 animate-spin" />
          Cargando configuración...
        </div>
      )}

      {loadError && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-red-200 bg-red-50 p-5" role="alert">
          <div>
            <h2 className="font-semibold text-red-800">No se pudo cargar la configuración</h2>
            <p className="mt-1 text-sm text-red-700">{loadError}</p>
          </div>
          <Button type="button" variant="outline" onClick={() => void loadSettings()} disabled={loading}>
            <RefreshCw className="h-4 w-4" />
            Reintentar
          </Button>
        </section>
      )}

      {!loading && !loadError && settings && (
        <form onSubmit={handleSubmit} className="space-y-5">
          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Identidad pública</h2>
              <p className="mt-1 text-sm text-slate-500">Se muestra en la cabecera y la información principal del portal.</p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="block text-sm font-medium text-slate-700">
                Nombre de la revista
                <Input
                  className="mt-1"
                  required
                  maxLength={255}
                  value={settings.journal_name}
                  onChange={(event) => updateField('journal_name', event.target.value)}
                />
              </label>
              <label className="block text-sm font-medium text-slate-700">
                Subtítulo o eslogan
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
                Correo de contacto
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
              Aviso destacado de portada
              <Textarea
                className="mt-1 min-h-24"
                maxLength={2000}
                value={settings.featured_notice}
                onChange={(event) => updateField('featured_notice', event.target.value)}
              />
              <span className="mt-1 block text-xs font-normal text-slate-500">Déjalo vacío si no deseas mostrar un aviso.</span>
            </label>
          </section>

          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Información de la revista</h2>
              <p className="mt-1 text-sm text-slate-500">Estos apartados se publican en «Acerca de la revista».</p>
            </div>
            <label className="block text-sm font-medium text-slate-700">
              Descripción / Sobre la revista
              <Textarea
                className="mt-1 min-h-28"
                maxLength={20000}
                value={settings.description}
                onChange={(event) => updateField('description', event.target.value)}
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Enfoque y alcance
              <Textarea
                className="mt-1 min-h-28"
                maxLength={20000}
                value={settings.scope}
                onChange={(event) => updateField('scope', event.target.value)}
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Comité / equipo editorial
              <Textarea
                className="mt-1 min-h-28"
                maxLength={20000}
                value={settings.editorial_committee}
                onChange={(event) => updateField('editorial_committee', event.target.value)}
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Directrices para autores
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
              {saving ? 'Guardando...' : 'Guardar cambios'}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
