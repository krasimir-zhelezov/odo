import { Camera, GeoJSONSource, Layer, Map } from '@maplibre/maplibre-react-native';
import React, { useMemo } from 'react';
import { View } from 'react-native';
import { HEAT_COLORS } from '@/lib/heatmap';
import { useTheme } from '@/lib/theme';
import type { HeatMapProps } from './HeatMap';
import { OsmAttribution, osmStyle, viewOf } from './osmMap';

/** Android: an OpenStreetMap you can pan and zoom (MapLibre), with roads colored by how often they were driven. */
export function HeatMap({ heat, height = 420 }: HeatMapProps) {
  const t = useTheme();
  // Soften the map so the colored roads stand out.
  const style = useMemo(() => osmStyle(t.dark, t.dark ? 0.12 : 0.3), [t.dark]);
  const initial = useMemo(() => viewOf(heat.points), [heat.points]);
  const roads = useMemo<GeoJSON.FeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      // Busier roads last, so they are drawn on top.
      features: [...heat.runs]
        .sort((a, b) => a.level - b.level)
        .map((r) => ({
          type: 'Feature',
          properties: { color: HEAT_COLORS[r.level], width: 3 + r.level },
          geometry: { type: 'LineString', coordinates: r.coords.map((p) => [p.lng, p.lat]) },
        })),
    }),
    [heat.runs],
  );

  return (
    <View style={{ height, borderRadius: 20, overflow: 'hidden', backgroundColor: t.dark ? '#262626' : '#EDEAE4' }}>
      <Map style={{ flex: 1 }} mapStyle={style} attribution={false} logo={false} compass={false} touchPitch={false}>
        <Camera initialViewState={initial} />
        <GeoJSONSource id="heat" data={roads}>
          <Layer
            type="line"
            id="heat-roads"
            layout={{ 'line-cap': 'round', 'line-join': 'round' }}
            paint={{ 'line-color': ['get', 'color'], 'line-width': ['get', 'width'] }}
          />
        </GeoJSONSource>
      </Map>
      <OsmAttribution dark={t.dark} />
    </View>
  );
}
