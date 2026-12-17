import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { fmtDate } from '@/lib/format';
import { ESSENTIAL_KINDS, KIND_META, kindLabel, kindSub, latestByKind, reminderTitle, statusOf, statusText } from '@/lib/reminders';
import { useCarData } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import type { Car, Reminder } from '@/lib/types';
import { Row, Section, T } from './ui';
import { t as tr } from '@/lib/i18n';

/** Garage "Documents" section: inspection, civil liability, vignette, fire extinguisher + any other reminders. */
export function Documents({ car }: { car: Car }) {
  const t = useTheme();
  const { reminders } = useCarData(car.id);
  const latest = latestByKind(reminders);

  // Essentials always appear; other kinds appear when set, then custom reminders.
  const rows: { key: string; kind: Reminder['kind']; r?: Reminder }[] = [
    ...ESSENTIAL_KINDS.map((k) => ({ key: k, kind: k, r: latest.get(k) })),
    ...(['casco', 'tax'] as const).filter((k) => latest.has(k)).map((k) => ({ key: k, kind: k, r: latest.get(k) })),
    ...reminders.filter((r) => r.kind === 'custom').map((r) => ({ key: r.id, kind: r.kind, r })),
  ];

  const colorFor = (s: ReturnType<typeof statusOf>['status']) => (s === 'expired' ? t.red : s === 'soon' ? t.orange : s === 'valid' ? t.green : t.text3);

  return (
    <Section header={tr('Documents & fees')}>
      {rows.map(({ key, kind, r }) => {
        const meta = KIND_META[kind];
        const st = statusOf(r);
        const color = colorFor(st.status);
        return (
          <Row
            key={key}
            icon={meta.icon}
            iconColor={meta.color}
            title={r ? reminderTitle(r) : kindLabel(kind)}
            subtitle={[kindSub(kind), r ? tr('until {date}', { date: fmtDate(r.expiresAt) }) : tr('tap to add'), r?.source === 'bgtoll' ? 'BG TOLL' : ''].filter(Boolean).join(' · ')}
            right={
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: 8 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
                <T v="subhead" color={st.status === 'missing' ? t.text2 : color} style={{ fontWeight: st.status === 'missing' ? '400' : '600' }}>
                  {statusText(st)}
                </T>
              </View>
            }
            onPress={() => router.push({ pathname: '/reminder', params: r ? { id: r.id } : { kind } })}
          />
        );
      })}
      <Row icon="add" iconColor={t.gray} title={tr('Add reminder')} subtitle={tr('Casco, vehicle tax, anything with a date')} onPress={() => router.push('/reminder')} />
    </Section>
  );
}
