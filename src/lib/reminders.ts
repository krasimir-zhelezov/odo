import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { Ionicons } from '@expo/vector-icons';
import { getLang, getLocale, plural, t } from './i18n';
import type { Car, Reminder, ReminderKind } from './types';

type IconName = keyof typeof Ionicons.glyphMap;

export interface KindMeta {
  label: string;
  bg: string; // Bulgarian name
  icon: IconName;
  color: string;
  /** Quick validity presets (days or months) shown in the form. */
  presets: { label: string; days?: number; months?: number }[];
  /** Official page to check this online (opened in the browser). */
  officialUrl?: string;
  officialName?: string;
  /** True when the app can fetch the data itself (no CAPTCHA). */
  autoCheck?: boolean;
}

export const KIND_META: Record<ReminderKind, KindMeta> = {
  inspection: {
    label: 'Annual inspection',
    bg: 'Годишен технически преглед',
    icon: 'shield-checkmark',
    color: '#34C759',
    presets: [
      { label: '6 months', months: 6 },
      { label: '1 year', months: 12 },
      { label: '2 years', months: 24 },
    ],
    officialUrl: 'https://rta.government.bg/services/check-inspection/index.html',
    officialName: 'ИА „Автомобилна администрация“',
  },
  insurance: {
    label: 'Civil liability',
    bg: 'Гражданска отговорност',
    icon: 'document-text',
    color: '#007AFF',
    presets: [
      { label: '3 months', months: 3 },
      { label: '6 months', months: 6 },
      { label: '1 year', months: 12 },
    ],
    officialUrl:
      'https://www.guaranteefund.org/bg/%D0%B8%D0%BD%D1%84%D0%BE%D1%80%D0%BC%D0%B0%D1%86%D0%B8%D0%BE%D0%BD%D0%B5%D0%BD-%D1%86%D0%B5%D0%BD%D1%82%D1%8A%D1%80-%D0%B8-%D1%81%D0%BF%D1%80%D0%B0%D0%B2%D0%BA%D0%B8/%D1%83%D1%81%D0%BB%D1%83%D0%B3%D0%B8/%D0%BF%D1%80%D0%BE%D0%B2%D0%B5%D1%80%D0%BA%D0%B0-%D0%B7%D0%B0-%D0%B2%D0%B0%D0%BB%D0%B8%D0%B4%D0%BD%D0%B0-%D0%B7%D0%B0%D1%81%D1%82%D1%80%D0%B0%D1%85%D0%BE%D0%B2%D0%BA%D0%B0-%D0%B3%D1%80a%D0%B6%D0%B4a%D0%BD%D1%81%D0%BAa-%D0%BE%D1%82%D0%B3%D0%BE%D0%B2%D0%BE%D1%80%D0%BD%D0%BE%D1%81%D1%82-%D0%BD%D0%B0-%D0%B0%D0%B2%D1%82%D0%BE%D0%BC%D0%BE%D0%B1%D0%B8%D0%BB%D0%B8%D1%81%D1%82%D0%B8%D1%82%D0%B5',
    officialName: 'Гаранционен фонд',
  },
  vignette: {
    label: 'Vignette',
    bg: 'Винетка',
    icon: 'pricetag',
    color: '#FF9500',
    presets: [
      { label: 'Weekend', days: 3 },
      { label: 'Week', days: 7 },
      { label: 'Month', months: 1 },
      { label: 'Quarter', months: 3 },
      { label: 'Year', months: 12 },
    ],
    officialUrl: 'https://check.bgtoll.bg/',
    officialName: 'БГ ТОЛ',
    autoCheck: true,
  },
  casco: {
    label: 'Casco',
    bg: 'Каско',
    icon: 'umbrella',
    color: '#5856D6',
    presets: [{ label: '1 year', months: 12 }],
  },
  tax: {
    label: 'Vehicle tax',
    bg: 'Данък МПС',
    icon: 'cash',
    color: '#FF2D55',
    presets: [{ label: '1 year', months: 12 }],
  },
  extinguisher: {
    label: 'Fire extinguisher',
    bg: 'Пожарогасител',
    icon: 'flame',
    color: '#FF3B30',
    presets: [
      { label: '1 year', months: 12 },
      { label: '2 years', months: 24 },
      { label: '5 years', months: 60 },
    ],
  },
  custom: {
    label: 'Other',
    bg: 'Друго',
    icon: 'alarm',
    color: '#8E8E93',
    presets: [
      { label: '1 month', months: 1 },
      { label: '1 year', months: 12 },
    ],
  },
};

