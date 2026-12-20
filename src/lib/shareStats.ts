import { fuelRows, fuelSummary, haversineKm, odometerSeries } from './stats';
import type { FuelEntry, Journey, MileageEntry, PartEntry, TrackPoint } from './types';

/**
 * Drop the first and last stretch of a route so a shared picture doesn't show where you live
 * or work. Short routes keep at least their middle part.
 */
export function trimEnds(points: TrackPoint[], km = 0.3): TrackPoint[] {
  if (points.length < 3) return points;
  const cut = (list: TrackPoint[]) => {
    let d = 0;
    for (let i = 1; i < list.length; i++) {
      d += haversineKm(list[i - 1], list[i]);
      if (d >= km) return i;
    }
    return list.length;
  };
  const a = cut(points);
  const b = points.length - cut([...points].reverse());
  if (b - a >= 2) return points.slice(a, b);
  // Too short to cut 300 m off each end: keep the middle third.
  const third = Math.floor(points.length / 3);
  return points.slice(third, Math.max(third + 2, points.length - third));
}

/** Fit lat/lng points into a w×h box (keeping the shape), returning x/y pairs. */
export function project(points: { lat: number; lng: number }[], w: number, h: number, pad: number) {
  if (!points.length) return [];
  const lat0 = (points.reduce((s, p) => s + p.lat, 0) / points.length) * (Math.PI / 180);
  const k = Math.cos(lat0);
  const xs = points.map((p) => p.lng * k);
  const ys = points.map((p) => -p.lat);
  const minX = Math.min(...xs),
    maxX = Math.max(...xs),
    minY = Math.min(...ys),
    maxY = Math.max(...ys);
  const spanX = maxX - minX || 1e-6,
    spanY = maxY - minY || 1e-6;
  const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanY);
  const offX = (w - spanX * scale) / 2,
    offY = (h - spanY * scale) / 2;
  return xs.map((x, i) => [offX + (x - minX) * scale, offY + (ys[i] - minY) * scale] as [number, number]);
}

export type Period = 'month' | 'year';

export interface Recap {
  /** First day of the period, YYYY-MM-DD. */
  start: string;
  period: Period;
  /** From odometer readings when there are enough, otherwise the recorded journeys. */
  distanceKm: number;
  journeys: number;
  journeyKm: number;
  longestKm: number;
  topKmh: number;
  fuelCost: number;
  fuelLiters: number;
  avgConsumption?: number;
}

export function recapFor(
  period: Period,
  { mileage, fuel, parts, journeys }: { mileage: MileageEntry[]; fuel: FuelEntry[]; parts: PartEntry[]; journeys: Journey[] },
  mainFuel: 'lpg' | 'petrol',
  now = new Date(),
): Recap {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const start = period === 'month' ? `${y}-${m}-01` : `${y}-01-01`;
  const prefix = period === 'month' ? `${y}-${m}` : `${y}`;
  const inPeriod = (date: string) => date.startsWith(prefix);
  const localDay = (ms: number) => {
    const d = new Date(ms);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  const trips = journeys.filter((j) => inPeriod(localDay(j.startedAt)));
  const journeyKm = trips.reduce((s, j) => s + j.distanceKm, 0);

  // Odometer: the highest reading in the period minus the last one before it.
  const series = odometerSeries(mileage, fuel, parts);
  const within = series.filter((r) => inPeriod(r.date));
  const before = [...series].reverse().find((r) => r.date < start);
  let distanceKm = 0;
  if (within.length && (before || within.length > 1)) {
    distanceKm = Math.max(...within.map((r) => r.km)) - (before?.km ?? Math.min(...within.map((r) => r.km)));
  }
  if (distanceKm <= 0) distanceKm = journeyKm;

  const rows = fuelRows(fuel, mainFuel).filter((r) => inPeriod(r.date));
  const summary = fuelSummary(rows.filter((r) => r.tank === mainFuel));
  return {
    start,
    period,
    distanceKm,
    journeys: trips.length,
    journeyKm,
    longestKm: Math.max(0, ...trips.map((j) => j.distanceKm)),
    topKmh: Math.max(0, ...trips.map((j) => j.maxKmh)),
    fuelCost: rows.reduce((s, r) => s + r.total, 0),
    fuelLiters: rows.reduce((s, r) => s + r.liters, 0),
    avgConsumption: summary.avgConsumption,
  };
}
