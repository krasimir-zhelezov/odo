import React, { useMemo, useState } from 'react';
import { LayoutChangeEvent, PanResponder, Pressable, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { font, useTheme } from '@/lib/theme';
import { T } from './ui';
import { getLocale } from '@/lib/i18n';

export interface Pt {
  x: number; // e.g. timestamp
  y: number;
}

function niceTicks(min: number, max: number, count = 4) {
  if (min === max) {
    max = min + 1;
  }
  const span = max - min;
  const step0 = span / count;
  const mag = Math.pow(10, Math.floor(Math.log10(step0)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= step0) ?? step0;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(v);
  return { lo, hi, ticks };
}

const compact = (v: number) =>
  Math.abs(v) >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : Math.abs(v) >= 1e4 ? `${Math.round(v / 1e3)}k` : Math.abs(v) >= 1e3 ? `${(v / 1e3).toFixed(1)}k` : `${Math.round(v * 10) / 10}`;

/**
 * Smooth area chart with gradient fill and touch scrubbing.
 * x values are treated as time (ms) for the axis labels.
 */
export function AreaChart({
  data,
  height = 190,
  color,
  formatY = (v) => compact(v),
  formatX = (x) => new Date(x).toLocaleDateString(getLocale(), { month: 'short', day: 'numeric' }),
  zeroBased = false,
}: {
  data: Pt[];
  height?: number;
  color?: string;
  formatY?: (v: number) => string;
  formatX?: (x: number) => string;
  zeroBased?: boolean;
}) {
  const t = useTheme();
  const c = color ?? t.tint;
  const [w, setW] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  const padL = 8,
    padR = 44,
    padT = 12,
    padB = 24;
  const gid = useMemo(() => 'g' + Math.random().toString(36).slice(2), []);

  const geo = useMemo(() => {
    if (!w || data.length === 0) return null;
    const xs = data.map((d) => d.x);
    const ys = data.map((d) => d.y);
    let x0 = Math.min(...xs),
      x1 = Math.max(...xs);
    if (x0 === x1) {
      x0 -= 864e5;
      x1 += 864e5;
    }
    const minY = zeroBased ? 0 : Math.min(...ys);
    const { lo, hi, ticks } = niceTicks(minY, Math.max(...ys));
    const iw = w - padL - padR;
    const ih = height - padT - padB;
    const sx = (x: number) => padL + ((x - x0) / (x1 - x0)) * iw;
    const sy = (y: number) => padT + ih - ((y - lo) / (hi - lo || 1)) * ih;
    const pts = data.map((d) => [sx(d.x), sy(d.y)] as const);
    // Monotone-ish smoothing using cubic segments with horizontal control points.
    let line = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1];
      const [bx, by] = pts[i];
      const mx = (ax + bx) / 2;
      line += ` C${mx},${ay} ${mx},${by} ${bx},${by}`;
    }
    const base = padT + ih;
    const area = `${line} L${pts[pts.length - 1][0]},${base} L${pts[0][0]},${base} Z`;
    const xLabels = [x0, (x0 + x1) / 2, x1].map((x) => ({ x: sx(x), label: formatX(x) }));
    return { pts, line, area, ticks: ticks.map((v) => ({ y: sy(v), v })), xLabels, iw };
  }, [w, data, height, zeroBased, formatX]);

  const pick = (px: number) => {
    if (!geo) return;
    let best = 0;
    geo.pts.forEach((p, i) => {
      if (Math.abs(p[0] - px) < Math.abs(geo.pts[best][0] - px)) best = i;
    });
    setActive(best);
  };
  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > Math.abs(g.dy),
        onPanResponderGrant: (e) => pick(e.nativeEvent.locationX),
        onPanResponderMove: (e) => pick(e.nativeEvent.locationX),
        onPanResponderRelease: () => setTimeout(() => setActive(null), 1500),
        onPanResponderTerminationRequest: () => true,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [geo],
  );

  const sel = active != null && geo ? { p: geo.pts[active], d: data[active] } : null;

  return (
    <View onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)} style={{ height: height + 22 }}>
      <View style={{ height: 22, flexDirection: 'row', justifyContent: 'space-between' }}>
        {sel ? (
          <>
            <T v="subhead" style={{ fontWeight: '600' }}>
              {formatY(sel.d.y)}
            </T>
            <T v="subhead" color={t.text2}>
              {formatX(sel.d.x)}
            </T>
          </>
        ) : null}
      </View>
      {geo ? (
        <View {...responder.panHandlers}>
          <Svg width={w} height={height}>
            <Defs>
              <LinearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={c} stopOpacity={0.35} />
                <Stop offset="1" stopColor={c} stopOpacity={0.02} />
              </LinearGradient>
            </Defs>
            {geo.ticks.map((tk) => (
              <React.Fragment key={tk.v}>
                <Line x1={padL} x2={w - padR} y1={tk.y} y2={tk.y} stroke={t.separator} strokeWidth={0.5} strokeDasharray="3,3" />
                <SvgText x={w - padR + 6} y={tk.y + 4} fontSize={11} fill={t.text2} fontFamily={font}>
                  {compact(tk.v)}
                </SvgText>
              </React.Fragment>
            ))}
            <Path d={geo.area} fill={`url(#${gid})`} />
            <Path d={geo.line} stroke={c} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            {data.length <= 40 &&
              geo.pts.map((p, i) => <Circle key={i} cx={p[0]} cy={p[1]} r={2.5} fill={t.card} stroke={c} strokeWidth={1.5} />)}
            {geo.xLabels.map((l, i) => (
              <SvgText
                key={i}
                x={l.x}
                y={height - 6}
                fontSize={11}
                fill={t.text2}
                fontFamily={font}
                textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'}
              >
                {l.label}
              </SvgText>
            ))}
            {sel ? (
              <>
                <Line x1={sel.p[0]} x2={sel.p[0]} y1={padT} y2={height - padB} stroke={t.text3} strokeWidth={1} />
                <Circle cx={sel.p[0]} cy={sel.p[1]} r={6} fill={c} stroke={t.card} strokeWidth={2.5} />
              </>
            ) : null}
          </Svg>
        </View>
      ) : null}
    </View>
  );
}