/** What every Bulgarian car needs, shown even before it is set. */
export const ESSENTIAL_KINDS: ReminderKind[] = ['inspection', 'insurance', 'vignette', 'extinguisher'];

/** Kind name in the app language. */
export const kindLabel = (k: ReminderKind) => t(KIND_META[k].label);
/** The Bulgarian name shown under the English one; nothing when the app is already in Bulgarian. */
export const kindSub = (k: ReminderKind) => (getLang() === 'bg' ? '' : KIND_META[k].bg);
export const reminderTitle = (r: Pick<Reminder, 'kind' | 'title'>) => r.title || kindLabel(r.kind);

const toISO = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromISO = (s: string) => {
  const [y, m, d] = s.slice(0, 10).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

/** Expiry date for a preset starting on `from` (the last valid day). */
export function addPreset(from: string, p: { days?: number; months?: number }) {
  const d = fromISO(from);
  if (p.months) d.setMonth(d.getMonth() + p.months);
  if (p.days) d.setDate(d.getDate() + p.days);
  d.setDate(d.getDate() - 1);
  return toISO(d);
}

export type ReminderStatus = 'missing' | 'expired' | 'soon' | 'valid';

/** Whole days left until the end of the expiry day (negative = expired). */
export function daysLeft(expiresAt: string, now = new Date()) {
  const end = fromISO(expiresAt);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((end.getTime() - today.getTime()) / 864e5);
}

export function statusOf(r?: Reminder): { status: ReminderStatus; days?: number } {
  if (!r) return { status: 'missing' };
  const days = daysLeft(r.expiresAt);
  return { status: days < 0 ? 'expired' : days <= 30 ? 'soon' : 'valid', days };
}

export function statusText(s: { status: ReminderStatus; days?: number }) {
  if (s.status === 'missing') return t('Not set');
  const d = s.days ?? 0;
  if (d < 0) return plural(-d, 'Expired {n} day ago', 'Expired {n} days ago');
  if (d === 0) return t('Expires today');
  if (d === 1) return t('Expires tomorrow');
  if (d <= 60) return plural(d, '{n} day left', '{n} days left');
  const months = Math.round(d / 30.4);
  return plural(months, '{n} month left', '{n} months left');
}

/** Latest reminder per kind (the one that expires last). */
export function latestByKind(reminders: Reminder[]) {
  const map = new Map<ReminderKind, Reminder>();
  for (const r of reminders) {
    const cur = map.get(r.kind);
    if (r.kind !== 'custom' && (!cur || r.expiresAt > cur.expiresAt)) map.set(r.kind, r);
  }
  return map;
}

export { normalizePlate } from './plate';
import { normalizePlate } from './plate';

// ---------- BG TOLL (vignette) ----------

export interface VignetteResult {
  found: boolean;
  validFrom?: string;
  expiresAt?: string;
  number?: string;
  price?: number;
  status?: string;
  vehicleClass?: string;
  message?: string;
}

/** Parse "dd.MM.yyyy[ HH:mm[:ss]]", ISO strings or epoch millis into an ISO date. */
function parseDate(v: unknown): string | undefined {
  if (v == null || v === '') return undefined;
  if (typeof v === 'number') return toISO(new Date(v));
  const s = String(v).trim();
  const bg = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/);
  if (bg) return `${bg[3]}-${bg[2].padStart(2, '0')}-${bg[1].padStart(2, '0')}`;
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const d = new Date(s);
  return isNaN(d.getTime()) ? undefined : toISO(d);
}

