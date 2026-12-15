/**
 * Sends a website enquiry to the Google Apps Script web app that records it in a Sheet
 * (apps-script/rideguide-leads.gs). The URL is set at build time; see apps-script/README.md.
 */

export const RIDEGUIDE_FORM_URL = (import.meta.env.VITE_RIDEGUIDE_FORM_URL ?? '').trim();

export type LeadResult = { ok: true } | { ok: false; reason: 'not-configured' | 'network' | 'rejected' };

const TIMEOUT_MS = 15000;
const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];

/** Where this visit came from: the page, the referrer and any campaign tags in the URL. */
export const visitContext = (): Record<string, string> => {
  const query = new URLSearchParams(window.location.search);
  const context: Record<string, string> = { page: window.location.href, referrer: document.referrer };
  UTM_KEYS.forEach((key) => {
    const value = query.get(key);
    if (value) context[key] = value;
  });
  return context;
};

export async function submitLead(endpoint: string, fields: Record<string, string>): Promise<LeadResult> {
  if (!endpoint) return { ok: false, reason: 'not-configured' };
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    // Form-encoded with no custom headers: a "simple" request, as Apps Script can't answer a CORS preflight.
    const response = await fetch(endpoint, { method: 'POST', body: new URLSearchParams(fields), signal: controller.signal });
    const body: unknown = await response.json().catch(() => null);
    const accepted = response.ok && typeof body === 'object' && body !== null && (body as { ok?: unknown }).ok === true;
    return accepted ? { ok: true } : { ok: false, reason: 'rejected' };
  } catch {
    return { ok: false, reason: 'network' };
  } finally {
    window.clearTimeout(timer);
  }
}
