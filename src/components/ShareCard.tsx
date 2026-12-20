import { Ionicons } from '@expo/vector-icons';
import React, { type Ref, useMemo } from 'react';
import { StyleSheet, Text, type TextStyle, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Line, Polyline, Rect, Stop } from 'react-native-svg';
import { fmt1, fmtDate, fmtDuration, fmtInt, fmtMoney0, fmtTime } from '@/lib/format';
import { t as tr } from '@/lib/i18n';
import { project, type Recap, trimEnds } from '@/lib/shareStats';
import { font } from '@/lib/theme';
import type { Car, Journey } from '@/lib/types';
import { speedColor, thin } from './route';

/**
 * Story-sized share cards (9:16). Everything is laid out on a 360-wide grid and scaled by `u`,
 * so the preview and the exported 1080×1920 image look the same. Routes are drawn as a plain
 * line with no map behind them.
 */
export type CardRef = React.ComponentRef<typeof View>;
export const CARD_W = 360;
export const CARD_H = 640;

/** A dark car color would vanish into the background; use blue instead. */
const accentOf = (car?: Car) => (!car || ['#1C1C1E', '#8E8E93'].includes(car.color) ? '#007AFF' : car.color);

function Frame({ u, car, children }: { u: number; car?: Car; children: React.ReactNode }) {
  const accent = accentOf(car);
  return (
    <View style={{ width: CARD_W * u, height: CARD_H * u, overflow: 'hidden', backgroundColor: '#0B0B0F' }}>
      <Svg width={CARD_W * u} height={CARD_H * u} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="bg" x1="0" y1="0" x2="0.4" y2="1">
            <Stop offset="0" stopColor={accent} stopOpacity={0.95} />
            <Stop offset="0.55" stopColor="#14141A" stopOpacity={1} />
            <Stop offset="1" stopColor="#0B0B0F" stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={CARD_W * u} height={CARD_H * u} fill="url(#bg)" />
      </Svg>
      <View style={{ flex: 1, paddingHorizontal: 26 * u, paddingTop: 34 * u, paddingBottom: 26 * u }}>
        {children}
        <View style={{ flex: 1 }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', opacity: 0.75 }}>
          <Ionicons name="speedometer" size={14 * u} color="#fff" />
          <Text style={txt(u, 12, '600', { marginLeft: 5 * u })}>{tr('Tracked with Odo')}</Text>
        </View>
      </View>
    </View>
  );
}

const txt = (u: number, size: number, weight: TextStyle['fontWeight'] = '400', extra?: TextStyle): TextStyle => ({
  fontFamily: font,
  fontSize: size * u,
  fontWeight: weight,
  color: '#fff',
  ...extra,
});

function Tile({ u, label, value, unit }: { u: number; label: string; value: string; unit?: string }) {
  return (
    <View style={{ width: '48%', backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 16 * u, paddingVertical: 12 * u, paddingHorizontal: 14 * u, marginBottom: 10 * u }}>
      <Text style={txt(u, 11, '600', { opacity: 0.7, textTransform: 'uppercase', letterSpacing: 0.5 * u })}>{label}</Text>
      <Text style={txt(u, 26, '700', { marginTop: 2 * u, fontVariant: ['tabular-nums'] })} numberOfLines={1}>
        {value}
        {unit ? <Text style={txt(u, 14, '600', { opacity: 0.75 })}> {unit}</Text> : null}
      </Text>
    </View>
  );
}

export function JourneyCard({ u, journey: j, car, hideEnds, ref }: { u: number; journey: Journey; car?: Car; hideEnds: boolean; ref?: Ref<CardRef> }) {
  const box = { w: 308 * u, h: 270 * u };
  const route = useMemo(() => {
    const pts = thin(hideEnds ? trimEnds(j.points) : j.points, 400);
    const xy = project(pts, box.w, box.h, 18 * u);
    return { pts, xy };
  }, [j.points, hideEnds, box.w, box.h, u]);
  const max = j.maxKmh || Math.max(0, ...route.pts.map((p) => p.speed));

  return (
    <View ref={ref} collapsable={false}>
      <Frame u={u} car={car}>
        <Text style={txt(u, 13, '600', { opacity: 0.85 })}>
          {fmtDate(j.startedAt)} · {fmtTime(j.startedAt)}
        </Text>
        <Text style={txt(u, 30, '800', { marginTop: 4 * u, letterSpacing: -0.5 * u })} numberOfLines={2}>
          {j.name || tr('{km} km journey', { km: fmt1(j.distanceKm) })}
        </Text>
        {car ? <Text style={txt(u, 15, '500', { opacity: 0.85, marginTop: 2 * u })}>{car.name}</Text> : null}

        <View style={{ marginTop: 18 * u, marginBottom: 18 * u, width: box.w, height: box.h, borderRadius: 22 * u, backgroundColor: 'rgba(0,0,0,0.28)' }}>
          {route.xy.length > 1 ? (
            <Svg width={box.w} height={box.h}>
              <Polyline
                points={route.xy.map((p) => p.join(',')).join(' ')}
                fill="none"
                stroke="rgba(255,255,255,0.9)"
                strokeWidth={9 * u}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {route.xy.slice(1).map((p, i) =>
                route.pts[i + 1].resume ? null : (
                  <Line key={i} x1={route.xy[i][0]} y1={route.xy[i][1]} x2={p[0]} y2={p[1]} stroke={speedColor(route.pts[i + 1].speed, max)} strokeWidth={5 * u} strokeLinecap="round" />
                ),
              )}
              {!hideEnds ? (
                <>
                  <Circle cx={route.xy[0][0]} cy={route.xy[0][1]} r={7 * u} fill="#34C759" stroke="#fff" strokeWidth={3 * u} />
                  <Circle cx={route.xy[route.xy.length - 1][0]} cy={route.xy[route.xy.length - 1][1]} r={7 * u} fill="#FF3B30" stroke="#fff" strokeWidth={3 * u} />
                </>
              ) : null}
            </Svg>
          ) : (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="navigate" size={48 * u} color="rgba(255,255,255,0.5)" />
            </View>
          )}
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
          <Tile u={u} label={tr('Distance')} value={fmt1(j.distanceKm)} unit={tr('km')} />
          <Tile u={u} label={tr('Duration')} value={fmtDuration(j.durationMs)} />
          <Tile u={u} label={tr('Average')} value={fmtInt(j.movingAvgKmh)} unit={tr('km/h')} />
          <Tile u={u} label={tr('Top speed')} value={fmtInt(j.maxKmh)} unit={tr('km/h')} />
        </View>
      </Frame>
    </View>
  );
}

function RecapRow({ u, icon, label, value }: { u: number; icon: React.ComponentProps<typeof Ionicons>['name']; label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 11 * u, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(255,255,255,0.18)' }}>
      <View style={{ width: 30 * u, height: 30 * u, borderRadius: 9 * u, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={16 * u} color="#fff" />
      </View>
      <Text style={txt(u, 16, '500', { flex: 1, marginLeft: 12 * u, opacity: 0.85 })}>{label}</Text>
      <Text style={txt(u, 18, '700', { fontVariant: ['tabular-nums'] })}>{value}</Text>
    </View>
  );
}

export function RecapCard({ u, recap: r, car, currency, ref }: { u: number; recap: Recap; car?: Car; currency: string; ref?: Ref<CardRef> }) {
  const title = r.period === 'month' ? fmtDate(r.start, { month: 'long', year: 'numeric' }) : r.start.slice(0, 4);
  return (
    <View ref={ref} collapsable={false}>
      <Frame u={u} car={car}>
        <Text style={txt(u, 14, '700', { opacity: 0.85, textTransform: 'uppercase', letterSpacing: 1 * u })}>
          {r.period === 'month' ? tr('My month in the car') : tr('My year in the car')}
        </Text>
        <Text style={txt(u, 32, '800', { marginTop: 2 * u, letterSpacing: -0.5 * u })}>{title}</Text>
        {car ? <Text style={txt(u, 15, '500', { opacity: 0.85, marginTop: 2 * u })}>{car.name}</Text> : null}

        <View style={{ marginTop: 40 * u, marginBottom: 30 * u }}>
          <Text style={txt(u, 76, '800', { letterSpacing: -2 * u, fontVariant: ['tabular-nums'] })} numberOfLines={1} adjustsFontSizeToFit>
            {fmtInt(r.distanceKm)}
          </Text>
          <Text style={txt(u, 20, '600', { opacity: 0.85, marginTop: -4 * u })}>{tr('km driven')}</Text>
        </View>

        {r.journeys ? <RecapRow u={u} icon="navigate" label={tr('Journeys')} value={fmtInt(r.journeys)} /> : null}
        {r.longestKm ? <RecapRow u={u} icon="trophy" label={tr('Longest journey')} value={`${fmt1(r.longestKm)} ${tr('km')}`} /> : null}
        {r.topKmh ? <RecapRow u={u} icon="flash" label={tr('Top speed')} value={`${fmtInt(r.topKmh)} ${tr('km/h')}`} /> : null}
        {r.fuelLiters ? <RecapRow u={u} icon="flame" label={tr('Fuel')} value={`${fmtInt(r.fuelLiters)} ${tr('L')} · ${fmtMoney0(r.fuelCost, currency)}`} /> : null}
        {r.avgConsumption ? <RecapRow u={u} icon="water" label={tr('Consumption')} value={`${fmt1(r.avgConsumption)} ${tr('L/100km')}`} /> : null}
      </Frame>
    </View>
  );
}
