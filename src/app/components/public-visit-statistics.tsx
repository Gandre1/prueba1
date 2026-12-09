import { useEffect, useState } from 'react';
import { Clock3, Eye, Languages, MapPin, Monitor, Smartphone, Tablet } from 'lucide-react';
import { getPublicVisitSummary } from '../../services/publicService';
import type { PageVisitsSummary } from '../../services/publicService';
import { i18n } from '../lib/i18n';

const COUNTRY_POINTS: Record<string, [number, number]> = {
  CA: [151, 70], CANADA: [151, 70],
  US: [157, 111], 'UNITED STATES': [157, 111], 'ESTADOS UNIDOS': [157, 111],
  MX: [177, 139], MEXICO: [177, 139], 'MÉXICO': [177, 139],
  CO: [202, 158], COLOMBIA: [202, 158],
  EC: [195, 168], ECUADOR: [195, 168],
  PE: [213, 180], PERU: [213, 180], 'PERÚ': [213, 180],
  BR: [238, 185], BRAZIL: [238, 185], BRASIL: [238, 185],
  CL: [216, 212], CHILE: [216, 212],
  AR: [232, 224], ARGENTINA: [232, 224],
  GB: [329, 91], UK: [329, 91], 'UNITED KINGDOM': [329, 91],
  ES: [342, 105], SPAIN: [342, 105], 'ESPAÑA': [342, 105],
  FR: [351, 99], FRANCE: [351, 99], FRANCIA: [351, 99],
  DE: [366, 94], GERMANY: [366, 94], ALEMANIA: [366, 94],
  IN: [429, 145], INDIA: [429, 145],
  CN: [464, 120], CHINA: [464, 120],
  JP: [523, 119], JAPAN: [523, 119], JAPÓN: [523, 119],
  AU: [526, 218], AUSTRALIA: [526, 218],
};

const DEVICE_LABELS = {
  desktop: 'visits.desktop',
  mobile: 'visits.mobile',
  tablet: 'visits.tablet',
} as const;

const DEVICE_COLORS = {
  desktop: 'bg-indigo-500',
  mobile: 'bg-[#e30513]',
  tablet: 'bg-amber-500',
} as const;

const DEVICE_ICONS = {
  desktop: Monitor,
  mobile: Smartphone,
  tablet: Tablet,
} as const;

function getCountryPoint(country: string): [number, number] | null {
  return COUNTRY_POINTS[country.trim().toUpperCase()] || null;
}

function formatCountry(country: string, locale: string): string {
  if (!/^[a-z]{2}$/i.test(country)) return country;
  try {
    return new Intl.DisplayNames([locale], { type: 'region' }).of(country.toUpperCase()) || country;
  } catch {
    return country;
  }
}

