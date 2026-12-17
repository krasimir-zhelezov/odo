import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Alert, Linking, Platform } from 'react-native';
import { t } from './i18n';

/** Odo's releases are published on GitHub; the app only reads the public "latest release" entry. */
const REPO = 'krasimir-zhelezov/odo';
const LATEST = `https://api.github.com/repos/${REPO}/releases/latest`;
const KEY = 'garage:updateCheck';
const EVERY_MS = 12 * 3600 * 1000;

export const appVersion: string = Constants.expoConfig?.version ?? '0.0.0';

export interface Update {
  version: string;
  name: string;
  notes: string;
  /** What to open: the APK on Android, the IPA on iPhone, else the release page. */
  url: string;
}

interface Saved {
  checkedAt: number;
  skipped?: string;
}

/** Compare "1.2.10" with "1.2.9" numerically. */
export function newer(a: string, b: string) {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d > 0;
  }
  return false;
}

async function load(): Promise<Saved> {
  try {
    return JSON.parse((await AsyncStorage.getItem(KEY)) ?? '') as Saved;
  } catch {
    return { checkedAt: 0 };
  }
}

const save = (s: Saved) => AsyncStorage.setItem(KEY, JSON.stringify(s)).catch(() => {});

/** Ask GitHub for the latest release. Returns it only if it is newer than this app. Throws if offline. */
export async function fetchUpdate(): Promise<Update | null> {
  const res = await fetch(LATEST, { headers: { Accept: 'application/vnd.github+json' } });
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  const r = (await res.json()) as {
    tag_name: string;
    name?: string;
    body?: string;
    html_url: string;
    draft?: boolean;
    prerelease?: boolean;
    assets?: { name: string; browser_download_url: string }[];
  };
  const version = r.tag_name.replace(/^v/i, '');
  if (r.draft || r.prerelease || !newer(version, appVersion)) return null;
  const ext = Platform.OS === 'android' ? '.apk' : Platform.OS === 'ios' ? '.ipa' : null;
  const asset = ext ? r.assets?.find((a) => a.name.toLowerCase().endsWith(ext)) : undefined;
  return { version, name: r.name || `Odo ${version}`, notes: (r.body ?? '').trim(), url: asset?.browser_download_url ?? r.html_url };
}

/** The launch check: at most every 12 hours, quiet on errors, and silent for a version the user skipped. */
export async function checkOnLaunch(): Promise<Update | null> {
  if (Platform.OS === 'web' || __DEV__) return null;
  const saved = await load();
  if (Date.now() - saved.checkedAt < EVERY_MS) return null;
  try {
    const u = await fetchUpdate();
    await save({ ...saved, checkedAt: Date.now() });
    return u && u.version !== saved.skipped ? u : null;
  } catch {
    return null;
  }
}

export async function skipVersion(version: string) {
  await save({ ...(await load()), skipped: version });
}

export const openUpdate = (u: Update) => Linking.openURL(u.url);

/** Release notes are Markdown: keep what changed (bullets and sentences), stop at the Download section. */
export function shortNotes(md: string, max = 6) {
  const out: string[] = [];
  for (const raw of md.split('\n')) {
    const l = raw.trim();
    if (/^#+\s*(download|checksum|privacy)/i.test(l)) break;
    if (!l || l.startsWith('#') || l.startsWith('|')) continue;
    out.push(l.replace(/\*\*/g, '').replace(/^[-*]\s+/, '• '));
    if (out.length >= max) break;
  }
  return out.join('\n');
}

/** Offer an update: Download opens the file; on launch the user can also skip this version. */
export function promptUpdate(u: Update, fromLaunch: boolean) {
  const howTo =
    Platform.OS === 'android'
      ? t('Open the downloaded file to install it over this version. Your data stays.')
      : t('Install it with AltStore or Sideloadly over this version. Your data stays.');
  const notes = shortNotes(u.notes);
  Alert.alert(t('Odo {v} is available', { v: u.version }), `${notes ? notes + '\n\n' : ''}${howTo}`, [
    ...(fromLaunch ? [{ text: t('Skip this version'), style: 'destructive' as const, onPress: () => void skipVersion(u.version) }] : []),
    { text: t('Later'), style: 'cancel' },
    { text: t('Download'), onPress: () => void openUpdate(u) },
  ]);
}
