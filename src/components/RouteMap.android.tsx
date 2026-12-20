import { Camera, GeoJSONSource, Layer, Map } from '@maplibre/maplibre-react-native';
import React, { useMemo } from 'react';
import { View } from 'react-native';
import { useTheme } from '@/lib/theme';
import { OsmAttribution, osmStyle, viewOf } from './osmMap';
import { RouteMapProps, speedColor, thin } from './route';

/** Android: an OpenStreetMap you can pan and zoom (MapLibre), with the route colored by speed. */
export function RouteMap({ points, height = 260, live, maxKmh }: RouteMapProps) {
  const t = useTheme();
  const pts = useMemo(() => thin(points), [points]);
  const max = maxKmh ?? Math.max(0, ...pts.map((p) => p.speed));
  const style = useMemo(() => osmStyle(t.dark), [t.dark]);
  // Fixed once there are points, so redrawing the route never moves the map away from where you panned.
  const hasPoints = pts.length > 0;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const initial = useMemo(() => viewOf(pts), [hasPoints]);

  const route = useMemo<GeoJSON.FeatureCollection>(() => {
    // One line per run of the same color keeps the feature count low.
    const features: GeoJSON.Feature[] = [];
    let run: GeoJSON.Position[] = [];
    let color = '';
    const flush = () => {
      if (run.length > 1) features.push({ type: 'Feature', properties: { color }, geometry: { type: 'LineString', coordinates: run } });
    };
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1],
        b = pts[i];
      if (b.resume) {
        // Across a pause nothing was driven: break the line.
        flush();
        run = [];
        color = '';
        continue;
      }
      const c = speedColor(b.speed, max);
      if (c !== color) {
        flush();
        run = [[a.lng, a.lat]];
        color = c;
      }
      run.push([b.lng, b.lat]);
    }
    flush();
    return { type: 'FeatureCollection', features };
  }, [pts, max]);

  const ends = useMemo<GeoJSON.FeatureCollection>(() => {
    const first = pts[0];
    const last = pts[pts.length - 1];
    const f = (p: { lat: number; lng: number }, color: string, r: number): GeoJSON.Feature => ({
      type: 'Feature',
      properties: { color, r },
      geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
    });
    const list: GeoJSON.Feature[] = [];
    if (first) list.push(f(first, '#34C759', 7));
    if (last && pts.length > 1) list.push(f(last, live ? '#007AFF' : '#FF3B30', live ? 8 : 7));
    return { type: 'FeatureCollection', features: list };
  }, [pts, live]);

  const last = pts[pts.length - 1];
  return (
    <View style={{ height, borderRadius: 20, overflow: 'hidden', backgroundColor: t.dark ? '#262626' : '#EDEAE4' }}>
      <Map style={{ flex: 1 }} mapStyle={style} attribution={false} logo={false} compass={false} touchPitch={false}>
        {live && last ? (
          // While recording, follow the car.
          <Camera center={[last.lng, last.lat]} zoom={15} duration={500} easing="ease" />
        ) : (
          <Camera initialViewState={initial} />
        )}
        <GeoJSONSource id="route" data={route}>
          <Layer
            type="line"
            id="route-casing"
            layout={{ 'line-cap': 'round', 'line-join': 'round' }}
            paint={{ 'line-color': t.dark ? '#000' : '#fff', 'line-width': 9, 'line-opacity': 0.8 }}
          />
          <Layer type="line" id="route-line" layout={{ 'line-cap': 'round', 'line-join': 'round' }} paint={{ 'line-color': ['get', 'color'], 'line-width': 5 }} />
        </GeoJSONSource>
        <GeoJSONSource id="ends" data={ends}>
          <Layer
            type="circle"
            id="ends-dot"
            paint={{ 'circle-color': ['get', 'color'], 'circle-radius': ['get', 'r'], 'circle-stroke-color': '#fff', 'circle-stroke-width': 3 }}
          />
        </GeoJSONSource>
      </Map>
      <OsmAttribution dark={t.dark} />
    </View>
  );
}
