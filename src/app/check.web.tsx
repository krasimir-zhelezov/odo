import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { Button, close, T } from '@/components/ui';
import { OFFICIAL_URLS, OfficialKind } from '@/lib/officialCheck';
import { KIND_META, normalizePlate } from '@/lib/reminders';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { t as tr } from '@/lib/i18n';

/**
 * Web fallback: browsers don't allow one site to read another site's page, so the official
 * check opens in a new tab with the plate copied to the clipboard.
 */
export default function OfficialCheckWeb() {
  const t = useTheme();
  const { kind = 'insurance', carId } = useLocalSearchParams<{ kind?: OfficialKind; carId?: string }>();
  const { data, activeCar } = useStore();
  const car = data.cars.find((c) => c.id === carId) ?? activeCar;
  const meta = KIND_META[kind];
  const plate = car?.plate ? normalizePlate(car.plate) : '';
  return (
    <View style={{ flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 14 }}>
      <T v="title3" style={{ textAlign: 'center' }}>
        {meta.bg}
      </T>
      <T color={t.text2} style={{ textAlign: 'center', maxWidth: 420 }}>
        {plate
          ? tr('On the web the official page opens in a new tab. {plate} is copied — paste it there, solve the security code, then enter the date in the reminder.', { plate })
          : tr('On the web the official page opens in a new tab. Solve the security code there, then enter the date in the reminder.')}
      </T>
      <Button
        title={tr('Open {name}', { name: meta.officialName ?? '' })}
        icon="open-outline"
        color={meta.color}
        onPress={() => {
          if (plate) navigator.clipboard?.writeText(plate).catch(() => {});
          window.open(OFFICIAL_URLS[kind], '_blank', 'noopener');
        }}
      />
      <Button title={tr('Back')} variant="plain" onPress={close} />
    </View>
  );
}
