import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, View } from 'react-native';
import { CarSwitcher } from '@/components/CarSwitcher';
import { RouteMap } from '@/components/RouteMap';
import { Button, Card, Empty, haptic, Row, Screen, Section, Stat, StatGrid, T } from '@/components/ui';
import { confirmDestructive, notify } from '@/lib/confirm';
import { fmt1, fmtDate, fmtDuration, fmtInt, fmtTime } from '@/lib/format';
import { tracksBetween, validToken } from '@/lib/spotify';
import { journeyStats } from '@/lib/stats';
import { useCarData, useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { cancelJourney, pausedSoFar, pauseJourney, resumeJourney, startJourney, stopJourney, useActiveJourney, useTicker } from '@/lib/tracker';
import { t as tr } from '@/lib/i18n';

export default function Drive() {
  const t = useTheme();
  const { data, activeCar: car, upsert, setSettings } = useStore();
  const { journeys } = useCarData(car?.id);
  const active = useActiveJourney();
  const [busy, setBusy] = useState(false);
  useTicker(!!active && !active.pausedAt);

  const start = async () => {
    if (!car) return;
    setBusy(true);
    try {
      const { mode } = await startJourney(car.id);
      haptic('success');
      if (mode === 'foreground' && Platform.OS !== 'web') {
        notify(tr('Keep Odo open'), tr('Background location is not available (Expo Go or "Always" permission not granted). The journey records while the app is open.'));
      }
    } catch (e) {
      notify(tr('Could not start'), e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const stop = async () => {
    setBusy(true);
    try {
      const j = await stopJourney();
      haptic('success');
      if (!j) return;
      upsert('journeys', j);
      router.push({ pathname: '/journey/[id]', params: { id: j.id } });
      // Attach the songs played on Spotify during the trip, if connected.
      const token = await validToken(data.settings.spotify, data.settings.spotifyClientId, (spotify) => setSettings({ spotify })).catch(() => null);
      if (token) {
        const tracks = await tracksBetween(token, j.startedAt, j.endedAt).catch(() => undefined);
        if (tracks) upsert('journeys', { ...j, tracks });
      }
    } finally {
      setBusy(false);
    }
  };

  if (!car) {
    return (
      <Screen title={tr('Drive')}>
        <Empty icon="navigate-outline" title={tr('No car yet')} message={tr('Add a car in the Garage tab to start recording journeys.')} />
      </Screen>
    );
  }

  if (active) {
    const now = Date.now();
    const paused = !!active.pausedAt;
    const s = journeyStats(active.points, active.startedAt, now, pausedSoFar(active, now));
    const last = active.points[active.points.length - 1];
    const speedNow = !paused && last && now - last.t < 15000 ? last.speed : 0;
    const togglePause = async () => {
      setBusy(true);
      try {
        await (paused ? resumeJourney() : pauseJourney());
        haptic('medium');
      } catch (e) {
        notify(tr('Could not resume'), e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(false);
      }
    };
    const activeCar = data.cars.find((c) => c.id === active.carId) ?? car;
    return (
      <Screen title={paused ? tr('Paused') : tr('Recording')} subtitle={activeCar.name}>
        <View style={{ marginHorizontal: 16, marginBottom: 16 }}>
          {active.points.length ? (
            <RouteMap points={active.points} live height={280} />
          ) : (
            <View style={[st.waiting, { backgroundColor: t.card }]}>
              <Ionicons name="locate" size={32} color={t.tint} />
              <T v="subhead" color={t.text2} style={{ marginTop: 8 }}>
                {tr('Waiting for GPS signal…')}
              </T>
            </View>
          )}
        </View>

        <View style={{ marginHorizontal: 16, marginBottom: 16 }}>
          <Card>
            <View style={{ alignItems: 'center', marginBottom: 18 }}>
              {paused ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Ionicons name="pause" size={12} color={t.orange} />
                  <T v="footnote" color={t.orange} style={{ fontWeight: '700', textTransform: 'uppercase' }}>
                    {tr('Paused')} · {tr('GPS off')}
                  </T>
                </View>
              ) : (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Pulse color={t.red} />
                  <T v="footnote" color={t.red} style={{ fontWeight: '700', textTransform: 'uppercase' }}>
                    {tr('Live')} · {active.mode === 'background' ? tr('background') : tr('keep app open')}
                  </T>
                </View>
              )}
              <T
                color={paused ? t.text2 : undefined}
                style={{ fontSize: 56, fontWeight: '700', fontVariant: ['tabular-nums'], letterSpacing: -1, marginTop: 6 }}
              >
                {fmtDuration(s.durationMs, true)}
              </T>
            </View>
            <StatGrid>
              <Stat label={tr('Distance')} icon="map" color={t.tint} value={fmt1(s.distanceKm)} unit={tr('km')} />
              <Stat label={tr('Speed')} icon="speedometer" color={t.green} value={fmtInt(speedNow)} unit={tr('km/h')} />
              <Stat label={tr('Average')} icon="analytics" color={t.orange} value={fmtInt(s.movingAvgKmh)} unit={tr('km/h')} />
              <Stat label={tr('Top speed')} icon="flash" color={t.red} value={fmtInt(s.maxKmh)} unit={tr('km/h')} />
            </StatGrid>
          </Card>
        </View>

        <View style={{ marginHorizontal: 16, gap: 10 }}>
          {paused ? (
            <Button title={tr('Resume')} icon="play" color={t.green} onPress={togglePause} loading={busy} />
          ) : (
            <Button title={tr('Pause')} icon="pause" color={t.orange} onPress={togglePause} loading={busy} />
          )}
          <Button title={tr('Stop & Save')} icon="stop" color={t.red} variant={paused ? 'filled' : 'tinted'} onPress={stop} loading={busy} />
          {paused ? (
            <T v="footnote" color={t.text2} style={{ textAlign: 'center', marginHorizontal: 16 }}>
              {tr('Nothing is recorded while paused and the time doesn’t count. Tap Resume when you drive on.')}
            </T>
          ) : null}
          <Button
            title={tr('Discard')}
            variant="plain"
            color={t.text2}
            onPress={async () => {
              if (await confirmDestructive(tr('Discard journey?'), tr('The recorded route will be deleted.'), tr('Discard'))) cancelJourney();
            }}
          />
        </View>
      </Screen>
    );
  }

  const total = journeys.reduce((a, j) => a + j.distanceKm, 0);
  return (
    <Screen title={tr('Drive')}>
      <CarSwitcher />
      <View style={{ alignItems: 'center', paddingVertical: 20 }}>
        <StartButton onPress={start} busy={busy} />
        <T v="subhead" color={t.text2} style={{ marginTop: 18, textAlign: 'center', paddingHorizontal: 40 }}>
          {data.settings.spotify ? tr('Records your route, speed and time, plus the songs you play on Spotify.') : tr('Records your route, speed and time.')}
        </T>
        {!data.settings.spotify ? (
          <Pressable onPress={() => router.push('/settings')} style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10 }}>
            <Ionicons name="musical-notes" size={14} color={t.spotify} />
            <T v="footnote" color={t.spotify} style={{ marginLeft: 4, fontWeight: '600' }}>
              {tr('Connect Spotify in Settings')}
            </T>
          </Pressable>
        ) : null}
      </View>

      {journeys.length ? (
        <>
          <View style={{ marginHorizontal: 16, marginBottom: 28 }}>
            <Card>
              <StatGrid>
                <Stat label={tr('Journeys')} value={String(journeys.length)} />
                <Stat label={tr('Distance')} value={fmtInt(total)} unit={tr('km')} />
                <Stat label={tr('Top speed')} value={fmtInt(Math.max(...journeys.map((j) => j.maxKmh)))} unit={tr('km/h')} />
              </StatGrid>
            </Card>
          </View>
          <Section>
            <Row icon="flame" iconColor={t.orange} title={tr('Heat map')} subtitle={tr('The roads you drive most')} onPress={() => router.push('/heatmap')} />
          </Section>
          <Section header={tr('History')}>
            {journeys.map((j) => (
              <Row
                key={j.id}
                icon="navigate"
                iconColor={t.green}
                title={j.name || tr('{km} km journey', { km: fmt1(j.distanceKm) })}
                subtitle={`${fmtDate(j.startedAt)} ${fmtTime(j.startedAt)} · ${fmtDuration(j.durationMs)} · ${tr('{v} km/h avg', { v: fmtInt(j.movingAvgKmh) })}${j.tracks?.length ? ` · ♫ ${j.tracks.length}` : ''}`}
                onPress={() => router.push({ pathname: '/journey/[id]', params: { id: j.id } })}
              />
            ))}
          </Section>
        </>
      ) : null}
    </Screen>
  );
}

function StartButton({ onPress, busy }: { onPress: () => void; busy: boolean }) {
  const t = useTheme();
  const ring = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(ring, { toValue: 1, duration: 2200, easing: Easing.out(Easing.ease), useNativeDriver: Platform.OS !== 'web' }));
    loop.start();
    return () => loop.stop();
  }, [ring]);
  return (
    <View style={{ width: 220, height: 220, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        style={[
          st.ring,
          { borderColor: t.green, opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }), transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.15] }) }] },
        ]}
      />
      <Pressable
        onPress={() => (haptic('medium'), onPress())}
        disabled={busy}
        style={({ pressed }) => [st.start, { backgroundColor: t.green, transform: [{ scale: pressed ? 0.95 : 1 }], opacity: busy ? 0.6 : 1 }]}
      >
        <Ionicons name="play" size={44} color="#fff" style={{ marginLeft: 6 }} />
        <T v="title3" color="#fff" style={{ marginTop: 4, fontWeight: '700' }}>
          {busy ? tr('Starting…') : tr('Start')}
        </T>
      </Pressable>
    </View>
  );
}

function Pulse({ color }: { color: string }) {
  const v = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 0.25, duration: 700, useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(v, { toValue: 1, duration: 700, useNativeDriver: Platform.OS !== 'web' }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v]);
  return <Animated.View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color, opacity: v }} />;
}

const st = StyleSheet.create({
  ring: { position: 'absolute', width: 220, height: 220, borderRadius: 110, borderWidth: 3 },
  start: {
    width: 170,
    height: 170,
    borderRadius: 85,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#34C759',
    shadowOpacity: 0.45,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  waiting: { height: 280, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
