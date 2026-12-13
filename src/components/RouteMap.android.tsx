import React, { useMemo, useState } from 'react';
import { Image, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import { useTheme } from '@/lib/theme';
import { RouteMapProps, speedColor, thin, TILE, tileView } from './route';

// Android map: OpenStreetMap tiles + an SVG route overlay.
// Google Maps on Android needs an API key, so Odo draws the map itself instead.
// Only map images are downloaded; your route never leaves the phone.
const TILE_HEADERS = { 'User-Agent': 'Odo/1.0 (personal car tracker app)' };

export function RouteMap({ points, height = 260, live, maxKmh }: RouteMapProps) {
  const t = useTheme();
  const [w, setW] = useState(0);
  const pts = useMemo(() => thin(points), [points]);
  const max = maxKmh ?? Math.max(0, ...pts.map((p) => p.speed));
  const view = useMemo(() => tileView(pts, w, height, live), [w, pts, height, live]);

  return (
    <View
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={{ height, borderRadius: 20, overflow: 'hidden', backgroundColor: t.dark ? '#262626' : '#EDEAE4' }}
    >
      {view ? (
        <>
          {view.tiles.map((tl) => (
            <Image
              key={tl.key}
              source={{ uri: tl.url, headers: TILE_HEADERS }}
              style={{ position: 'absolute', left: tl.left, top: tl.top, width: TILE, height: TILE }}
            />
          ))}
          {/* Raster tiles can't be colour-inverted natively, so dim them in dark mode. */}
          {t.dark ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.38)' }} /> : null}
          <Svg width={w} height={height} style={{ position: 'absolute', left: 0, top: 0 }}>
            {view.xy.length > 1 ? (
              <Polyline
                points={view.xy.map((p) => p.join(',')).join(' ')}
                fill="none"
                stroke={t.dark ? '#000' : '#fff'}
                strokeWidth={9}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={0.8}
              />
            ) : null}
            {view.xy.slice(1).map((p, i) => (
              <Line
                key={i}
                x1={view.xy[i][0]}
                y1={view.xy[i][1]}
                x2={p[0]}
                y2={p[1]}
                stroke={speedColor(pts[i + 1].speed, max)}
                strokeWidth={5}
                strokeLinecap="round"
              />
            ))}
            {view.xy[0] ? <Circle cx={view.xy[0][0]} cy={view.xy[0][1]} r={7} fill="#34C759" stroke="#fff" strokeWidth={3} /> : null}
            {view.xy.length > 1 ? (
              <Circle
                cx={view.xy[view.xy.length - 1][0]}
                cy={view.xy[view.xy.length - 1][1]}
                r={live ? 8 : 7}
                fill={live ? '#007AFF' : '#FF3B30'}
                stroke="#fff"
                strokeWidth={3}
              />
            ) : null}
          </Svg>
          <Text
            style={{
              position: 'absolute',
              right: 6,
              bottom: 4,
              fontSize: 9,
              color: t.dark ? '#aaa' : '#555',
              backgroundColor: t.dark ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.7)',
              paddingHorizontal: 5,
              paddingVertical: 1,
              borderRadius: 4,
            }}
          >
            © OpenStreetMap contributors
          </Text>
        </>
      ) : null}
    </View>
  );
}
