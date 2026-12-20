import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { t } from './i18n';
import { haversineKm, journeyStats } from './stats';
import type { TrackPoint } from './types';

/**
 * Automatic drive detection (optional, off by default).
 *
 * To save battery the GPS is off while the phone sits still. A geofence around where it last
 * stopped wakes Odo when the phone leaves it; GPS then runs until Odo knows whether this is a
 * drive. A drive ends after a few minutes standing still and is kept as a "detected drive".
 * The next time the app opens it asks whether you were driving, and in which car. Odo can't
 * tell a car from a bus or a train, so nothing is saved until you say so.
 */
const FENCE_TASK = 'odo-auto-fence';
const MOVE_TASK = 'odo-auto-move';
const STATE_KEY = 'garage:autoDrive';
const PENDING_KEY = 'garage:autoDrive:pending';

/** How far you go from where the phone stood before GPS turns on. */
const FENCE_RADIUS_M = 200;
/** A drive needs this speed, held for DRIVE_CONFIRM_MS, so walking or cycling doesn't count. */
const DRIVE_KMH = 25;
const DRIVE_CONFIRM_MS = 45_000;
/** Below this you're standing still (traffic lights, queues and parking included). */
const STILL_KMH = 6;
/** Standing still this long ends the drive. */
const END_AFTER_MS = 4 * 60_000;
/** Out of the geofence but not driving after this long: walking, so stand down. */
const GIVE_UP_MS = 6 * 60_000;
/** Shorter drives are dropped. */
const MIN_KM = 1;

type Phase = 'off' | 'parked' | 'watching' | 'driving' | 'manual';

interface State {
  phase: Phase;
  /** Where the phone stood still last: the geofence centre, and where the next drive starts. */
  parked?: TrackPoint;
  /** Points since leaving the geofence. */
  points: TrackPoint[];
  /** When GPS turned on for this check. */
  since?: number;
  /** First of the current run of fixes at driving speed. */
  fastSince?: number;
  /** Last fix at more than walking pace. */
  movingAt?: number;
}

export interface DetectedDrive {
  id: string;
  startedAt: number;
  endedAt: number;
  points: TrackPoint[];
  distanceKm: number;
}

const blank = (): State => ({ phase: 'off', points: [] });

async function load(): Promise<State> {
  try {
    const raw = await AsyncStorage.getItem(STATE_KEY);
    return raw ? { ...blank(), ...JSON.parse(raw) } : blank();
  } catch {
    return blank();
  }
}
const save = (s: State) => AsyncStorage.setItem(STATE_KEY, JSON.stringify(s)).catch(() => {});

