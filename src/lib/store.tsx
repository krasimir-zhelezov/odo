import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Car, Data, FuelEntry, Journey, MileageEntry, PartEntry, Reminder, Settings } from './types';

// Everything lives on the device: AsyncStorage maps to native storage on iOS/Android
// and to localStorage on the web. Nothing is sent to a server.
const KEY = 'garage:data:v1';

export const emptyData = (): Data => ({
  version: 1,
  cars: [],
  mileage: [],
  parts: [],
  fuel: [],
  journeys: [],
  reminders: [],
  settings: { currency: '€' },
});

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

type Collection = 'cars' | 'mileage' | 'parts' | 'fuel' | 'journeys' | 'reminders';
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

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (raw) setData({ ...emptyData(), ...JSON.parse(raw) });
      })
      .catch(() => {})
      .finally(() => {
        loaded.current = true;
        setReady(true);
      });
  }, []);

  // Persist on every change (debounced) once the initial load finished.
  useEffect(() => {
    if (!loaded.current) return;
    const t = setTimeout(() => AsyncStorage.setItem(KEY, JSON.stringify(data)).catch(() => {}), 150);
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
    };
  }, [data, carId]);
}
