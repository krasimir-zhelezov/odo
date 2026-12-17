import type { Ionicons } from '@expo/vector-icons';
import { getLocale, t } from './i18n';
import type { PartCategory } from './types';

// Number formatters per locale, created lazily when the language changes.
const cache = new Map<string, Intl.NumberFormat>();
function nf(digits: 0 | 1 | 2) {
  const key = `${getLocale()}|${digits}`;
  let f = cache.get(key);
  if (!f) {
    f = new Intl.NumberFormat(getLocale(), { maximumFractionDigits: digits, minimumFractionDigits: digits });
    cache.set(key, f);
  }
  return f;
}

export const fmtKm = (km: number) => `${nf(0).format(km)} ${t('km')}`;
export const fmtInt = (n: number) => nf(0).format(n);
export const fmt1 = (n: number) => nf(1).format(n);
export const fmt2 = (n: number) => nf(2).format(n);
export const fmtMoney = (n: number, cur: string) => `${cur}${nf(2).format(n)}`;
export const fmtMoney0 = (n: number, cur: string) => `${cur}${nf(0).format(n)}`;

export function fmtDate(iso: string | number, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) {
  // Plain "YYYY-MM-DD" strings are local dates, not UTC midnight.
  const d = typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T00:00:00`) : new Date(iso);
  return d.toLocaleDateString(getLocale(), opts);
}
export const fmtTime = (ms: number) => new Date(ms).toLocaleTimeString(getLocale(), { hour: '2-digit', minute: '2-digit' });

export function fmtDuration(ms: number, withSeconds = false) {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (withSeconds) return `${h > 0 ? h + ':' : ''}${String(m).padStart(h > 0 ? 2 : 1, '0')}:${String(sec).padStart(2, '0')}`;
  return h > 0 ? t('{h}h {m}m', { h, m }) : t('{m} min', { m });
}

export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Parse a user-typed number that may use a comma as decimal separator. */
export const num = (s: string) => {
  const n = parseFloat(String(s).replace(',', '.').replace(/[^0-9.\-]/g, ''));
  return Number.isFinite(n) ? n : 0;
};

type IconName = keyof typeof Ionicons.glyphMap;

export const CATEGORY_META: Record<PartCategory, { icon: IconName; color: string }> = {
  'Oil & Fluids': { icon: 'water', color: '#FF9500' },
  Filters: { icon: 'funnel', color: '#5AC8FA' },
  Brakes: { icon: 'disc', color: '#FF3B30' },
  'Tires & Wheels': { icon: 'ellipse-outline', color: '#6E6E73' },
  'Battery & Electrical': { icon: 'flash', color: '#FFCC00' },
  Engine: { icon: 'cog', color: '#8E8E93' },
  Cooling: { icon: 'snow', color: '#30B0C7' },
  'Fuel System': { icon: 'flame', color: '#E8590C' },
  Suspension: { icon: 'git-commit', color: '#AF52DE' },
  Transmission: { icon: 'git-network', color: '#5856D6' },
  Timing: { icon: 'timer', color: '#FF2D55' },
  'Body & Glass': { icon: 'car-sport', color: '#007AFF' },
  Interior: { icon: 'cafe', color: '#A2845E' },
  Audio: { icon: 'musical-notes', color: '#FF6482' },
  Inspection: { icon: 'shield-checkmark', color: '#34C759' },
  Other: { icon: 'construct', color: '#636366' },
};
