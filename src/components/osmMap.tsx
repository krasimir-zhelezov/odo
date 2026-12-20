import type { InitialViewState, LngLat, LngLatBounds } from '@maplibre/maplibre-react-native';
import React from 'react';
import { Text } from 'react-native';

// Shared pieces for the Android maps. MapLibre draws OpenStreetMap tiles natively, so the map
// pans and zooms like any other map, with no Google account or API key. As before, only map
// images are downloaded; routes are drawn on the phone and never uploaded.

/** A MapLibre style with OpenStreetMap's standard raster tiles, dimmed in dark mode. */
export function osmStyle(dark: boolean, dim = 0) {
  return {
    version: 8 as const,
    sources: {
      osm: {
        type: 'raster' as const,
        tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
        tileSize: 256,
        maxzoom: 19,
      },
    },
    layers: [
      { id: 'bg', type: 'background' as const, paint: { 'background-color': dark ? '#262626' : '#EDEAE4' } },
      {
        id: 'osm',
        type: 'raster' as const,
        source: 'osm',
        // Raster tiles can't be recoloured, so darken them in dark mode (and soften them for the heat map).
        paint: { 'raster-brightness-max': dark ? 0.62 - dim : 1, 'raster-brightness-min': dark ? 0 : dim, 'raster-saturation': dark || dim ? -0.3 : 0 },
      },
    ],
  };
}

const PAD = { top: 40, right: 40, bottom: 40, left: 40 };

/** Start the map showing all of these points, or around the only one. */
export function viewOf(points: { lat: number; lng: number }[]): InitialViewState | undefined {
  if (!points.length) return undefined;
  let w = Infinity,
    s = Infinity,
    e = -Infinity,
    n = -Infinity;
  for (const p of points) {
    w = Math.min(w, p.lng);
    e = Math.max(e, p.lng);
    s = Math.min(s, p.lat);
    n = Math.max(n, p.lat);
  }
  if (e - w < 1e-4 && n - s < 1e-4) return { center: [w, s] as LngLat, zoom: 15 };
  return { bounds: [w, s, e, n] as LngLatBounds, padding: PAD };
}

export function OsmAttribution({ dark }: { dark: boolean }) {
  return (
    <Text
      pointerEvents="none"
      style={{
        position: 'absolute',
        right: 6,
        bottom: 4,
        fontSize: 9,
        color: dark ? '#aaa' : '#555',
        backgroundColor: dark ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.7)',
        paddingHorizontal: 5,
        paddingVertical: 1,
        borderRadius: 4,
      }}
    >
      © OpenStreetMap contributors
    </Text>
  );
}
