import React from 'react';
import { View } from 'react-native';
import { getLocale, t as tr } from '@/lib/i18n';
import { font, useTheme } from '@/lib/theme';
import { styles, T } from './ui';

/** Web date row: uses the browser's native <input type="date">. */
export function DateField({ label = tr('Date'), value, onChange }: { label?: string; value: string; onChange: (iso: string) => void }) {
  const t = useTheme();
  return (
    <View style={styles.row}>
      <T style={{ flex: 1 }}>{label}</T>
      <input
        type="date"
        lang={getLocale()}
        value={value}
        onChange={(e) => e.target.value && onChange(e.target.value)}
        style={{
          background: t.fill,
          color: t.text,
          border: 'none',
          borderRadius: 8,
          padding: '5px 10px',
          fontSize: 17,
          fontFamily: font,
          colorScheme: t.dark ? 'dark' : 'light',
          outline: 'none',
        }}
      />
    </View>
  );
}
