import React, { useEffect, useMemo, useRef } from 'react';
import { View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { t as tr } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { RouteMapProps, speedColor, thin } from './route';

/** iOS: Apple Maps with a speed-colored route. Android uses MapLibre (RouteMap.android.tsx). */
export function RouteMap({ points, height = 260, live, maxKmh }: RouteMapProps) {
  const t = useTheme();
  const ref = useRef<MapView>(null);
  const pts = useMemo(() => thin(points), [points]);
  const coords = useMemo(() => pts.map((p) => ({ latitude: p.lat, longitude: p.lng })), [pts]);
  const max = maxKmh ?? Math.max(0, ...pts.map((p) => p.speed));
  const colors = useMemo(() => pts.map((p) => speedColor(p.speed, max)), [pts, max]);

  useEffect(() => {
    if (!coords.length) return;
    if (live) {
      const last = coords[coords.length - 1];
      ref.current?.animateCamera({ center: last, zoom: 15 }, { duration: 500 });
    } else {
      ref.current?.fitToCoordinates(coords, { edgePadding: { top: 40, right: 40, bottom: 40, left: 40 }, animated: false });
    }
  }, [coords, live]);

  const first = coords[0];
  const last = coords[coords.length - 1];
  return (
    <View style={{ height, borderRadius: 20, overflow: 'hidden', backgroundColor: t.fill }}>
      <MapView
        ref={ref}
        style={{ flex: 1 }}
        showsUserLocation={live}
        userInterfaceStyle={t.dark ? 'dark' : 'light'}
        initialRegion={first ? { ...first, latitudeDelta: 0.05, longitudeDelta: 0.05 } : undefined}
        onMapReady={() => {
          if (!live && coords.length > 1)
            ref.current?.fitToCoordinates(coords, { edgePadding: { top: 40, right: 40, bottom: 40, left: 40 }, animated: false });
        }}
      >
        {coords.length > 1 ? <Polyline coordinates={coords} strokeColors={colors} strokeColor={t.tint} strokeWidth={5} lineCap="round" lineJoin="round" /> : null}
        {first ? <Marker coordinate={first} pinColor="green" title={tr('Start')} /> : null}
        {!live && last && coords.length > 1 ? <Marker coordinate={last} pinColor="red" title={tr('Finish')} /> : null}
      </MapView>
    </View>
  );
}