function VisitMetric({
  label,
  value,
  icon: Icon,
  style,
}: {
  label: string;
  value: string;
  icon: typeof Eye;
  style: string;
}) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-2 truncate text-2xl font-semibold tracking-tight text-slate-900">{value}</p>
        </div>
        <span className={`rounded-xl p-3 ${style}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
      </div>
    </article>
  );
}

function WorldMap({ countries, locale }: { countries: PageVisitsSummary['countries']; locale: string }) {
  const maxViews = Math.max(1, ...countries.map(({ views }) => views));
  const markers = countries.flatMap(({ country, views }) => {
    const point = getCountryPoint(country);
    return point ? [{ country, views, point }] : [];
  });

  return (
    <svg
      viewBox="0 0 640 290"
      className="h-auto w-full"
      role="img"
      aria-label={i18n.t('visits.mapTitle')}
    >
      <path d="M16 145H624M320 16V274" stroke="#e2e8f0" strokeDasharray="3 7" />
      <g fill="#e0f2fe" stroke="#bae6fd" strokeWidth="1.5">
        <path d="M67 68 93 47 127 43 146 55 170 53 187 68 207 72 218 91 202 108 191 119 181 139 162 145 146 133 129 136 119 121 101 118 92 101 75 95Z" />
        <path d="m187 146 25 3 21 16 11 25-8 22-12 17-5 24-12 19-9-24-3-24-12-19-4-23 9-17Z" />
        <path d="m247 56 24-22 26 3 13 13-9 22-24 8-20-9Z" />
        <path d="m314 79 18-11 20 5 10 14-9 12-21-2-15-8Z" />
        <path d="m328 110 24-7 25 10 15 26-9 29-8 27-16 27-11-18-8-28-14-18-8-25Z" />
        <path d="m374 72 25-18 37 2 28-8 45 14 33 21 37 6 22 18-15 17-30-4-16 13-26-8-19 10-19-9-18 17-24-5-8-20-20-6-11-21-26 1-13-12Z" />
        <path d="m488 208 22-9 26 7 15 18-17 17-31-3-17-13Z" />
        <path d="m223 35 17-22 23 5 8 15-12 14-21 1Z" />
      </g>
      {markers.map(({ country, views, point }) => {
        const radius = 4 + (views / maxViews) * 5;
        return (
          <g key={country}>
            <circle cx={point[0]} cy={point[1]} r={radius + 4} fill="#e30513" opacity="0.14" />
            <circle cx={point[0]} cy={point[1]} r={radius} fill="#e30513" stroke="white" strokeWidth="2">
              <title>{`${formatCountry(country, locale)}: ${views.toLocaleString(locale)}`}</title>
            </circle>
          </g>
        );
      })}
    </svg>
  );
}

export function PublicVisitStatistics() {
  const [summary, setSummary] = useState<PageVisitsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [, setLanguageRevision] = useState(0);
  const locale = i18n.getCurrentLanguage() === 'es' ? 'es-CO' : 'en-US';
  const formatCount = (value: number) => value.toLocaleString(locale);

  useEffect(() => {
    let active = true;
    getPublicVisitSummary()
      .then((result) => {
        if (active) setSummary(result);
      })
      .catch(() => {
        if (active) setUnavailable(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleLanguageChange = () => setLanguageRevision((revision) => revision + 1);
    window.addEventListener('languageChange', handleLanguageChange);
    return () => window.removeEventListener('languageChange', handleLanguageChange);
  }, []);

  const deviceCounts = (['desktop', 'mobile', 'tablet'] as const).map((device) => ({
    device,
    count: summary?.devices.find((item) => item.device === device)?.views || 0,
  }));
  const mainDevice = [...deviceCounts].sort((a, b) => b.count - a.count)[0];
  const topCountry = summary?.countries[0]?.country;
  const maxDeviceCount = Math.max(1, ...deviceCounts.map(({ count }) => count));
  const maxCountryCount = Math.max(1, ...(summary?.countries || []).slice(0, 5).map(({ views }) => views));

  return (
    <section className="my-7 rounded-3xl border border-sky-100 bg-gradient-to-br from-sky-50 via-white to-rose-50 p-4 shadow-sm sm:p-6 lg:p-7"
      aria-labelledby="public-visits-title">
      <header className="mb-5">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c9000c]">
          {i18n.t('visits.communityTitle')}
        </p>
        <h2 id="public-visits-title" className="mt-1 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
          {i18n.t('visits.title')}
        </h2>
        <p className="mt-1 text-sm text-slate-600">{i18n.t('visits.communityDescription')}</p>
      </header>

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-busy="true" aria-label={i18n.t('common.loading')}>
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="h-[88px] animate-pulse rounded-2xl bg-white/80" />
          ))}
        </div>
      ) : unavailable || !summary ? (
        <p className="rounded-xl border border-slate-200 bg-white/80 p-4 text-sm text-slate-600" role="status">
          {i18n.t('visits.publicUnavailable')}
        </p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <VisitMetric label={i18n.t('visits.total')} value={formatCount(summary.totalVisits)}
              icon={Eye} style="bg-sky-100 text-sky-700" />
            <VisitMetric label={i18n.t('visits.totalRecent')} value={formatCount(summary.visitsLast30Days)}
              icon={Clock3} style="bg-violet-100 text-violet-700" />
            <VisitMetric label={i18n.t('visits.mainCountry')}
              value={topCountry ? formatCountry(topCountry, locale) : i18n.t('visits.unknown')}
              icon={MapPin} style="bg-emerald-100 text-emerald-700" />
            <VisitMetric label={i18n.t('visits.mainDevice')}
              value={mainDevice.count ? i18n.t(DEVICE_LABELS[mainDevice.device]) : i18n.t('visits.unknown')}
              icon={Monitor} style="bg-amber-100 text-amber-700" />
          </div>

          <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(300px,0.65fr)]">
            <article className="rounded-2xl border border-slate-200 bg-white/90 p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-slate-900">{i18n.t('visits.mapTitle')}</h3>
                  <p className="mt-1 text-xs text-slate-500">{i18n.t('visits.mapDescription')}</p>
                </div>
                <span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-medium text-sky-800">
                  {i18n.t('visits.topCountries')}
                </span>
              </div>
              <div className="mt-3 grid items-center gap-3 md:grid-cols-[minmax(0,1.35fr)_minmax(150px,0.65fr)]">
                <WorldMap countries={summary.countries.slice(0, 8)} locale={locale} />
                <ul className="space-y-2">
                  {summary.countries.slice(0, 5).map(({ country, views }, index) => (
                    <li key={country} className="flex items-center justify-between gap-2 text-sm">
                      <span className="flex min-w-0 items-center gap-2 text-slate-700">
                        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${index === 0 ? 'bg-[#e30513]' : 'bg-sky-400'}`} />
                        <span className="truncate">{formatCountry(country, locale)}</span>
                      </span>
                      <span className="shrink-0 tabular-nums text-slate-500">{formatCount(views)}</span>
                    </li>
                  ))}
                  {summary.countries.length === 0 && (
                    <li className="text-sm text-slate-500">{i18n.t('visits.noData')}</li>
                  )}
                </ul>
              </div>
            </article>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
              <article className="rounded-2xl border border-slate-200 bg-white/90 p-4">
                <h3 className="font-semibold text-slate-900">{i18n.t('visits.deviceCategories')}</h3>
                <div className="mt-3 space-y-3">
                  {deviceCounts.map(({ device, count }) => {
                    const DeviceIcon = DEVICE_ICONS[device];
                    return (
                      <div key={device}>
                        <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                          <span className="flex items-center gap-2 text-slate-700">
                            <DeviceIcon className="h-4 w-4 text-slate-400" aria-hidden="true" />
                            {i18n.t(DEVICE_LABELS[device])}
                          </span>
                          <span className="tabular-nums text-slate-500">{formatCount(count)}</span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                          <div className={`h-full rounded-full ${DEVICE_COLORS[device]}`}
                            style={{ width: `${(count / maxDeviceCount) * 100}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </article>
              <article className="rounded-2xl border border-slate-200 bg-white/90 p-4">
                <h3 className="font-semibold text-slate-900">{i18n.t('visits.topLanguages')}</h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {summary.languages.slice(0, 5).map(({ language, views }) => (
                    <span key={language} className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-3 py-1.5 text-xs font-medium text-violet-900">
                      <Languages className="h-3.5 w-3.5" aria-hidden="true" />
                      {language} · {formatCount(views)}
                    </span>
                  ))}
                  {summary.languages.length === 0 && (
                    <span className="text-sm text-slate-500">{i18n.t('visits.noData')}</span>
                  )}
                </div>
              </article>
            </div>
          </div>

          {summary.locations.length > 0 && (
            <article className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white/90">
              <div className="border-b border-slate-100 px-4 py-3">
                <h3 className="text-sm font-semibold text-slate-900">{i18n.t('visits.locationSummary')}</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[440px] text-left text-sm">
                  <thead>
                    <tr className="text-xs uppercase tracking-wide text-slate-500">
                      <th className="px-4 py-2.5 font-medium" scope="col">{i18n.t('visits.countryCity')}</th>
                      <th className="px-4 py-2.5 font-medium" scope="col">{i18n.t('visits.language')}</th>
                      <th className="px-4 py-2.5 text-right font-medium" scope="col">{i18n.t('visits.views')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {summary.locations.slice(0, 5).map((item, index) => (
                      <tr key={`${item.country}-${item.city}-${item.language}-${index}`} className="text-slate-700">
                        <th className="px-4 py-2.5 font-medium text-slate-900" scope="row">
                          {item.country ? formatCountry(item.country, locale) : i18n.t('visits.unknown')}
                          {item.city ? <span className="font-normal text-slate-500"> · {item.city}</span> : null}
                        </th>
                        <td className="px-4 py-2.5">{item.language || i18n.t('visits.unknown')}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{formatCount(item.views)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
          )}
        </>
      )}
    </section>
  );
}
