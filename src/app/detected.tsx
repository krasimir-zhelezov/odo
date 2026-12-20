import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { RouteMap } from '@/components/RouteMap';
import { Button, Card, Chips, close, Section, Sheet, Stat, StatGrid, T } from '@/components/ui';
import { type DetectedDrive, dropPending, pendingDrives } from '@/lib/autodrive';
import { fmt1, fmtDate, fmtDuration, fmtInt, fmtTime } from '@/lib/format';
import { plural, t as tr } from '@/lib/i18n';
import { tracksBetween, validToken } from '@/lib/spotify';
import { journeyStats } from '@/lib/stats';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import type { Journey } from '@/lib/types';

/** "Were you driving?" for each drive found by automatic detection, oldest first. */
export default function Detected() {
  const t = useTheme();
  const { data, activeCar, upsert, setSettings } = useStore();
  const [list, setList] = useState<DetectedDrive[] | null>(null);
  const [carId, setCarId] = useState(activeCar?.id);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    pendingDrives().then((l) => {
      setList(l);
      if (!l.length) close();
    });
  }, []);

  const next = useCallback(async (id: string) => {
    await dropPending(id);
    const rest = await pendingDrives();
    setList(rest);
    if (!rest.length) close();
  }, []);

  const d = list?.[0];
  if (!d) {
    return (
      <Sheet title={tr('Were you driving?')}>
        <ActivityIndicator />
      </Sheet>
    );
  }

  const stats = journeyStats(d.points, d.startedAt, d.endedAt);
  const car = data.cars.find((c) => c.id === carId) ?? activeCar;

  const keep = async () => {
    if (!car) return;
    setBusy(true);
    try {
      const j: Journey = { id: d.id, carId: car.id, startedAt: d.startedAt, endedAt: d.endedAt, points: d.points, ...stats, auto: true };
      // A journey with this id may exist if the same drive was saved before; don't duplicate it.
      if (!data.journeys.some((x) => x.id === j.id)) upsert('journeys', j);
      await next(d.id);
      const token = await validToken(data.settings.spotify, data.settings.spotifyClientId, (spotify) => setSettings({ spotify })).catch(() => null);
      if (token) {
        const tracks = await tracksBetween(token, j.startedAt, j.endedAt).catch(() => undefined);
        if (tracks?.length) upsert('journeys', { ...j, tracks });
      }
    } finally {
      setBusy(false);
    }
  };

  const discard = async () => {
    setBusy(true);
    try {
      await next(d.id);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet title={tr('Were you driving?')}>
      <View style={{ marginHorizontal: 16, marginBottom: 16 }}>
        <T v="title2" style={{ fontWeight: '700' }}>
          {tr('{km} km trip', { km: fmt1(d.distanceKm) })}
        </T>
        <T v="subhead" color={t.text2} style={{ marginTop: 2 }}>
          {fmtDate(d.startedAt)} · {fmtTime(d.startedAt)} – {fmtTime(d.endedAt)}
          {list.length > 1 ? ` · ${plural(list.length - 1, '{n} more', '{n} more')}` : ''}
        </T>
      </View>

      <View style={{ marginHorizontal: 16, marginBottom: 16 }}>
        <RouteMap points={d.points} maxKmh={stats.maxKmh} height={260} />
      </View>

      <View style={{ marginHorizontal: 16, marginBottom: 24 }}>
        <Card>
          <StatGrid>
            <Stat label={tr('Duration')} value={fmtDuration(stats.durationMs)} />
            <Stat label={tr('Average')} value={fmtInt(stats.movingAvgKmh)} unit={tr('km/h')} />
            <Stat label={tr('Top speed')} value={fmtInt(stats.maxKmh)} unit={tr('km/h')} />
          </StatGrid>
        </Card>
      </View>

      {data.cars.length > 1 ? (
        <Section header={tr('Which car?')}>
          <View style={{ paddingVertical: 12 }}>
            <Chips
              options={data.cars.map((c) => c.id)}
              value={car?.id}
              onChange={setCarId}
              labelFor={(id) => data.cars.find((c) => c.id === id)?.name ?? ''}
              colorFor={(id) => data.cars.find((c) => c.id === id)?.color ?? t.tint}
            />
          </View>
        </Section>
      ) : null}

      <View style={{ marginHorizontal: 16, gap: 10 }}>
        <Button
          title={car ? tr('Save to {car}', { car: car.name }) : tr('Save')}
          icon="checkmark"
          color={t.green}
          onPress={keep}
          loading={busy}
          disabled={!car}
        />
        <Button title={tr('I wasn’t driving')} icon="bus-outline" variant="tinted" color={t.text2} onPress={discard} disabled={busy} />
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 6, marginHorizontal: 4 }}>
          <Ionicons name="information-circle-outline" size={16} color={t.text3} />
          <T v="footnote" color={t.text2} style={{ flex: 1 }}>
            {tr('Odo noticed this trip on its own. It can’t tell a car from a bus or a train, so choose “I wasn’t driving” if you were a passenger. Nothing is saved until you choose.')}
          </T>
        </View>
      </View>
    </Sheet>
  );
}
