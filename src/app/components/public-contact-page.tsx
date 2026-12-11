import { Link } from 'react-router';
import { Building2, Mail, MapPin, Phone, UserRound } from 'lucide-react';
import { PublicSiteHeader } from './public-site-header';
import { usePublicSiteSettings } from './use-public-site-settings';
import { i18n, useLanguage } from '../lib/i18n';

function ContactDetail({ icon: Icon, label, value, href }: {
  icon: typeof Mail;
  label: string;
  value: string;
  href?: string;
}) {
  if (!value) return null;
  return (
    <div className="flex items-start gap-3">
      <Icon className="mt-0.5 h-5 w-5 shrink-0 text-[#e30513]" aria-hidden="true" />
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
        {href ? (
          <a className="mt-1 inline-block break-words text-sm font-medium text-slate-800 hover:text-[#e30513] hover:underline" href={href}>
            {value}
          </a>
        ) : (
          <p className="mt-1 whitespace-pre-line break-words text-sm font-medium text-slate-800">{value}</p>
        )}
      </div>
    </div>
  );
}

export function PublicContactPage() {
  useLanguage();
  const { settings, error } = usePublicSiteSettings();

  return (
    <main className="min-h-screen bg-slate-50">
      <PublicSiteHeader settings={settings} settingsError={error} />
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:py-14">
        <nav className="text-sm text-[#c9000c]" aria-label={i18n.t('public.archive.breadcrumb')}>
          <Link to="/" className="hover:underline">{i18n.t('public.nav.home')}</Link>
          <span className="mx-2 text-slate-400">/</span>
          <span>{i18n.t('public.nav.contact')}</span>
        </nav>
        <header className="rounded-2xl bg-white p-6 shadow-sm sm:p-8">
          <p className="text-sm font-semibold uppercase tracking-wide text-[#e30513]">{i18n.t('public.contact.institutionalInfo')}</p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">{i18n.t('public.nav.contact')}</h1>
          {settings && (
            <div className="mt-5 border-t border-slate-100 pt-4">
              <h2 className="text-lg font-semibold text-slate-900">{settings.journal_name}</h2>
              {settings.tagline && <p className="mt-1 text-sm text-slate-600">{settings.tagline}</p>}
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <ContactDetail icon={Building2} label={i18n.t('public.contact.affiliation')} value={settings.primary_contact_affiliation} />
                <ContactDetail icon={MapPin} label={i18n.t('public.contact.address')} value={settings.primary_contact_address} />
              </div>
            </div>
          )}
        </header>

        {error && !settings ? (
          <p className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700" role="alert">
            {i18n.t('public.journal.loadError')}
          </p>
        ) : settings ? (
          <div className="grid gap-5 md:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-50 text-[#e30513]">
                  <UserRound className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#e30513]">{i18n.t('public.contact.primaryLabel')}</p>
                  <h2 className="text-xl font-bold text-slate-900">{settings.primary_contact_name || i18n.t('public.contact.primaryTitle')}</h2>
                </div>
              </div>
              <div className="mt-6 space-y-5">
                <ContactDetail icon={Mail} label={i18n.t('public.contact.email')} value={settings.primary_contact_email} href={settings.primary_contact_email ? `mailto:${settings.primary_contact_email}` : undefined} />
                <ContactDetail icon={Phone} label={i18n.t('public.contact.phone')} value={settings.primary_contact_phone} href={settings.primary_contact_phone ? `tel:${settings.primary_contact_phone}` : undefined} />
                <ContactDetail icon={Building2} label={i18n.t('public.contact.affiliation')} value={settings.primary_contact_affiliation} />
                <ContactDetail icon={MapPin} label={i18n.t('public.contact.address')} value={settings.primary_contact_address} />
                {!settings.primary_contact_name && !settings.primary_contact_email && !settings.primary_contact_phone && !settings.primary_contact_affiliation && !settings.primary_contact_address && (
                  <p className="text-sm text-slate-500">{i18n.t('public.contact.notAvailable')}</p>
                )}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-50 text-[#e30513]">
                  <Phone className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#e30513]">{i18n.t('public.contact.technicalLabel')}</p>
                  <h2 className="text-xl font-bold text-slate-900">{settings.technical_contact_name || i18n.t('public.contact.technicalTitle')}</h2>
                </div>
              </div>
              <div className="mt-6 space-y-5">
                <ContactDetail icon={Mail} label={i18n.t('public.contact.email')} value={settings.technical_contact_email} href={settings.technical_contact_email ? `mailto:${settings.technical_contact_email}` : undefined} />
                <ContactDetail icon={Phone} label={i18n.t('public.contact.phone')} value={settings.technical_contact_phone} href={settings.technical_contact_phone ? `tel:${settings.technical_contact_phone}` : undefined} />
                {!settings.technical_contact_name && !settings.technical_contact_email && !settings.technical_contact_phone && (
                  <p className="text-sm text-slate-500">{i18n.t('public.contact.notAvailable')}</p>
                )}
              </div>
            </section>
          </div>
        ) : (
          <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600" role="status">
            {i18n.t('public.journal.loading')}
          </p>
        )}
      </div>
    </main>
  );
}
