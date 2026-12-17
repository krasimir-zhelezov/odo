import type { TrackPoint } from '@/lib/types';

/** Speed → color ramp (green slow → yellow → orange → red fast), relative to the trip's top speed. */
export function speedColor(kmh: number, max: number) {
  const r = max > 0 ? Math.min(1, kmh / Math.max(max, 30)) : 0;
  const stops = [
    [0, [52, 199, 89]],
    [0.5, [255, 204, 0]],
    [0.75, [255, 149, 0]],
    [1, [255, 59, 48]],
  ] as const;
  for (let i = 1; i < stops.length; i++) {
    const [p1, c1] = stops[i];
    const [p0, c0] = stops[i - 1];
    if (r <= p1) {
      const k = (r - p0) / (p1 - p0);
      const mix = c0.map((v, j) => Math.round(v + (c1[j] - v) * k));
      return `rgb(${mix[0]},${mix[1]},${mix[2]})`;
    }
  }
  return 'rgb(255,59,48)';
}

/** Reduce point count for drawing (keeps first/last). */
export function thin(points: TrackPoint[], max = 600) {
  if (points.length <= max) return points;
  const step = points.length / max;
  const out: TrackPoint[] = [];
  for (let i = 0; i < max; i++) out.push(points[Math.floor(i * step)]);
  out.push(points[points.length - 1]);
  return out;
}

export interface RouteMapProps {
  points: TrackPoint[];
  height?: number;
  live?: boolean;
  maxKmh?: number;
}

// --- OpenStreetMap tile view (web and Android) ---
export const TILE = 256;
const project = (lat: number, lng: number, z: number) => {
  const s = TILE * 2 ** z;
  const sin = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180);
  return { x: ((lng + 180) / 360) * s, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * s };
};

/** Tiles covering a w×height box fitted to `pts` (or centered on the last point when live), and a lat/lng → screen-pixel projector. */
export function fitTiles(pts: { lat: number; lng: number }[], w: number, height: number, live?: boolean) {
  if (!w || !pts.length) return null;
  const pad = 36;
  let z = 15;
  let cx: number, cy: number;
  if (live || pts.length === 1) {
    const last = pts[pts.length - 1];
    const p = project(last.lat, last.lng, z);
    cx = p.x;
    cy = p.y;
  } else {
    let n = -90, s = 90, e = -180, wst = 180;
    for (const p of pts) {
      if (p.lat > n) n = p.lat;
      if (p.lat < s) s = p.lat;
      if (p.lng > e) e = p.lng;
      if (p.lng < wst) wst = p.lng;
    }
    for (z = 17; z > 2; z--) {
      const a = project(n, wst, z);
      const b = project(s, e, z);
      if (b.x - a.x <= w - pad * 2 && b.y - a.y <= height - pad * 2) break;
    }
    const a = project(n, wst, z);
    const b = project(s, e, z);
    cx = (a.x + b.x) / 2;
    cy = (a.y + b.y) / 2;
  }
  const ox = cx - w / 2;
  const oy = cy - height / 2;
  const tiles: { key: string; url: string; left: number; top: number }[] = [];
  const n = 2 ** z;
  for (let tx = Math.floor(ox / TILE); tx <= Math.floor((ox + w) / TILE); tx++) {
    for (let ty = Math.floor(oy / TILE); ty <= Math.floor((oy + height) / TILE); ty++) {
      if (ty < 0 || ty >= n) continue;
      const wx = ((tx % n) + n) % n;
      tiles.push({ key: `${z}/${tx}/${ty}`, url: `https://tile.openstreetmap.org/${z}/${wx}/${ty}.png`, left: tx * TILE - ox, top: ty * TILE - oy });
    }
  }
  const toXY = (p: { lat: number; lng: number }) => {
    const q = project(p.lat, p.lng, z);
    return [q.x - ox, q.y - oy] as const;
  };
  return { tiles, toXY };
}

/** Tiles to draw and the route in screen pixels, for a w×height box fitted to the route (or centered on the last point when live). */
export function tileView(pts: TrackPoint[], w: number, height: number, live?: boolean) {
  const fit = fitTiles(pts, w, height, live);
  if (!fit) return null;
  return { tiles: fit.tiles, xy: pts.map(fit.toXY) };
}
