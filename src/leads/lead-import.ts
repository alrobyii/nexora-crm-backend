import { LEAD_STATUSES } from '../common/permissions';

export interface ImportedLead {
  firstName: string;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
  fax: string | null;
  company: string | null;
  country: string | null;
  city: string | null;
  status: string;
  source: string | null;
  campaign: string | null;
  affiliate: string | null;
  ownerEmail: string | null;
}

const ALIASES: Record<keyof ImportedLead, string[]> = {
  firstName: ['first_name', 'firstname', 'first', 'name', 'full_name', 'lead_name'],
  lastName: ['last_name', 'lastname', 'surname', 'last'],
  email: ['email', 'e_mail', 'mail'],
  phone: ['phone', 'mobile', 'number', 'phone_number', 'telephone'],
  whatsapp: ['whatsapp', 'whats_app', 'wa'],
  fax: ['fax', 'fax_number'],
  company: ['company', 'company_name', 'organization'],
  country: ['country'],
  city: ['city'],
  status: ['status', 'lead_status'],
  source: ['source'],
  campaign: ['campaign', 'campaign_name'],
  affiliate: ['affiliate', 'affiliate_name', 'affiliate_id'],
  ownerEmail: ['owner_email', 'owner', 'lead_owner', 'assigned_to'],
};

const clean = (value: unknown): string | null => {
  const text = String(value ?? '').trim();
  return text === '' ? null : text;
};

export const cellText = (value: unknown): string => String(value ?? '').trim();

/** Digits only, for matching phone numbers across files. */
export const digitsOnly = (value: unknown): string => cellText(value).replace(/\D/g, '');

/** Converts an Excel serial date (or a parsable string) to a Date; null when empty or invalid. */
export function excelToDate(value: unknown): Date | null {
  if (typeof value === 'number' && Number.isFinite(value)) return new Date(Math.round((value - 25569) * 86400000));
  const str = cellText(value);
  if (!str) return null;
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** Turns note HTML (br and span tags) into plain text with line breaks. */
export function htmlToText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '')
    .join('\n');
}

/** Maps a spreadsheet row (any header casing or alias) to a lead. Returns null when no name is present. */
export function mapImportRow(raw: Record<string, unknown>): ImportedLead | null {
  const normalized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw)) {
    normalized[key.trim().toLowerCase().replace(/[\s-]+/g, '_')] = value;
  }

  const pick = (field: keyof ImportedLead): string | null => {
    for (const alias of ALIASES[field]) {
      const value = clean(normalized[alias]);
      if (value) return value;
    }
    return null;
  };

  const firstName = pick('firstName');
  if (!firstName) return null;

  const status = (pick('status') ?? 'new').toLowerCase();
  return {
    firstName,
    lastName: pick('lastName'),
    email: pick('email')?.toLowerCase() ?? null,
    phone: pick('phone'),
    whatsapp: pick('whatsapp'),
    fax: pick('fax'),
    company: pick('company'),
    country: pick('country'),
    city: pick('city'),
    status: (LEAD_STATUSES as readonly string[]).includes(status) ? status : 'new',
    source: pick('source'),
    campaign: pick('campaign'),
    affiliate: pick('affiliate'),
    ownerEmail: pick('ownerEmail')?.toLowerCase() ?? null,
  };
}
