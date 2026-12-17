import React, { useMemo, useState } from 'react';
import { Image, Text, View } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';
import { Heat, HEAT_COLORS } from '@/lib/heatmap';
import { useTheme } from '@/lib/theme';
import { fitTiles, TILE } from './route';

export interface HeatMapProps {
  heat: Heat;
  height?: number;
}

const TILE_HEADERS = { 'User-Agent': 'Odo/1.1 (personal car tracker app)' };

// Android and web: OpenStreetMap tiles + an SVG overlay (Google Maps on Android needs an API key).
// Only map images are downloaded; your routes never leave the device.
export function HeatMap({ heat, height = 420 }: HeatMapProps) {
  const t = useTheme();
  const [w, setW] = useState(0);
  const view = useMemo(() => {
    const fit = fitTiles(heat.points, w, height);
    if (!fit) return null;
    return { tiles: fit.tiles, runs: heat.runs.map((r) => ({ level: r.level, d: r.coords.map((p) => fit.toXY(p).join(',')).join(' ') })) };
  }, [heat, w, height]);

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
          {/* Dim the map so the colored roads stand out. */}
          <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, backgroundColor: t.dark ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.35)' }} />
          <Svg width={w} height={height} style={{ position: 'absolute', left: 0, top: 0 }}>
            {view.runs.map((r, i) => (
              <Polyline
                key={i}
                points={r.d}
                fill="none"
                stroke={HEAT_COLORS[r.level]}
                strokeWidth={3 + r.level}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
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