export async function pendingDrives(): Promise<DetectedDrive[]> {
  try {
    const raw = await AsyncStorage.getItem(PENDING_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

/** Forget a detected drive once it has been saved as a journey or discarded. */
export async function dropPending(id: string) {
  const list = (await pendingDrives()).filter((d) => d.id !== id);
  await AsyncStorage.setItem(PENDING_KEY, JSON.stringify(list)).catch(() => {});
}

async function addPending(points: TrackPoint[], endedAt: number) {
  if (points.length < 2) return;
  const startedAt = points[0].t;
  const { distanceKm } = journeyStats(points, startedAt, endedAt);
  if (distanceKm < MIN_KM) return;
  const list = await pendingDrives();
  list.push({ id: startedAt.toString(36), startedAt, endedAt, points, distanceKm });
  await AsyncStorage.setItem(PENDING_KEY, JSON.stringify(list.slice(-20))).catch(() => {});
}

const toPoint = (l: Location.LocationObject): TrackPoint => ({
  lat: l.coords.latitude,
  lng: l.coords.longitude,
  t: l.timestamp,
  speed: Math.round(Math.max(0, (l.coords.speed ?? 0) * 3.6) * 10) / 10,
});

// ---------- Turning the location sources on and off ----------

async function stopMove() {
  try {
    if (await Location.hasStartedLocationUpdatesAsync(MOVE_TASK)) await Location.stopLocationUpdatesAsync(MOVE_TASK);
  } catch {}
}

async function stopFence() {
  try {
    if (await Location.hasStartedGeofencingAsync(FENCE_TASK)) await Location.stopGeofencingAsync(FENCE_TASK);
  } catch {}
}

function startMove() {
  return Location.startLocationUpdatesAsync(MOVE_TASK, {
    accuracy: Location.Accuracy.High,
    // Regular fixes even when standing still, so Odo notices the drive has ended.
    distanceInterval: 0,
    timeInterval: 4000,
    activityType: Location.ActivityType.AutomotiveNavigation,
    pausesUpdatesAutomatically: false,
    showsBackgroundLocationIndicator: false,
    foregroundService: {
      notificationTitle: t('Checking for a drive'),
      notificationBody: t('Odo turns GPS off again once you stop.'),
      notificationColor: '#007AFF',
    },
  });
}

/** Stand down: GPS off, geofence around where the phone is now. */
async function park(s: State, at?: TrackPoint) {
  await stopMove();
  await stopFence();
  s.phase = 'parked';
  s.points = [];
  s.since = s.fastSince = s.movingAt = undefined;
  if (at) s.parked = at;
  if (s.parked) {
    try {
      await Location.startGeofencingAsync(FENCE_TASK, [
        { identifier: 'parked', latitude: s.parked.lat, longitude: s.parked.lng, radius: FENCE_RADIUS_M, notifyOnEnter: false, notifyOnExit: true },
      ]);
    } catch {}
  }
  await save(s);
}

/** Left the geofence (or no idea where we are): GPS on to see whether this is a drive. */
async function watch(s: State) {
  s.phase = 'watching';
  s.points = [];
  s.since = Date.now();
  s.fastSince = s.movingAt = undefined;
  await save(s);
  try {
    await startMove();
  } catch {
    await park(s);
  }
}

/** End a drive at the last moment it was moving and keep it for the user to confirm. */
async function finish(s: State) {
  const end = s.movingAt ?? s.points[s.points.length - 1]?.t ?? Date.now();
  const keep = s.points.filter((p) => p.t <= end);
  // The geofence wakes Odo a little after you set off: start the route where the car stood.
  if (s.parked && s.since && keep.length && s.since < keep[0].t) keep.unshift({ lat: s.parked.lat, lng: s.parked.lng, t: s.since, speed: 0 });
  const last = s.points[s.points.length - 1];
  if (s.phase === 'driving') await addPending(keep, end);
  await park(s, last);
}

/** Feed new fixes through the detector. */
async function onFixes(locs: Location.LocationObject[]) {
  const s = await load();
  if (s.phase !== 'watching' && s.phase !== 'driving') return;
  for (const l of locs) {
    if (l.coords.accuracy != null && l.coords.accuracy > 50) continue;
    const p = toPoint(l);
    const prev = s.points[s.points.length - 1];
    if (prev) {
      const dt = (p.t - prev.t) / 3600000;
      if (dt <= 0) continue;
      const implied = haversineKm(prev, p) / dt;
      if (implied > 320) continue; // GPS jump
      if (l.coords.speed == null || l.coords.speed < 0) p.speed = Math.round(implied * 10) / 10;
      // A gap with no fixes (app killed, GPS lost) after a drive: the drive ended back then.
      if (s.phase === 'driving' && p.t - prev.t > END_AFTER_MS) {
        await finish(s);
        return;
      }
    }
    s.points.push(p);
    if (p.speed >= STILL_KMH) s.movingAt = p.t;
    if (s.phase === 'watching') {
      if (p.speed >= DRIVE_KMH) {
        s.fastSince ??= p.t;
        if (p.t - s.fastSince >= DRIVE_CONFIRM_MS) s.phase = 'driving';
      } else s.fastSince = undefined;
    }
  }
  const now = locs[locs.length - 1]?.timestamp ?? Date.now();
  if (s.phase === 'driving' && now - (s.movingAt ?? now) >= END_AFTER_MS) return finish(s);
  if (s.phase === 'watching' && now - (s.since ?? now) >= GIVE_UP_MS) return park(s, s.points[s.points.length - 1]);
  // While only watching, recent fixes are enough to judge speed.
  if (s.phase === 'watching' && s.points.length > 60) s.points = s.points.slice(-40);
  await save(s);
}

// Defined at module top level so the OS can wake them in the background.
if (Platform.OS !== 'web') {
  TaskManager.defineTask(MOVE_TASK, async ({ data, error }) => {
    if (error) return;
    const { locations } = (data ?? {}) as { locations?: Location.LocationObject[] };
    if (locations?.length) await onFixes(locations);
  });
  TaskManager.defineTask(FENCE_TASK, async ({ data, error }) => {
    if (error) return;
    const { eventType } = (data ?? {}) as { eventType?: Location.GeofencingEventType };
    if (eventType !== Location.GeofencingEventType.Exit) return;
    const s = await load();
    if (s.phase === 'parked') await watch(s);
  });
}

// ---------- Public API ----------

export const autoDriveSupported = Platform.OS !== 'web';

/** Ask for the permissions automatic detection needs. Resolves false if "Always" was refused. */
export async function requestAutoDrivePermission() {
  const fg = await Location.requestForegroundPermissionsAsync();
  if (fg.status !== 'granted') return false;
  try {
    const bg = await Location.requestBackgroundPermissionsAsync();
    return bg.status === 'granted';
  } catch {
    return false;
  }
}

/**
 * Bring detection in line with the setting. Safe to call on every launch: it restarts the
 * geofence if the OS dropped it (after a reboot or an update) and closes a drive left open
 * when the app was killed.
 */
export async function syncAutoDrive(on: boolean) {
  if (!autoDriveSupported) return;
  const s = await load();
  if (!on) {
    await stopMove();
    await stopFence();
    await save(blank());
    return;
  }
  if (s.phase === 'manual') return;
  try {
    const bg = await Location.getBackgroundPermissionsAsync();
    if (bg.status !== 'granted') return;
  } catch {
    return; // Expo Go: no background location
  }
  if (s.phase === 'driving' || s.phase === 'watching') {
    const last = s.points[s.points.length - 1]?.t ?? s.since ?? 0;
    if (Date.now() - last > END_AFTER_MS) return finish(s);
    if (!(await Location.hasStartedLocationUpdatesAsync(MOVE_TASK).catch(() => false))) await startMove().catch(() => park(s));
    return;
  }
  // Off, or parked: find out where the phone is now and fence it.
  const here = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }).catch(() => null);
  if (here) await park(s, { ...toPoint(here), speed: 0 });
  else await watch(s);
}

/** A journey is being recorded by hand: stand detection down so the two don't overlap. */
export async function pauseAutoDrive() {
  if (!autoDriveSupported) return;
  const s = await load();
  if (s.phase === 'off') return;
  await stopMove();
  await stopFence();
  await save({ ...blank(), phase: 'manual', parked: s.parked });
}

/** The hand-recorded journey ended: watch again from where it finished. */
export async function resumeAutoDrive(at?: TrackPoint) {
  if (!autoDriveSupported) return;
  const s = await load();
  if (s.phase !== 'manual') return;
  await park(s, at ? { ...at, speed: 0 } : undefined);
}
