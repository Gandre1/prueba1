import { useEffect, useState } from 'react';
import { getPublicSiteSettings } from '../../services/siteSettingsService';
import type { SiteSettings } from '../../services/siteSettingsService';

export function usePublicSiteSettings() {
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getPublicSiteSettings()
      .then((result) => {
        if (active) setSettings(result);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : 'No fue posible cargar la información de la revista.');
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return { settings, error };
}
