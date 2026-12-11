import { apiFetch } from '../app/lib/api';

export interface SiteSettings {
  journal_name: string;
  tagline: string;
  issn: string;
  description: string;
  scope: string;
  editorial_committee: string;
  author_guidelines: string;
  contact_email: string;
  featured_notice: string;
  primary_contact_name: string;
  primary_contact_email: string;
  primary_contact_phone: string;
  primary_contact_affiliation: string;
  primary_contact_address: string;
  technical_contact_name: string;
  technical_contact_email: string;
  technical_contact_phone: string;
  editorial_policies: EditorialPolicy[];
  updated_at: string;
}

export interface EditorialPolicy {
  title: string;
  content: string;
  is_active: boolean;
  display_order: number;
}

export type SiteSettingsPayload = Omit<SiteSettings, 'updated_at'>;

export async function getPublicSiteSettings(): Promise<SiteSettings> {
  const response = await apiFetch<{ settings: SiteSettings }>('/public/site-settings');
  return response.settings;
}

export async function getSiteSettings(): Promise<SiteSettings> {
  const response = await apiFetch<{ settings: SiteSettings }>('/site-settings');
  return response.settings;
}

export async function updateSiteSettings(settings: SiteSettingsPayload): Promise<SiteSettings> {
  const response = await apiFetch<{ message: string; settings: SiteSettings }>('/site-settings', {
    method: 'PUT',
    body: JSON.stringify(settings),
  });
  return response.settings;
}