export function BarChart({
  data,
  height = 160,
  color,
  formatY = compact,
}: {
  data: { label: string; value: number }[];
  height?: number;
  color?: string;
  formatY?: (v: number) => string;
}) {
  const t = useTheme();
  const c = color ?? t.tint;
  const [w, setW] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  const padT = 18,
    padB = 22;
  const max = Math.max(1, ...data.map((d) => d.value));
  const ih = height - padT - padB;
  const slot = data.length ? w / data.length : 0;
  const bw = Math.min(36, slot * 0.6);
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height }}>
      {w ? (
        <Svg width={w} height={height}>
          <Line x1={0} x2={w} y1={padT + ih} y2={padT + ih} stroke={t.separator} strokeWidth={0.5} />
          {data.map((d, i) => {
            const h = Math.max(d.value > 0 ? 3 : 0, (d.value / max) * ih);
            const x = i * slot + (slot - bw) / 2;
            const isLast = i === data.length - 1;
            const on = active === i || (active == null && isLast);
            return (
              <React.Fragment key={d.label + i}>
                <Rect
                  x={x}
                  y={padT + ih - h}
                  width={bw}
                  height={h}
                  rx={5}
                  fill={c}
                  opacity={on ? 1 : 0.45}
                />
                {on && d.value > 0 ? (
                  <SvgText x={x + bw / 2} y={padT + ih - h - 5} fontSize={11} fontWeight="600" fill={t.text} textAnchor="middle" fontFamily={font}>
                    {formatY(d.value)}
                  </SvgText>
                ) : null}
                <SvgText x={x + bw / 2} y={height - 6} fontSize={11} fill={t.text2} textAnchor="middle" fontFamily={font}>
                  {d.label}
                </SvgText>
              </React.Fragment>
            );
          })}
        </Svg>
      ) : null}
      <View style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0, flexDirection: "row" }}>
        {data.map((d, i) => (
          <Pressable key={i} style={{ flex: 1 }} onPress={() => setActive(active === i ? null : i)} />
        ))}
      </View>
    </View>
  );
}

/** Horizontal stacked bar used for "spend by category". */
export function StackBar({ items }: { items: { label: string; value: number; color: string }[] }) {
  const t = useTheme();
  const total = items.reduce((s, i) => s + i.value, 0) || 1;
  return (
    <View style={{ flexDirection: 'row', height: 12, borderRadius: 6, overflow: 'hidden', backgroundColor: t.fill }}>
      {items.map((i) => (
        <View key={i.label} style={{ width: `${(i.value / total) * 100}%`, backgroundColor: i.color }} />
      ))}
    </View>
  );
}
