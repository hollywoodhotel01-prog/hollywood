import { GoogleSpreadsheet } from 'google-spreadsheet';
import { JWT } from 'google-auth-library';

import dotenv from 'dotenv';
import path from 'path';

let docCache = null;
let docPromise = null;

const DEFAULT_CACHE_TTL_MS = 8000;
const rowsCache = new Map();
const rowsInFlight = new Map();
const headerLoadedCache = new Map();

/**
 * Prefix text starting with formula trigger characters (+, =, -, @) with a leading
 * apostrophe so Google Sheets stores it as literal text instead of #ERROR!.
 * @param {unknown} value
 * @returns {string}
 */
export function sanitizeSheetText(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (!str) return '';
  if (str.startsWith("'")) return str;
  if (/^[+=\-@]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

/**
 * Strip the single leading apostrophe added by sanitizeSheetText when reading from Sheets.
 * @param {unknown} value
 * @returns {string}
 */
export function unsanitizeSheetText(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  return str.startsWith("'") ? str.slice(1) : str;
}

function isRetryableSheetError(err) {
  const msg = String(err?.message || '');
  const status = err?.status || err?.response?.status || err?.code;
  return (
    status === 429 ||
    status === 503 ||
    msg.includes('429') ||
    msg.includes('Quota') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('503') ||
    msg.includes('ECONNRESET') ||
    msg.includes('ETIMEDOUT')
  );
}

/**
 * Execute a Google Sheets operation with exponential backoff on rate-limit / transient errors.
 * @template T
 * @param {() => Promise<T>} fn
 * @param {number} [maxAttempts]
 * @returns {Promise<T>}
 */
export async function withSheetRetry(fn, maxAttempts = 4) {
  let lastErr;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (isRetryableSheetError(err) && attempt < maxAttempts - 1) {
        const delayMs = 500 * Math.pow(2, attempt) + Math.floor(Math.random() * 200);
        await new Promise((r) => setTimeout(r, delayMs));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

function loadEnvFallback() {
  if (!process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || !process.env.GOOGLE_PRIVATE_KEY || !process.env.GOOGLE_SHEET_ID) {
    try {
      dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });
    } catch {}
    try {
      dotenv.config({ path: path.resolve(process.cwd(), '.env') });
    } catch {}
    try {
      dotenv.config();
    } catch {}
  }
}

/**
 * Get authenticated GoogleSpreadsheet instance with caching & in-flight deduplication.
 */
export async function getDoc() {
  if (docCache) return docCache;
  if (docPromise) return docPromise;

  docPromise = (async () => {
    loadEnvFallback();

    let email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
    let privateKey = process.env.GOOGLE_PRIVATE_KEY;
    const sheetId = process.env.GOOGLE_SHEET_ID;

    if (!email || !privateKey || !sheetId) {
      throw new Error(
        'Missing Google Sheets configuration. Ensure GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_PRIVATE_KEY, and GOOGLE_SHEET_ID are set in .env.local'
      );
    }

    if (privateKey) {
      // Strip surrounding quotes if present from env string
      if ((privateKey.startsWith('"') && privateKey.endsWith('"')) || (privateKey.startsWith("'") && privateKey.endsWith("'"))) {
        privateKey = privateKey.slice(1, -1);
      }
    }

    const serviceAccountAuth = new JWT({
      email,
      key: privateKey.replace(/\\n/g, '\n'),
      scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    });

    const doc = new GoogleSpreadsheet(sheetId, serviceAccountAuth);
    await withSheetRetry(() => doc.loadInfo());
    docCache = doc;
    return doc;
  })();

  try {
    return await docPromise;
  } finally {
    docPromise = null;
  }
}

// Canonical sheet names used across the project
export const CANONICAL_SHEETS = [
  'Rooms',
  'Bookings',
  'InHouseGuests',
  'Events',
  'Expenses',
  'OtherRevenues',
  'Invoices',
  'Receipts',
  'DailyReports',
  'SalesDetail',
  'CategorySales',
  'SaunaBookings',
  'CustomerAdvances',
  'PosCredits',
];

// Fallback aliases for backward compatibility
const SHEET_ALIASES = {
  'Rooms':            ['Rooms', '🛏️ Rooms'],
  'Bookings':         ['Bookings', '📋 Bookings'],
  'InHouseGuests':    ['InHouseGuests', 'Guests', '🧾 InHouseGuests'],
  'Events':           ['Events', 'ConferenceBookings', 'Conference Bookings', '🏛️ ConferenceBookings', 'Conference'],
  'ConferenceBookings': ['ConferenceBookings', 'Events', 'Conference Bookings', '🏛️ ConferenceBookings', 'Conference'],
  'DailyReports':     ['DailyReports', '📊 DailySalesReports'],
  'Invoices':         ['Invoices', '🧾 Invoices'],
  'Receipts':         ['Receipts', '💳 Receipts'],
  'Expenses':         ['Expenses', '💸 Expenses'],
  'OtherRevenues':    ['OtherRevenues', '📈 OtherRevenues'],
  'SalesDetail':      ['SalesDetail'],
  'CategorySales':    ['CategorySales'],
  'SaunaBookings':    ['SaunaBookings', 'Sauna', '🧖 SaunaBookings', '🧖‍♀️ Sauna'],
};

/**
 * Retrieve a specific worksheet by name or known alias.
 * @param {string} name
 * @returns {Promise<import('google-spreadsheet').GoogleSpreadsheetWorksheet>}
 */
export async function getSheet(name) {
  const doc = await getDoc();

  // 1. Direct canonical match (fast path)
  if (doc.sheetsByTitle[name]) {
    return doc.sheetsByTitle[name];
  }

  // 2. Fallback alias search
  const candidates = SHEET_ALIASES[name] || [];
  for (const title of candidates) {
    if (doc.sheetsByTitle[title]) {
      return doc.sheetsByTitle[title];
    }
  }

  // 3. Case-insensitive / normalized search
  const normalize = (s) => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const targetNorm = normalize(name);
  for (const [title, sheet] of Object.entries(doc.sheetsByTitle)) {
    if (normalize(title) === targetNorm) {
      return sheet;
    }
  }

  // 4. Check candidates normalized
  for (const cand of candidates) {
    const candNorm = normalize(cand);
    for (const [title, sheet] of Object.entries(doc.sheetsByTitle)) {
      if (normalize(title) === candNorm) {
        return sheet;
      }
    }
  }

  // 5. If cache might be stale, refresh once and retry
  await withSheetRetry(() => doc.loadInfo());
  if (doc.sheetsByTitle[name]) {
    return doc.sheetsByTitle[name];
  }
  for (const title of candidates) {
    if (doc.sheetsByTitle[title]) {
      return doc.sheetsByTitle[title];
    }
  }

  throw new Error(`Sheet "${name}" not found. Available sheets: ${Object.keys(doc.sheetsByTitle).join(', ')}`);
}

/**
 * Retrieve a worksheet by name, creating it if it doesn't exist.
 * @param {string} name
 * @param {string[]} defaultHeaders
 * @returns {Promise<import('google-spreadsheet').GoogleSpreadsheetWorksheet>}
 */
export async function getOrCreateSheet(name, defaultHeaders = []) {
  const doc = await getDoc();
  try {
    return await getSheet(name);
  } catch {
    const newSheet = await withSheetRetry(() =>
      doc.addSheet({ title: name, headerValues: defaultHeaders })
    );
    return newSheet;
  }
}

/**
 * Load header row with short TTL caching and 429 retry.
 * @param {import('google-spreadsheet').GoogleSpreadsheetWorksheet} sheet
 * @param {number} [ttlMs]
 */
export async function loadSheetHeaderRow(sheet, ttlMs = DEFAULT_CACHE_TTL_MS) {
  const key = sheet.title;
  const now = Date.now();
  const cachedExpiry = headerLoadedCache.get(key) || 0;
  if (cachedExpiry > now) {
    try {
      if (sheet.headerValues && sheet.headerValues.length > 0) {
        return;
      }
    } catch {
      // Header values not yet loaded on this sheet instance; load below
    }
  }
  await withSheetRetry(() => sheet.loadHeaderRow());
  headerLoadedCache.set(key, Date.now() + ttlMs);
}

/**
 * Read worksheet rows with 429 retry, optional short TTL cache, and in-flight deduplication.
 * @param {import('google-spreadsheet').GoogleSpreadsheetWorksheet} sheet
 * @param {{ useCache?: boolean; ttlMs?: number }} [options]
 */
export async function getSheetRows(sheet, { useCache = false, ttlMs = DEFAULT_CACHE_TTL_MS } = {}) {
  const key = sheet.title;
  if (!useCache) {
    return withSheetRetry(() => sheet.getRows());
  }

  const now = Date.now();
  const cached = rowsCache.get(key);
  if (cached && cached.expiresAt > now) {
    return cached.rows;
  }

  if (rowsInFlight.has(key)) {
    return rowsInFlight.get(key);
  }

  const promise = (async () => {
    try {
      const rows = await withSheetRetry(() => sheet.getRows());
      rowsCache.set(key, { rows, expiresAt: Date.now() + ttlMs });
      return rows;
    } finally {
      rowsInFlight.delete(key);
    }
  })();

  rowsInFlight.set(key, promise);
  return promise;
}

/**
 * Invalidate cached rows/headers for a sheet (or all sheets when omitted).
 * @param {string} [sheetName]
 */
export function invalidateSheetCache(sheetName) {
  if (!sheetName) {
    rowsCache.clear();
    headerLoadedCache.clear();
    return;
  }
  const normalize = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const candidates = new Set([sheetName, ...(SHEET_ALIASES[sheetName] || [])]);
  const candNorms = new Set([...candidates].map(normalize));

  for (const key of Array.from(rowsCache.keys())) {
    if (candidates.has(key) || candNorms.has(normalize(key))) {
      rowsCache.delete(key);
    }
  }
  for (const key of Array.from(headerLoadedCache.keys())) {
    if (candidates.has(key) || candNorms.has(normalize(key))) {
      headerLoadedCache.delete(key);
    }
  }
}

/**
 * Clear the cached document instance and row caches.
 */
export function clearDocCache() {
  docCache = null;
  rowsCache.clear();
  rowsInFlight.clear();
  headerLoadedCache.clear();
}
