import DateTimePicker from '@react-native-community/datetimepicker';
import React, { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { fmtDate } from '@/lib/format';
import { getLocale, t as tr } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { styles, T } from './ui';

const toISO = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromISO = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

/** Native date row: compact picker on iOS, system dialog on Android. */
export function DateField({ label = tr('Date'), value, onChange }: { label?: string; value: string; onChange: (iso: string) => void }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  if (Platform.OS === 'ios') {
    return (
      <View style={styles.row}>
        <T style={{ flex: 1 }}>{label}</T>
        <DateTimePicker value={fromISO(value)} mode="date" display="compact" locale={getLocale()} themeVariant={t.dark ? 'dark' : 'light'} onChange={(_, d) => d && onChange(toISO(d))} />
      </View>
    );
  }
  return (
    <>
      <Pressable style={styles.row} onPress={() => setOpen(true)}>
        <T style={{ flex: 1 }}>{label}</T>
        <View style={{ backgroundColor: t.fill, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 }}>
          <T>{fmtDate(fromISO(value).getTime())}</T>
        </View>
      </Pressable>
      {open ? (
        <DateTimePicker
          value={fromISO(value)}
          mode="date"
          onChange={(e, d) => {
            setOpen(false);
            if (e.type === 'set' && d) onChange(toISO(d));
          }}
        />
      ) : null}
    </>
  );
}
