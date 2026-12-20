import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Image, Linking, Platform, Pressable, TextInput, View } from 'react-native';
import { AreaChart } from '@/components/charts';
import { RouteMap } from '@/components/RouteMap';
import { close, Card, Row, Section, Sheet, Stat, StatGrid, T } from '@/components/ui';
import { confirmDestructive, notify } from '@/lib/confirm';
import { fmt1, fmtDate, fmtDuration, fmtInt, fmtKm, fmtTime, todayISO } from '@/lib/format';
import { tracksBetween, validToken } from '@/lib/spotify';
import { currentOdometer, odometerSeries } from '@/lib/stats';
import { uid, useCarData, useStore } from '@/lib/store';
import { font, type, useTheme } from '@/lib/theme';
import { t as tr } from '@/lib/i18n';

export default function JourneyDetail() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, upsert, remove, setSettings } = useStore();
  const j = data.journeys.find((x) => x.id === id);
  const { mileage, fuel, parts } = useCarData(j?.carId);
  const [loadingTracks, setLoadingTracks] = useState(false);

  const speedSeries = useMemo(() => {
    if (!j || j.points.length < 2) return [];
    // Downsample for the chart.
    const step = Math.max(1, Math.floor(j.points.length / 200));
    return j.points.filter((_, i) => i % step === 0).map((p) => ({ x: p.t, y: p.speed }));
  }, [j]);

  if (!j) {
    return (
      <Sheet title={tr('Journey')}>
        <T style={{ textAlign: 'center' }}>{tr('Journey not found.')}</T>
      </Sheet>
    );
  }

  const car = data.cars.find((c) => c.id === j.carId);
  const odo = currentOdometer(odometerSeries(mileage, fuel, parts));

  const refreshTracks = async () => {
    setLoadingTracks(true);
    try {
      const token = await validToken(data.settings.spotify, data.settings.spotifyClientId, (spotify) => setSettings({ spotify }));
      if (!token) return notify(tr('Spotify not connected'), tr('Connect Spotify in Settings first.'));
      const tracks = await tracksBetween(token, j.startedAt, j.endedAt);
      upsert('journeys', { ...j, tracks });
    } catch (e) {
      notify(tr('Spotify error'), e instanceof Error ? e.message : String(e));
    } finally {
      setLoadingTracks(false);
    }
  };

  return (
    <Sheet title={fmtDate(j.startedAt)}>
      <View style={{ marginHorizontal: 16, marginBottom: 16 }}>
        <TextInput
          value={j.name ?? ''}
          onChangeText={(name) => upsert('journeys', { ...j, name })}
          placeholder={tr('{km} km journey', { km: fmt1(j.distanceKm) })}
          placeholderTextColor={t.text}
          style={[type.title1, { color: t.text, fontFamily: font, paddingVertical: 0 }]}
        />
        <T v="subhead" color={t.text2} style={{ marginTop: 2 }}>
          {car?.name} · {fmtTime(j.startedAt)} – {fmtTime(j.endedAt)}
          {j.pausedMs ? ` · ${tr('paused {time}', { time: fmtDuration(j.pausedMs) })}` : ''}
          {j.auto ? ` · ${tr('detected automatically')}` : ''}
        </T>
      </View>

      <View style={{ marginHorizontal: 16, marginBottom: 16 }}>
        {j.points.length ? (
          <RouteMap points={j.points} maxKmh={j.maxKmh} height={300} />
        ) : (
          <Card>
            <T color={t.text2} style={{ textAlign: 'center' }}>
              {tr('No GPS points were recorded.')}
            </T>
          </Card>
        )}
      </View>

      <View style={{ marginHorizontal: 16, marginBottom: 16 }}>
        <Card>
          <StatGrid>
            <Stat label={tr('Distance')} icon="map" color={t.tint} value={fmt1(j.distanceKm)} unit={tr('km')} />
            <Stat label={tr('Duration')} icon="time" color={t.indigo} value={fmtDuration(j.durationMs)} />
            <Stat label={tr('Avg speed')} icon="analytics" color={t.orange} value={fmtInt(j.movingAvgKmh)} unit={tr('km/h')} />
            <Stat label={tr('Top speed')} icon="flash" color={t.red} value={fmtInt(j.maxKmh)} unit={tr('km/h')} />
            <Stat label={tr('Moving time')} icon="car" color={t.green} value={fmtDuration(j.movingMs)} />
            <Stat label={tr('Overall avg')} icon="speedometer" color={t.teal} value={fmtInt(j.avgKmh)} unit={tr('km/h')} />
          </StatGrid>
        </Card>
      </View>

      {speedSeries.length > 2 ? (
        <View style={{ marginHorizontal: 16, marginBottom: 28 }}>
          <Card>
            <T v="headline" style={{ marginBottom: 6 }}>
              {tr('Speed')}
            </T>
            <AreaChart data={speedSeries} color={t.green} zeroBased height={150} formatY={(v) => `${fmtInt(v)} ${tr('km/h')}`} formatX={(x) => fmtTime(x)} />
          </Card>
        </View>
      ) : null}

      <Section
        header={tr('Soundtrack')}
        right={
          data.settings.spotify ? (
            <Pressable onPress={refreshTracks} disabled={loadingTracks}>
              <T v="footnote" color={t.spotify} style={{ fontWeight: '600' }}>
                {loadingTracks ? tr('Loading…') : tr('Refresh')}
              </T>
            </Pressable>
          ) : null
        }
        footer={data.settings.spotify ? tr('From your Spotify listening history (last 50 plays).') : undefined}
      >
        {j.tracks?.length ? (
          j.tracks.map((song) => (
            <Row
              key={song.id}
              left={song.image ? <Image source={{ uri: song.image }} style={{ width: 44, height: 44, borderRadius: 6 }} /> : undefined}
              icon={song.image ? undefined : 'musical-note'}
              iconColor={t.spotify}
              title={song.name}
              subtitle={`${song.artists} · ${fmtTime(new Date(song.playedAt).getTime())}`}
              onPress={song.url ? () => Linking.openURL(song.url!) : undefined}
            />
          ))
        ) : (
          <Row
            icon="musical-notes"
            iconColor={t.spotify}
            title={data.settings.spotify ? tr('No songs found for this journey') : tr('Connect Spotify')}
            subtitle={data.settings.spotify ? tr('Tap Refresh if you just finished listening.') : tr('See the songs you listened to on each journey.')}
            onPress={data.settings.spotify ? refreshTracks : () => router.push('/settings')}
          />
        )}
      </Section>

      <Section>
        {Platform.OS !== 'web' ? (
          <Row
            icon="share-social"
            iconColor={t.pink}
            title={tr('Share as Story')}
            subtitle={tr('A picture for Instagram Stories and other apps')}
            onPress={() => router.push({ pathname: '/share', params: { kind: 'journey', id: j.id } })}
          />
        ) : null}
        {!j.addedToOdometer && odo > 0 ? (
          <Row
            icon="add-circle"
            iconColor={t.tint}
            title={tr('Add distance to odometer')}
            subtitle={`${fmtKm(odo)} → ${fmtKm(Math.round(odo + j.distanceKm))}`}
            onPress={() => {
              upsert('mileage', { id: uid(), carId: j.carId, date: todayISO(), km: Math.round(odo + j.distanceKm), note: j.name || tr('Journey') });
              upsert('journeys', { ...j, addedToOdometer: true });
            }}
          />
        ) : null}
        <Row
          title={tr('Delete Journey')}
          destructive
          onPress={async () => {
            if (await confirmDestructive(tr('Delete journey?'), tr('The route and stats will be removed.'))) {
              remove('journeys', j.id);
              close();
            }
          }}
        />
      </Section>
      {j.points.length > 1 ? (
        <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, marginBottom: 20 }}>
          <Ionicons name="ellipse" size={10} color="#34C759" />
          <T v="caption" color={t.text2}>
            slow
          </T>
          <View style={{ width: 60, height: 4, borderRadius: 2, backgroundColor: t.orange }} />
          <T v="caption" color={t.text2}>
            fast
          </T>
          <Ionicons name="ellipse" size={10} color="#FF3B30" />
        </View>
      ) : null}
    </Sheet>
  );
}
