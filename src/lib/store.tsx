import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Car, Data, FuelEntry, Issue, Journey, MileageEntry, PartEntry, Reminder, Settings } from './types';

// Everything lives on the device: AsyncStorage maps to native storage on iOS/Android
// and to localStorage on the web. Nothing is sent to a server.
const KEY = 'garage:data:v1';
// Journeys hold thousands of GPS points each, so every journey gets its own key and is only
// written when it changes. Saving a reminder or a fill-up then stays a small write, and no
// single value grows past Android's ~2 MB per-item read limit.
const JOURNEYS_KEY = 'garage:journeys:v1'; // list of journey ids
const journeyKey = (id: string) => `garage:journey:${id}`;

/** What is already on disk, so a save only writes what changed. */
interface Saved {
  main?: string;
  journeys: Map<string, Journey>;
}

async function loadData(saved: Saved): Promise<Data | null> {
  const [[, raw], [, idsRaw]] = await AsyncStorage.multiGet([KEY, JOURNEYS_KEY]);
  if (!raw && !idsRaw) return null;
  const base: Partial<Data> = raw ? JSON.parse(raw) : {};
  // Before 1.1.0 journeys were stored inside the main value; the first save moves them out.
  const byId = new Map<string, Journey>((base.journeys ?? []).map((j) => [j.id, j]));
  const ids: string[] = idsRaw ? JSON.parse(idsRaw) : [];
  if (ids.length) {
    for (const [, v] of await AsyncStorage.multiGet(ids.map(journeyKey))) {
      if (!v) continue;
      try {
        const j: Journey = JSON.parse(v);
        byId.set(j.id, j);
        saved.journeys.set(j.id, j);
      } catch {
        // Skip a damaged journey rather than losing everything.
      }
    }
  }
  return { ...emptyData(), ...base, journeys: [...byId.values()] };
}

async function persist(data: Data, saved: Saved) {
  const main = JSON.stringify({ ...data, journeys: [] });
  const sets: [string, string][] = [];
  if (main !== saved.main) sets.push([KEY, main]);

  const current = new Map(data.journeys.map((j) => [j.id, j]));
  for (const j of data.journeys) if (saved.journeys.get(j.id) !== j) sets.push([journeyKey(j.id), JSON.stringify(j)]);
  const removed = [...saved.journeys.keys()].filter((id) => !current.has(id));
  const idsChanged = removed.length > 0 || data.journeys.some((j) => !saved.journeys.has(j.id));
  if (idsChanged) sets.push([JOURNEYS_KEY, JSON.stringify([...current.keys()])]);
  if (!sets.length && !removed.length) return;

  // Mark as saved up front so an overlapping save doesn't write the same things again.
  const prev = { main: saved.main, journeys: saved.journeys };
  saved.main = main;
  saved.journeys = current;
  try {
    if (sets.length) await AsyncStorage.multiSet(sets);
    if (removed.length) await AsyncStorage.multiRemove(removed.map(journeyKey));
  } catch {
    // Retry everything that wasn't confirmed on the next change.
    saved.main = undefined;
    saved.journeys = new Map([...prev.journeys].filter(([id, j]) => current.get(id) === j && !sets.some(([k]) => k === journeyKey(id))));
  }
}

export const emptyData = (): Data => ({
  version: 1,
  cars: [],
  mileage: [],
  parts: [],
  fuel: [],
  journeys: [],
  reminders: [],
  issues: [],
  settings: { currency: '€' },
});

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

type Collection = 'cars' | 'mileage' | 'parts' | 'fuel' | 'journeys' | 'reminders' | 'issues';
type ItemOf<C extends Collection> = Data[C][number];

interface Store {
  ready: boolean;
  data: Data;
  activeCar?: Car;
  upsert<C extends Collection>(collection: C, item: ItemOf<C>): void;
  remove(collection: Collection, id: string): void;
  removeCar(id: string): void;
  setSettings(patch: Partial<Settings>): void;
  replaceAll(data: Data): void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<Data>(emptyData);
  const [ready, setReady] = useState(false);
  const loaded = useRef(false);
  const saved = useRef<Saved>({ journeys: new Map() });

