import { useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import React, { useMemo, useRef, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { CARD_H, CARD_W, type CardRef, JourneyCard, RecapCard } from '@/components/ShareCard';
import { Button, Section, Segmented, Sheet, T, Toggle } from '@/components/ui';
import { notify } from '@/lib/confirm';
import { t as tr } from '@/lib/i18n';
import { type Period, recapFor } from '@/lib/shareStats';
import { useCarData, useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { isDualFuel } from '@/lib/types';

/**
 * Preview a story-sized card and share it as an image through the system share sheet
 * (Instagram Stories, WhatsApp, Photos…). The picture is made on the phone; nothing is uploaded
 * unless you share it.
 */
export default function Share() {
  const t = useTheme();
  const { kind, id } = useLocalSearchParams<{ kind: 'journey' | 'recap'; id?: string }>();
  const { data, activeCar } = useStore();
  const { width } = useWindowDimensions();
  const card = useRef<CardRef>(null);
  const [hideEnds, setHideEnds] = useState(true);
  const [period, setPeriod] = useState<Period>('month');
  const [busy, setBusy] = useState(false);

  const journey = kind === 'journey' ? data.journeys.find((j) => j.id === id) : undefined;
  const car = journey ? data.cars.find((c) => c.id === journey.carId) : activeCar;
  const carData = useCarData(car?.id);
  const recap = useMemo(() => recapFor(period, carData, isDualFuel(car) ? 'lpg' : 'petrol'), [period, carData, car]);

  // Preview as large as fits; the exported picture is always 1080×1920.
  const u = Math.min(1, (Math.min(width, 520) - 64) / CARD_W);

  const share = async () => {
    setBusy(true);
    try {
      const uri = await captureRef(card, { format: 'png', width: 1080, height: 1920, result: 'tmpfile' });
      if (!(await Sharing.isAvailableAsync())) throw new Error(tr('Sharing is not available on this device.'));
      await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: tr('Share') });
    } catch (e) {
      notify(tr('Could not share'), e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  if (kind === 'journey' && !journey) {
    return (
      <Sheet title={tr('Share')}>
        <T style={{ textAlign: 'center' }}>{tr('Journey not found.')}</T>
      </Sheet>
    );
  }

  return (
    <Sheet title={tr('Share')}>
      <View style={{ alignItems: 'center', marginBottom: 20 }}>
        <View style={{ width: CARD_W * u, height: CARD_H * u, borderRadius: 18, overflow: 'hidden', backgroundColor: '#000' }}>
          {journey ? (
            <JourneyCard ref={card} u={u} journey={journey} car={car} hideEnds={hideEnds} />
          ) : (
            <RecapCard ref={card} u={u} recap={recap} car={car} currency={data.settings.currency} />
          )}
        </View>
      </View>

      {journey ? (
        <Section footer={tr('Cuts the first and last 300 m off the route, so the picture doesn’t show where you live or work.')}>
          <Toggle label={tr('Hide start and finish')} value={hideEnds} onChange={setHideEnds} />
        </Section>
      ) : (
        <Segmented
          style={{ marginHorizontal: 16, marginBottom: 20 }}
          value={period}
          onChange={setPeriod}
          options={[
            { label: tr('This month'), value: 'month' },
            { label: tr('This year'), value: 'year' },
          ]}
        />
      )}

      <View style={{ marginHorizontal: 16, gap: 10 }}>
        <Button title={tr('Share')} icon="share-outline" onPress={share} loading={busy} />
        <T v="footnote" color={t.text2} style={{ textAlign: 'center', marginHorizontal: 8 }}>
          {tr('Choose Instagram and then Story, or any other app. The picture is made on your phone and only leaves it when you share it.')}
        </T>
      </View>
    </Sheet>
  );
}