/**
 * Checks the official BG TOLL public register (check.bgtoll.bg) for a valid e-vignette.
 * Called only when the user taps "Check", never in the background.
 */
export async function checkVignette(plate: string): Promise<VignetteResult> {
  const p = normalizePlate(plate);
  if (p.length < 4) throw new Error(t('Enter the car’s registration plate in the car details first.'));
  const res = await fetch(`https://check.bgtoll.bg/check/vignette/plate/BG/${encodeURIComponent(p)}`, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(t('BG TOLL returned {code}. Try again later.', { code: res.status }));
  const body = (await res.json()) as {
    ok?: boolean;
    vignette?: Record<string, unknown> | null;
    status?: { code?: number; message?: string };
  };
  const v = body.vignette;
  if (!v) {
    const msg = body.status?.message ?? '';
    return {
      found: false,
      message: msg.includes('noVignette') ? t('No valid vignette found for {p}.', { p }) : msg.includes('error') ? t('BG TOLL could not check {p} ({msg}).', { p, msg }) : t('No vignette found for {p}.', { p }),
    };
  }
  const price = typeof v.price === 'number' ? v.price : parseFloat(String(v.price ?? '').replace(',', '.'));
  return {
    found: true,
    validFrom: parseDate(v.validityDateFrom) ?? parseDate(v.validityDateFromFormated),
    expiresAt: parseDate(v.validityDateTo) ?? parseDate(v.validityDateToFormated),
    number: v.vignetteNumber != null ? String(v.vignetteNumber) : undefined,
    price: Number.isFinite(price) ? price : undefined,
    status: v.status != null ? String(v.status) : undefined,
    vehicleClass: v.vehicleClass != null ? String(v.vehicleClass) : undefined,
  };
}

// ---------- Local notifications ----------

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

/** Reminder offsets in days before expiry. */
const OFFSETS = [30, 7, 1, 0];

/**
 * Schedules on-device notifications 30, 7 and 1 day(s) before and on the expiry day (09:00).
 * Returns the new notification ids. Nothing is scheduled on the web.
 */
// The Android channel only needs creating once per app run.
let channelReady: Promise<unknown> | null = null;
const ensureChannel = () => {
  if (Platform.OS !== 'android') return Promise.resolve();
  channelReady ??= Notifications.setNotificationChannelAsync('reminders', { name: t('Reminders'), importance: Notifications.AndroidImportance.HIGH }).catch(() => {
    channelReady = null;
  });
  return channelReady;
};

export async function scheduleReminder(r: Reminder, car?: Car): Promise<string[]> {
  if (Platform.OS === 'web') return [];
  // Native calls run side by side: one after another they add up on slower Android phones.
  const [, perm] = await Promise.all([cancelReminder(r), Notifications.getPermissionsAsync(), ensureChannel()]);
  let granted = perm.granted;
  if (!granted && perm.canAskAgain) granted = (await Notifications.requestPermissionsAsync()).granted;
  if (!granted) return [];
  const title = reminderTitle(r);
  const body = `${car?.name ?? t('Your car')}${car?.plate ? ` (${car.plate})` : ''} · ${t('valid until {date}', { date: fromISO(r.expiresAt).toLocaleDateString(getLocale()) })}`;
  const times = OFFSETS.map((off) => {
    const when = fromISO(r.expiresAt);
    when.setDate(when.getDate() - off);
    when.setHours(9, 0, 0, 0);
    return { off, when };
  }).filter(({ when }) => when.getTime() > Date.now());
  return Promise.all(
    times.map(({ off, when }) =>
      Notifications.scheduleNotificationAsync({
        content: {
          title: off === 0 ? t('{title} expires today', { title }) : plural(off, '{title} expires in {n} day', '{title} expires in {n} days').split('{title}').join(title),
          body,
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: 'reminders' },
      }),
    ),
  );
}

export async function cancelReminder(r: Pick<Reminder, 'notificationIds'>) {
  if (Platform.OS === 'web') return;
  await Promise.all((r.notificationIds ?? []).map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => {})));
}
