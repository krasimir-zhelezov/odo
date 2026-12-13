import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { Tabs } from 'expo-router';
import { Platform, StyleSheet, View } from 'react-native';
import { font, useTheme } from '@/lib/theme';
import { useStore } from '@/lib/store';
import { useActiveJourney } from '@/lib/tracker';
import { t as tr } from '@/lib/i18n';

export default function TabsLayout() {
  const t = useTheme();
  const active = useActiveJourney();
  useStore(); // re-render tab titles when the language changes
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: t.tint,
        tabBarInactiveTintColor: t.gray,
        tabBarLabelStyle: { fontFamily: font, fontSize: 10, fontWeight: '500' },
        tabBarStyle: {
          position: 'absolute',
          borderTopColor: t.separator,
          borderTopWidth: StyleSheet.hairlineWidth,
          backgroundColor: Platform.OS === 'ios' ? 'transparent' : t.tabBar,
          elevation: 0,
        },
        tabBarBackground: () =>
          Platform.OS === 'ios' ? (
            <BlurView tint={t.dark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'} intensity={100} style={StyleSheet.absoluteFill} />
          ) : Platform.OS === 'web' ? (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: t.tabBar, backdropFilter: 'saturate(180%) blur(20px)' } as object]} />
          ) : null,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: tr('Garage'), tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? 'car-sport' : 'car-sport-outline'} size={26} color={color as string} /> }}
      />
      <Tabs.Screen
        name="logs"
        options={{ title: tr('Logs'), tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? 'list' : 'list-outline'} size={26} color={color as string} /> }}
      />
      <Tabs.Screen
        name="drive"
        options={{
          title: tr('Drive'),
          tabBarBadge: active ? '●' : undefined,
          tabBarBadgeStyle: { backgroundColor: t.red, fontSize: 8, minWidth: 14, maxHeight: 14, lineHeight: 13 },
          tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? 'navigate' : 'navigate-outline'} size={25} color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{ title: tr('Settings'), tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? 'settings' : 'settings-outline'} size={25} color={color as string} /> }}
      />
    </Tabs>
  );
}
