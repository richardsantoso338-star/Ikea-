import crypto from 'node:crypto';
import type {
  CustomerEventType,
  DimensionsCm,
  StockStatus,
} from './bi-schema.ts';

export const ALLOWED_EVENT_TYPES: readonly CustomerEventType[] = [
  'page_view',
  'product_view',
  'product_search',
  'add_to_cart',
  'remove_from_cart',
  'add_to_wishlist',
  'begin_checkout',
  'purchase',
  'product_review',
];

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value.trim()).digest('hex');
}

export function normalizeProductName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseIdrPrice(raw: unknown): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw >= 0 ? Math.round(raw) : null;
  }
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .replace(/rp|idr/gi, '')
    .replace(/\s+/g, '')
    .replace(/,(?=\d{2}$)/, '.')
    .replace(/[^\d.]/g, '');
  if (!cleaned) return null;
  // Handle Indonesian thousand separators like "2.499.000"
  const dotCount = (cleaned.match(/\./g) || []).length;
  const normalized = dotCount > 1 ? cleaned.replace(/\./g, '') : cleaned.replace(/\.(?=\d{3}$)/, '');
  const val = Number(normalized);
  return Number.isFinite(val) && val >= 0 ? Math.round(val) : null;
}

export function parseDimensionsCm(text?: string | null): DimensionsCm | null {
  if (!text || typeof text !== 'string') return null;
  const match = text.match(/(\d+(?:[.,]\d+)?)\s*[x×*]\s*(\d+(?:[.,]\d+)?)(?:\s*[x×*]\s*(\d+(?:[.,]\d+)?))?\s*(cm|mm|m)?/i);
  if (!match) return null;
  const unit = (match[4] || 'cm').toLowerCase();
  const factor = unit === 'mm' ? 0.1 : unit === 'm' ? 100 : 1;
  const n1 = Number(match[1].replace(',', '.')) * factor;
  const n2 = Number(match[2].replace(',', '.')) * factor;
  const n3 = match[3] ? Number(match[3].replace(',', '.')) * factor : null;
  if (!Number.isFinite(n1) || !Number.isFinite(n2)) return null;
  return {
    width: Math.round(n1 * 10) / 10,
    depth: Math.round(n2 * 10) / 10,
    height: n3 !== null && Number.isFinite(n3) ? Math.round(n3 * 10) / 10 : null,
  };
}

export function normalizeStockStatus(raw?: string | null): StockStatus {
  const s = (raw || '').toLowerCase().trim();
  if (!s) return 'unknown';
  if (s.includes('habis') || s.includes('out') || s === '0' || s.includes('kosong')) {
    return 'out_of_stock';
  }
  if (s.includes('pre') || s.includes('po')) return 'preorder';
  if (s.includes('terbatas') || s.includes('low') || s.includes('sedikit')) return 'low_stock';
  if (s.includes('tersedia') || s.includes('ready') || s.includes('in_stock') || s.includes('ada')) {
    return 'in_stock';
  }
  return 'unknown';
}

const PRIVATE_IP_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^169\.254\./,
  /^0\.0\.0\.0$/,
  /^::1$/,
  /^\[::1\]$/,
  /^fc00:/i,
  /^fe80:/i,
];

export function validateExternalHttpUrl(
  rawUrl: string,
  allowedHosts?: string[]
): { ok: true; url: URL } | { ok: false; reason: string } {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { ok: false, reason: 'URL tidak boleh kosong.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { ok: false, reason: 'Format URL tidak valid.' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, reason: 'Hanya protokol http atau https yang diizinkan.' };
  }
  const hostname = parsed.hostname.toLowerCase();
  if (PRIVATE_IP_PATTERNS.some((re) => re.test(hostname))) {
    return { ok: false, reason: 'Alamat host internal/loopback diblokir demi keamanan.' };
  }
  if (allowedHosts && allowedHosts.length > 0) {
    const matched = allowedHosts.some(
      (h) => hostname === h.toLowerCase() || hostname.endsWith(`.${h.toLowerCase()}`)
    );
    if (!matched) {
      return { ok: false, reason: `Host ${hostname} tidak termasuk dalam daftar sumber terdaftar.` };
    }
  }
  return { ok: true, url: parsed };
}

export function isValidUuidLike(val: unknown): val is string {
  return typeof val === 'string' && /^[a-zA-Z0-9_-]{8,80}$/.test(val.trim());
}

export function sanitizeCsvText(val: unknown, maxLen = 500): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}
