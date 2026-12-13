import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { haptic, T } from './ui';

/** Horizontal pill switcher between cars + add button. */
export function CarSwitcher() {
  const t = useTheme();
  const { data, activeCar, setSettings } = useStore();
  if (data.cars.length === 0) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingBottom: 16 }}>
      {data.cars.map((c) => {
        const on = c.id === activeCar?.id;
        return (
          <Pressable
            key={c.id}
            onPress={() => (haptic(), setSettings({ activeCarId: c.id }))}
            style={[s.pill, { backgroundColor: on ? t.text : t.card }]}
          >
            <View style={[s.dot, { backgroundColor: c.color }]} />
            <T v="subhead" color={on ? t.bg : t.text} style={{ fontWeight: '600' }}>
              {c.name}
            </T>
          </Pressable>
        );
      })}
      <Pressable onPress={() => router.push('/car')} style={[s.pill, { backgroundColor: t.card }]}>
        <Ionicons name="add" size={18} color={t.tint} />
      </Pressable>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 36, paddingHorizontal: 14, borderRadius: 18 },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
