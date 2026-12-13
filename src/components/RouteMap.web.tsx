import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { font, useTheme } from '@/lib/theme';
import { RouteMapProps, speedColor, thin, TILE, tileView } from './route';

// Web map: OpenStreetMap raster tiles + an SVG route overlay.
// Only map images are downloaded; your route never leaves the browser.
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
        <div style={{ position: 'relative', width: w, height, overflow: 'hidden' }}>
          {view.tiles.map((tl) => (
            <img
              key={tl.key}
              src={tl.url}
              alt=""
              draggable={false}
              style={{ position: 'absolute', left: tl.left, top: tl.top, width: TILE, height: TILE, userSelect: 'none', filter: t.dark ? 'invert(1) hue-rotate(180deg) brightness(0.9) contrast(0.85) saturate(0.6)' : 'saturate(0.75)' }}
            />
          ))}
          <svg width={w} height={height} style={{ position: 'absolute', left: 0, top: 0 }}>
            {view.xy.length > 1 ? (
              <polyline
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
              <line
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
            {view.xy[0] ? <circle cx={view.xy[0][0]} cy={view.xy[0][1]} r={7} fill="#34C759" stroke="#fff" strokeWidth={3} /> : null}
            {view.xy.length > 1 ? (
              <circle
                cx={view.xy[view.xy.length - 1][0]}
                cy={view.xy[view.xy.length - 1][1]}
                r={live ? 8 : 7}
                fill={live ? '#007AFF' : '#FF3B30'}
                stroke="#fff"
                strokeWidth={3}
              />
            ) : null}
          </svg>
          <div
            style={{
              position: 'absolute',
              right: 6,
              bottom: 4,
              fontSize: 9,
              fontFamily: font,
              color: t.dark ? '#aaa' : '#555',
              background: t.dark ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.7)',
              padding: '1px 5px',
              borderRadius: 4,
            }}
          >
            © OpenStreetMap contributors
          </div>
        </div>
      ) : null}
    </View>
  );
}
