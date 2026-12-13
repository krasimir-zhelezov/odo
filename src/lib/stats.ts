import type { FuelEntry, MileageEntry, PartEntry, TrackPoint } from './types';

export interface Reading {
  date: string;
  km: number;
}

/** All odometer readings (mileage log, fuel-ups, part changes), oldest first, one per day (max). */
export function odometerSeries(mileage: MileageEntry[], fuel: FuelEntry[], parts: PartEntry[]): Reading[] {
  const byDay = new Map<string, number>();
  for (const r of [...mileage, ...fuel, ...parts]) {
    if (!r.km) continue;
    const day = r.date.slice(0, 10);
    byDay.set(day, Math.max(byDay.get(day) ?? 0, r.km));
  }
  return [...byDay.entries()].map(([date, km]) => ({ date, km })).sort((a, b) => a.date.localeCompare(b.date));
}

export function currentOdometer(series: Reading[]) {
  return series.reduce((m, r) => Math.max(m, r.km), 0);
}

/** Average km driven per day over the last ~90 days of readings. */
export function kmPerDay(series: Reading[]) {
  if (series.length < 2) return 0;
  const last = series[series.length - 1];
  const cutoff = new Date(new Date(last.date).getTime() - 90 * 864e5).toISOString().slice(0, 10);
  const first = series.find((r) => r.date >= cutoff) ?? series[0];
  const days = (new Date(last.date).getTime() - new Date(first.date).getTime()) / 864e5;
  return days > 0 ? (last.km - first.km) / days : 0;
}

export interface FuelRow extends FuelEntry {
  distance?: number; // km since previous fill-up
  consumption?: number; // L/100km, only for full-tank fills with a previous full fill
}

/**
 * Consumption uses the "full-to-full" method: liters added between two full tanks
 * (including partial fills in between) divided by distance between them.
 */
export function fuelRows(fuel: FuelEntry[]): FuelRow[] {
  const asc = [...fuel].sort((a, b) => a.km - b.km || a.date.localeCompare(b.date));
  const rows: FuelRow[] = [];
  let lastFullIdx = -1;
  asc.forEach((f, i) => {
    const row: FuelRow = { ...f };
    if (i > 0) row.distance = f.km - asc[i - 1].km;
    if (f.fullTank) {
      if (lastFullIdx >= 0) {
        const liters = asc.slice(lastFullIdx + 1, i + 1).reduce((s, x) => s + x.liters, 0);
        const dist = f.km - asc[lastFullIdx].km;
        if (dist > 0) row.consumption = (liters / dist) * 100;
      }
      lastFullIdx = i;
    }
    rows.push(row);
  });
  return rows.reverse();
}

export function fuelSummary(rows: FuelRow[]) {
  const withC = rows.filter((r) => r.consumption);
  const totalLiters = rows.reduce((s, r) => s + r.liters, 0);
  const totalCost = rows.reduce((s, r) => s + r.total, 0);
  const kms = rows.length > 1 ? Math.max(...rows.map((r) => r.km)) - Math.min(...rows.map((r) => r.km)) : 0;
  const avgConsumption = withC.length
    ? withC.reduce((s, r) => s + (r.consumption ?? 0) * (r.distance ?? 1), 0) / withC.reduce((s, r) => s + (r.distance ?? 1), 0)
    : undefined;
  return {
    totalLiters,
    totalCost,
    avgConsumption,
    avgPrice: totalLiters ? totalCost / totalLiters : 0,
    costPerKm: kms ? totalCost / kms : undefined,
    lastConsumption: withC[0]?.consumption,
  };
}

export function monthKey(date: string) {
  return date.slice(0, 7);
}

/** Sum of a value per month for the last `months` months (oldest first). */
export function monthlyTotals<T extends { date: string }>(items: T[], value: (t: T) => number, months = 6) {
  const now = new Date();
  const keys: string[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  const sums = new Map(keys.map((k) => [k, 0]));
  for (const it of items) {
    const k = monthKey(it.date);
    if (sums.has(k)) sums.set(k, (sums.get(k) ?? 0) + value(it));
  }
  return keys.map((k) => ({ key: k, value: sums.get(k) ?? 0 }));
}

export function upcomingService(parts: PartEntry[], odo: number) {
  // Most recent entry per (category + name) that has an interval.
  const latest = new Map<string, PartEntry>();
  for (const p of [...parts].sort((a, b) => a.km - b.km)) {
    latest.set(`${p.category}|${p.name.toLowerCase()}`, p);
  }
  return [...latest.values()]
    .filter((p) => p.nextServiceKm)
    .map((p) => {
      const dueKm = p.km + (p.nextServiceKm ?? 0);
      return { part: p, dueKm, remaining: dueKm - odo, progress: Math.min(1, Math.max(0, (odo - p.km) / (p.nextServiceKm ?? 1))) };
    })
    .sort((a, b) => a.remaining - b.remaining);
}

// ---------- GPS math ----------

export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export function journeyStats(points: TrackPoint[], startedAt: number, endedAt: number) {
  let distanceKm = 0;
  let movingMs = 0;
  let maxKmh = 0;
  for (let i = 1; i < points.length; i++) {
    const d = haversineKm(points[i - 1], points[i]);
    const dt = points[i].t - points[i - 1].t;
    distanceKm += d;
    const segKmh = dt > 0 ? d / (dt / 3600000) : 0;
    if (segKmh > 3 || points[i].speed > 3) movingMs += dt;
  }
  for (const p of points) maxKmh = Math.max(maxKmh, p.speed);
  const durationMs = Math.max(0, endedAt - startedAt);
  return {
    distanceKm,
    durationMs,
    movingMs,
    maxKmh,
    avgKmh: durationMs ? distanceKm / (durationMs / 3600000) : 0,
    movingAvgKmh: movingMs ? distanceKm / (movingMs / 3600000) : 0,
  };
}
