import type { Journey } from './types';

export interface LatLng {
  lat: number;
  lng: number;
}

/** A stretch of road drawn in one color: `level` 0 (driven once) … HEAT_COLORS.length - 1 (driven most). */
export interface HeatRun {
  coords: LatLng[];
  level: number;
}

export interface Heat {
  runs: HeatRun[];
  /** Every drawn point, for fitting the map to the data. */
  points: LatLng[];
  /** Most journeys over any one stretch of road. */
  max: number;
  /** Length of distinct road driven, in km. */
  roadKm: number;
}

/** Cold → hot: blue, violet, pink-red, orange, yellow. */
export const HEAT_COLORS = ['#3B82F6', '#8B5CF6', '#EC4899', '#F97316', '#FACC15'];

const STEP_M = 15; // resample spacing along a route
const CELL_M = 25; // grid size used to decide "same road"
const GAP_M = 2000; // a jump bigger than this is a GPS gap, not a road

/**
 * Level 0…n-1 for a pass count, on a log scale between 1 and the busiest road,
 * so a few daily commutes don't wash every other road out to "once".
 */
export function heatLevel(count: number, max: number) {
  const n = HEAT_COLORS.length;
  if (max <= 1 || count <= 1) return 0;
  return Math.min(n - 1, Math.max(1, Math.floor((Math.log(count) / Math.log(max)) * n)));
}

/**
 * Turns journeys into colored road stretches showing how often each road was driven.
 * A journey counts once per road however many points it has there, so a long stop doesn't make a road "hot".
 * Neighbouring grid cells are counted too, so GPS drift between trips still lands on the same road.
 */
export function buildHeat(journeys: Journey[]): Heat {
  const all = journeys.filter((j) => j.points.length > 1);
  if (!all.length) return { runs: [], points: [], max: 0, roadKm: 0 };

  // Local flat projection in metres around the first point; accurate enough at city/country scale.
  const lat0 = all[0].points[0].lat;
  const mLat = 111_320;
  const mLng = 111_320 * Math.cos((lat0 * Math.PI) / 180);
  const cellOf = (p: LatLng) => [Math.round((p.lng * mLng) / CELL_M), Math.round((p.lat * mLat) / CELL_M)] as const;
  const key = (x: number, y: number) => `${x},${y}`;

  // 1. Resample every journey evenly, split at GPS gaps.
  const paths: LatLng[][][] = all.map((j) => {
    const parts: LatLng[][] = [];
    let cur: LatLng[] = [j.points[0]];
    for (let i = 1; i < j.points.length; i++) {
      const a = j.points[i - 1];
      const b = j.points[i];
      const dx = (b.lng - a.lng) * mLng;
      const dy = (b.lat - a.lat) * mLat;
      const d = Math.hypot(dx, dy);
      if (d > GAP_M || b.resume) {
        if (cur.length > 1) parts.push(cur);
        cur = [b];
        continue;
      }
      const n = Math.floor(d / STEP_M);
      for (let k = 1; k <= n; k++) cur.push({ lat: a.lat + ((b.lat - a.lat) * k * STEP_M) / d, lng: a.lng + ((b.lng - a.lng) * k * STEP_M) / d });
      if (d - n * STEP_M > 1) cur.push({ lat: b.lat, lng: b.lng });
    }
    if (cur.length > 1) parts.push(cur);
    return parts;
  });

  // 2. Count how many journeys touched each cell (and its neighbours).
  //    Along the way, measure distinct road: resampled steps no earlier journey came near.
  const counts = new Map<string, number>();
  let newSteps = 0;
  for (const parts of paths) {
    const seen = new Set<string>();
    for (const part of parts)
      for (let i = 0; i < part.length; i++) {
        const [cx, cy] = cellOf(part[i]);
        if (i > 0 && !counts.has(key(cx, cy))) newSteps++;
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) seen.add(key(cx + dx, cy + dy));
      }
    for (const k of seen) counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const countAt = (p: LatLng) => {
    const [x, y] = cellOf(p);
    return counts.get(key(x, y)) ?? 1;
  };
  let max = 1;
  for (const parts of paths) for (const part of parts) for (const p of part) max = Math.max(max, countAt(p));

  // 3. Cut each route into same-level runs, drawing each road stretch only once.
  const drawn = new Set<string>();
  const runs: HeatRun[] = [];
  const points: LatLng[] = [];
  for (const parts of paths)
    for (const part of parts) {
      let run: HeatRun | null = null;
      for (let i = 1; i < part.length; i++) {
        const a = part[i - 1];
        const b = part[i];
        const ca = cellOf(a);
        const cb = cellOf(b);
        const ka = key(ca[0], ca[1]);
        const kb = key(cb[0], cb[1]);
        const seg = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
        if (ka === kb || drawn.has(seg)) {
          // Same cell (keep the line continuous) or already drawn by another trip (skip it).
          if (ka !== kb) run = null;
          else if (run) run.coords.push(b);
          continue;
        }
        drawn.add(seg);
        const level = heatLevel(Math.min(countAt(a), countAt(b)), max);
        if (!run || run.level !== level) {
          run = { coords: [a], level };
          runs.push(run);
          points.push(a);
        }
        run.coords.push(b);
        points.push(b);
      }
    }

  runs.sort((x, y) => x.level - y.level); // hottest roads on top
  return { runs: runs.filter((r) => r.coords.length > 1), points, max, roadKm: (newSteps * STEP_M) / 1000 };
}
