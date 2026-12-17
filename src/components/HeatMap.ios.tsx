import React, { useRef } from 'react';
import { View } from 'react-native';
import MapView, { Polyline } from 'react-native-maps';
import { HEAT_COLORS } from '@/lib/heatmap';
import { useTheme } from '@/lib/theme';
import type { HeatMapProps } from './HeatMap';

const toCoords = (pts: { lat: number; lng: number }[]) => pts.map((p) => ({ latitude: p.lat, longitude: p.lng }));

/** iOS: Apple Maps you can pan and zoom, with roads colored by how often they were driven. */
export function HeatMap({ heat, height = 420 }: HeatMapProps) {
  const t = useTheme();
  const ref = useRef<MapView>(null);
  const fit = () => {
    if (heat.points.length > 1)
      ref.current?.fitToCoordinates(toCoords(heat.points), { edgePadding: { top: 40, right: 40, bottom: 40, left: 40 }, animated: false });
  };
  const first = heat.points[0];

  return (
    <View style={{ height, borderRadius: 20, overflow: 'hidden', backgroundColor: t.fill }}>
      <MapView
        ref={ref}
        style={{ flex: 1 }}
        mapType="mutedStandard"
        userInterfaceStyle={t.dark ? 'dark' : 'light'}
        showsPointsOfInterests={false}
        initialRegion={first ? { latitude: first.lat, longitude: first.lng, latitudeDelta: 0.1, longitudeDelta: 0.1 } : undefined}
        onMapReady={fit}
      >
        {heat.runs.map((r, i) => (
          <Polyline
            key={i}
            coordinates={toCoords(r.coords)}
            strokeColor={HEAT_COLORS[r.level]}
            strokeWidth={3 + r.level}
            lineCap="round"
            lineJoin="round"
          />
        ))}
      </MapView>
    </View>
  );
}
