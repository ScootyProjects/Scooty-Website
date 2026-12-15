/**
 * SCOOTY website lead capture: a Google Apps Script web app that appends each enquiry from the
 * RideGuide page (src/components/rideguide/RideGuideContactForm.tsx) to a Google Sheet, and can
 * email the team. Setup steps are in apps-script/README.md.
 *
 * The site posts form-encoded fields (a "simple" request, so the browser sends no CORS preflight,
 * which Apps Script can't answer) and reads back { ok: true } or { ok: false, error }.
 */

/** The tab the leads go in. It is created, with a header row, on the first lead or by setup(). */
const SHEET_NAME = 'RideGuide leads';

/** Who hears about each new lead, e.g. 'tech@ridescooty.com'. Leave empty to send no email. */
const NOTIFY_EMAIL = '';

/** A repeat from the same address inside this window is a double click, not a second lead. */
const DUPLICATE_WINDOW_SECONDS = 60;

/**
 * The most leads accepted in one clock hour, from everyone together. The web app URL is public, so
 * this stops a script from flooding the Sheet or the inbox. Past it, the site shows its email fallback.
 */
const MAX_LEADS_PER_HOUR = 30;

/** Sheet columns, in order: [header, form field, longest value kept]. */
const COLUMNS = [
  ['Name', 'name', 200],
  ['Email', 'email', 254],
  ['Organization', 'organization', 200],
  ['Role', 'role', 200],
  ['Organization type', 'orgType', 100],
  ['Message', 'message', 5000],
  ['Page', 'page', 500],
  ['Referrer', 'referrer', 500],
  ['UTM source', 'utm_source', 200],
  ['UTM medium', 'utm_medium', 200],
  ['UTM campaign', 'utm_campaign', 200],
  ['UTM term', 'utm_term', 200],
  ['UTM content', 'utm_content', 200],
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function doPost(e) {
  try {
    const params = (e && e.parameter) || {};

    // Honeypot: people never see this field, so only a bot fills it. Answer as if it worked.
    if (params.website) return respond({ ok: true });

    const lead = {};
    COLUMNS.forEach(([, field, max]) => { lead[field] = clean(params[field], max, field !== 'message'); });
    lead.email = lead.email.toLowerCase();

    if (!lead.name || !lead.organization || !EMAIL_PATTERN.test(lead.email)) {
      return respond({ ok: false, error: 'invalid' });
    }

    const cache = CacheService.getScriptCache();
    // Hashed, because a cache key can't be longer than 250 characters and an email can be.
    const key = 'lead:' + Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, lead.email));
    if (cache.get(key)) return respond({ ok: true });

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      if (hourIsFull_(cache)) return respond({ ok: false, error: 'busy' });
      sheet_().appendRow([new Date()].concat(COLUMNS.map(([, field]) => asText(lead[field]))));
    } finally {
      lock.releaseLock();
    }
    cache.put(key, '1', DUPLICATE_WINDOW_SECONDS);

    if (NOTIFY_EMAIL) {
      // The lead is already saved, so a failed email (say, the daily quota ran out) must not look like a failed send.
      try { notify_(lead); } catch (error) { console.error(error); }
    }
    return respond({ ok: true });
  } catch (error) {
    console.error(error);
    return respond({ ok: false, error: 'server' });
  }
}

/** Opening the /exec URL in a browser shows this, which confirms the deployment is reachable. */
function doGet() {
  return respond({ ok: true, service: 'scooty-rideguide-leads' });
}

/** Run once from the editor: grants the script its permissions and creates the leads tab. */
function setup() {
  sheet_();
  if (NOTIFY_EMAIL) MailApp.getRemainingDailyQuota();
}

function sheet_() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = book.insertSheet(SHEET_NAME);
    const headers = ['Submitted at'].concat(COLUMNS.map(([header]) => header));
    sheet.appendRow(headers);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function notify_(lead) {
  const lines = COLUMNS
    .filter(([, field]) => lead[field])
    .map(([header, field]) => header + ': ' + lead[field]);
  MailApp.sendEmail({
    to: NOTIFY_EMAIL,
    replyTo: lead.email,
    subject: 'New RideGuide enquiry: ' + lead.organization,
    body: 'A new enquiry came in from the RideGuide page.\n\n' + lines.join('\n') +
      '\n\nReply to this email to answer ' + lead.name + ' directly.',
  });
}

/** Counts this lead against the current clock hour and says whether that hour is already full. Call it while holding the lock. */
function hourIsFull_(cache) {
  const key = 'rate:' + Math.floor(Date.now() / 3600000);
  const count = Number(cache.get(key)) || 0;
  if (count >= MAX_LEADS_PER_HOUR) return true;
  cache.put(key, String(count + 1), 3600);
  return false;
}

/** Trims and caps a value. A single-line field also loses its line breaks and other control characters, so none can reach an email subject. */
function clean(value, max, singleLine) {
  let text = String(value == null ? '' : value);
  if (singleLine) text = text.replace(/[\u0000-\u001F\u007F]+/g, ' ');
  return text.trim().slice(0, max);
}

/** Sheets runs a value starting with = + - or @ as a formula; a leading apostrophe keeps it text. */
function asText(value) {
  return /^[=+\-@\t\r]/.test(value) ? "'" + value : value;
}

function respond(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}
