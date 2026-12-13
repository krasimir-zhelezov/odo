import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { haversineKm, journeyStats } from './stats';
import type { Journey, TrackPoint } from './types';
import { t } from './i18n';

/**
 * Journey tracker.
 * - iOS/Android dev/production builds: background location task, keeps recording with the screen off.
 * - Expo Go, web, or when "Always" permission is refused: foreground watcher (keep the app open).
 * Points are buffered in AsyncStorage so a journey survives the app being killed.
 */
export const TASK = 'garage-journey-location';
const KEY = 'garage:activeJourney';

export interface ActiveJourney {
  carId: string;
  startedAt: number;
  points: TrackPoint[];
  mode: 'background' | 'foreground';
}

let active: ActiveJourney | null = null;
let fgSub: Location.LocationSubscription | null = null;
let webWatch: number | null = null;
const listeners = new Set<(j: ActiveJourney | null) => void>();
let persistTimer: ReturnType<typeof setTimeout> | null = null;

const emit = () => listeners.forEach((l) => l(active ? { ...active } : null));
const persist = () => {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    if (active) AsyncStorage.setItem(KEY, JSON.stringify(active)).catch(() => {});
  }, 2000);
};

function addLocations(locs: { coords: { latitude: number; longitude: number; speed: number | null; accuracy: number | null }; timestamp: number }[]) {
  if (!active) return;
  for (const l of locs) {
    const { latitude: lat, longitude: lng, speed, accuracy } = l.coords;
    if (accuracy != null && accuracy > 60) continue; // too imprecise
    const prev = active.points[active.points.length - 1];
    const t = l.timestamp;
    let kmh = speed != null && speed >= 0 ? speed * 3.6 : 0;
    if (prev) {
      const dt = (t - prev.t) / 3600000;
      if (dt <= 0) continue;
      const d = haversineKm(prev, { lat, lng });
      const implied = d / dt;
      if (implied > 320) continue; // GPS jump
      if (speed == null || speed < 0) kmh = implied;
    }
    active.points.push({ lat, lng, t, speed: Math.round(kmh * 10) / 10 });
  }
  persist();
  emit();
}

// Must be defined at module top level so the OS can wake it in the background.
if (Platform.OS !== 'web') {
  TaskManager.defineTask(TASK, async ({ data, error }) => {
    if (error) return;
    const { locations } = (data ?? {}) as { locations?: Location.LocationObject[] };
    if (!locations?.length) return;
    if (!active) {
      const raw = await AsyncStorage.getItem(KEY);
      if (raw) active = JSON.parse(raw);
    }
    if (!active) return; // journey already stopped
    addLocations(locations);
    // Write immediately: in the background the JS runtime may be suspended before the debounce fires.
    await AsyncStorage.setItem(KEY, JSON.stringify(active)).catch(() => {});
  });
}

export async function restoreActive() {
  const raw = await AsyncStorage.getItem(KEY).catch(() => null);
  if (!raw) return null;
  active = JSON.parse(raw);
  if (active && active.mode === 'foreground') {
    // Foreground watchers die with the app; restart it.
    await startForeground().catch(() => {});
  }
  emit();
  return active;
}

async function startForeground() {
  if (Platform.OS === 'web') {
    // Use the browser API directly so we get continuous updates with high accuracy.
    if (!('geolocation' in navigator)) throw new Error('Geolocation is not available in this browser.');
    webWatch = navigator.geolocation.watchPosition(
      (p) =>
        addLocations([
          { coords: { latitude: p.coords.latitude, longitude: p.coords.longitude, speed: p.coords.speed, accuracy: p.coords.accuracy }, timestamp: p.timestamp },
        ]),
      () => {},
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 },
    );
    return;
  }
  fgSub = await Location.watchPositionAsync(
    { accuracy: Location.Accuracy.BestForNavigation, distanceInterval: 5, timeInterval: 1000 },
    (loc) => addLocations([loc]),
  );
}

export async function startJourney(carId: string): Promise<{ mode: ActiveJourney['mode'] }> {
  if (active) return { mode: active.mode };
  const fg = await Location.requestForegroundPermissionsAsync();
  if (fg.status !== 'granted') throw new Error('Location permission is needed to record a journey.');

  let mode: ActiveJourney['mode'] = 'foreground';
  active = { carId, startedAt: Date.now(), points: [], mode };

  if (Platform.OS !== 'web') {
    try {
      const bg = await Location.requestBackgroundPermissionsAsync();
      if (bg.status === 'granted') {
        await Location.startLocationUpdatesAsync(TASK, {
          accuracy: Location.Accuracy.BestForNavigation,
          distanceInterval: 5,
          timeInterval: 1000,
          activityType: Location.ActivityType.AutomotiveNavigation,
          pausesUpdatesAutomatically: false,
          showsBackgroundLocationIndicator: true,
          foregroundService: {
            notificationTitle: 'Recording journey',
            notificationBody: t('Odo is logging your route.'),
            notificationColor: '#007AFF',
          },
        });
        mode = 'background';
      }
    } catch {
      // Expo Go or missing native config → fall back to foreground tracking.
      mode = 'foreground';
    }
  }
  active.mode = mode;
  if (mode === 'foreground') await startForeground();
  await AsyncStorage.setItem(KEY, JSON.stringify(active));
  emit();
  return { mode };
}

export async function stopJourney(): Promise<Journey | null> {
  if (!active) {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) active = JSON.parse(raw);
  }
  if (!active) return null;
  if (Platform.OS !== 'web') {
    try {
      if (await Location.hasStartedLocationUpdatesAsync(TASK)) await Location.stopLocationUpdatesAsync(TASK);
    } catch {}
  }
  fgSub?.remove();
  fgSub = null;
  if (webWatch != null) navigator.geolocation.clearWatch(webWatch);
  webWatch = null;

  const endedAt = Date.now();
  const j = active;
  const stats = journeyStats(j.points, j.startedAt, endedAt);
  active = null;
  await AsyncStorage.removeItem(KEY);
  emit();
  return {
    id: j.startedAt.toString(36),
    carId: j.carId,
    startedAt: j.startedAt,
    endedAt,
    points: j.points,
    ...stats,
  };
}

/** Discard the running journey without saving. */
export async function cancelJourney() {
  await stopJourney();
}

export function useActiveJourney() {
  const [state, setState] = useState<ActiveJourney | null>(active ? { ...active } : null);
  useEffect(() => {
    listeners.add(setState);
    setState(active ? { ...active } : null);
    return () => {
      listeners.delete(setState);
    };
  }, []);
  return state;
}

/** Re-render every second while a journey is active (for the live timer). */
export function useTicker(on: boolean) {
  const [, setN] = useState(0);
  useEffect(() => {
    if (!on) return;
    const id = setInterval(() => setN((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [on]);
}
