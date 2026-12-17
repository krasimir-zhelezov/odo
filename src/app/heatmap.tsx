import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { HeatMap } from '@/components/HeatMap';
import { Card, Chips, Empty, Sheet, Stat, StatGrid, T } from '@/components/ui';
import { fmt1, fmtInt } from '@/lib/format';
import { buildHeat, HEAT_COLORS } from '@/lib/heatmap';
import { t as tr } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';

type Scope = 'car' | 'all';

/** Every recorded journey on one map, roads colored by how many times you drove them. */
export default function HeatMapScreen() {
  const t = useTheme();
  const { data, activeCar } = useStore();
  const [scope, setScope] = useState<Scope>('car');
  const journeys = useMemo(
    () => data.journeys.filter((j) => scope === 'all' || j.carId === activeCar?.id),
    [data.journeys, scope, activeCar?.id],
  );
  const heat = useMemo(() => buildHeat(journeys), [journeys]);
  const multiCar = data.cars.length > 1;

  return (
    <Sheet title={tr('Heat map')}>
      {multiCar ? (
        <View style={{ marginBottom: 16 }}>
          <Chips<Scope>
            options={['car', 'all']}
            value={scope}
            onChange={setScope}
            labelFor={(s) => (s === 'car' ? activeCar?.name ?? tr('This car') : tr('All cars'))}
          />
        </View>
      ) : null}

      {heat.runs.length ? (
        <>
          <View style={{ marginHorizontal: 16, marginBottom: 12 }}>
            <HeatMap heat={heat} />
          </View>

          <View style={{ marginHorizontal: 16, marginBottom: 16, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <T v="footnote" color={t.text2}>
              1×
            </T>
            <View style={{ flex: 1, flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden' }}>
              {HEAT_COLORS.map((c) => (
                <View key={c} style={{ flex: 1, backgroundColor: c }} />
              ))}
            </View>
            <T v="footnote" color={t.text2}>
              {heat.max}×
            </T>
          </View>

          <View style={{ marginHorizontal: 16, marginBottom: 12 }}>
            <Card>
              <StatGrid>
                <Stat label={tr('Journeys')} icon="navigate" color={t.green} value={String(journeys.length)} />
                <Stat label={tr('Roads driven')} icon="map" color={t.tint} value={fmt1(heat.roadKm)} unit={tr('km')} />
                <Stat label={tr('Most driven')} icon="flame" color={t.orange} value={fmtInt(heat.max)} unit="×" />
              </StatGrid>
            </Card>
          </View>

          <T v="footnote" color={t.text2} style={{ marginHorizontal: 32, marginBottom: 28 }}>
            {tr('Each road is colored by how many of your journeys went along it. Your routes stay on this device.')}
          </T>
        </>
      ) : (
        <Empty icon="map-outline" title={tr('No journeys yet')} message={tr('Record journeys in the Drive tab and the roads you use most will light up here.')} />
      )}
    </Sheet>
  );
}