  useEffect(() => {
    loadData(saved.current)
      .then((d) => {
        if (d) setData(d);
      })
      .catch(() => {})
      .finally(() => {
        loaded.current = true;
        setReady(true);
      });
  }, []);

  // Persist on every change (debounced, after the screen's close animation) once the initial load finished.
  useEffect(() => {
    if (!loaded.current) return;
    const t = setTimeout(() => persist(data, saved.current).catch(() => {}), 350);
    return () => clearTimeout(t);
  }, [data]);

  const upsert = useCallback(<C extends Collection>(collection: C, item: ItemOf<C>) => {
    setData((d) => {
      const list = d[collection] as ItemOf<C>[];
      const i = list.findIndex((x) => x.id === item.id);
      const next = i >= 0 ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];
      const settings = collection === 'cars' && !d.settings.activeCarId ? { ...d.settings, activeCarId: item.id } : d.settings;
      return { ...d, [collection]: next, settings };
    });
  }, []);

  const remove = useCallback((collection: Collection, id: string) => {
    setData((d) => ({ ...d, [collection]: (d[collection] as { id: string }[]).filter((x) => x.id !== id) }));
  }, []);

  const removeCar = useCallback((id: string) => {
    setData((d) => {
      const cars = d.cars.filter((c) => c.id !== id);
      const keep = <T extends { carId: string }>(l: T[]) => l.filter((x) => x.carId !== id);
      return {
        ...d,
        cars,
        mileage: keep(d.mileage),
        parts: keep(d.parts),
        fuel: keep(d.fuel),
        journeys: keep(d.journeys),
        reminders: keep(d.reminders),
        issues: keep(d.issues ?? []),
        settings: { ...d.settings, activeCarId: d.settings.activeCarId === id ? cars[0]?.id : d.settings.activeCarId },
      };
    });
  }, []);

  const setSettings = useCallback((patch: Partial<Settings>) => {
    setData((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
  }, []);

  const replaceAll = useCallback((next: Data) => setData({ ...emptyData(), ...next }), []);

  const activeCar = data.cars.find((c) => c.id === data.settings.activeCarId) ?? data.cars[0];

  const value = useMemo(
    () => ({ ready, data, activeCar, upsert, remove, removeCar, setSettings, replaceAll }),
    [ready, data, activeCar, upsert, remove, removeCar, setSettings, replaceAll],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** The chosen appearance; safe to call outside the provider (falls back to the system setting). */
export function useAppearance() {
  return useContext(Ctx)?.data.settings.appearance ?? 'system';
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside StoreProvider');
  return s;
}

const URGENCY_RANK = { stop: 0, soon: 1, watch: 2 } as const;

/** Open before closed; open problems by urgency, then upgrades; newest first within each. Closed: most recently closed first. */
export function issueOrder(a: Issue, b: Issue) {
  if (!a.closedAt !== !b.closedAt) return a.closedAt ? 1 : -1;
  if (a.closedAt && b.closedAt) return b.closedAt.localeCompare(a.closedAt);
  const rank = (i: Issue) => (i.kind === 'problem' ? URGENCY_RANK[i.urgency ?? 'watch'] : 3);
  return rank(a) - rank(b) || b.date.localeCompare(a.date);
}

/** Entries for one car, newest first. */
export function useCarData(carId?: string) {
  const { data } = useStore();
  return useMemo(() => {
    const byCar = <T extends { carId: string }>(l: T[]) => l.filter((x) => x.carId === carId);
    const desc = <T extends { date: string; km: number }>(l: T[]) =>
      [...l].sort((a, b) => b.date.localeCompare(a.date) || b.km - a.km);
    return {
      mileage: desc(byCar<MileageEntry>(data.mileage)),
      parts: desc(byCar<PartEntry>(data.parts)),
      fuel: desc(byCar<FuelEntry>(data.fuel)),
      journeys: byCar<Journey>(data.journeys).sort((a, b) => b.startedAt - a.startedAt),
      reminders: byCar<Reminder>(data.reminders ?? []).sort((a, b) => a.expiresAt.localeCompare(b.expiresAt)),
      issues: byCar<Issue>(data.issues ?? []).sort(issueOrder),
    };
  }, [data, carId]);
}
