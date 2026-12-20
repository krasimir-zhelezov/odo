import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as WebBrowser from 'expo-web-browser';
import { useEffect } from 'react';
import { ActivityIndicator, Appearance, AppState, Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
// Importing tracker and autodrive also registers their background location tasks at startup.
import { syncAutoDrive } from '@/lib/autodrive';
import { resolveLang, setLang } from '@/lib/i18n';
import { StoreProvider, useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { restoreActive } from '@/lib/tracker';
import { checkOnLaunch, promptUpdate } from '@/lib/updates';

WebBrowser.maybeCompleteAuthSession();

function Root() {
  const t = useTheme();
  const { ready, data } = useStore();
  // Set the language before any screen renders so every t() call uses it.
  setLang(resolveLang(data.settings.language));
  const appearance = data.settings.appearance ?? 'system';

  // On iOS/Android also force the native side, so date pickers, alerts and web pages follow the choice.
  useEffect(() => {
    if (Platform.OS !== 'web') Appearance.setColorScheme(appearance === 'system' ? 'auto' : appearance);
  }, [appearance]);

  useEffect(() => {
    restoreActive();
  }, []);

  // Keep drive detection in step with the setting, and repair it each time the app comes back.
  const autoDrive = ready ? data.settings.autoDrive === true : undefined;
  useEffect(() => {
    if (autoDrive === undefined) return;
    syncAutoDrive(autoDrive).catch(() => {});
    if (!autoDrive) return;
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') syncAutoDrive(true).catch(() => {});
    });
    return () => sub.remove();
  }, [autoDrive]);

  const updateCheck = ready && data.settings.updateCheck !== false;
  useEffect(() => {
    if (!updateCheck) return;
    let live = true;
    // Give the first screen a moment before any alert.
    const id = setTimeout(() => {
      checkOnLaunch().then((u) => {
        if (u && live) promptUpdate(u, true);
      });
    }, 2500);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [updateCheck]);

  useEffect(() => {
    if (Platform.OS === 'web') {
      document.body.style.backgroundColor = t.bg;
      document.documentElement.style.colorScheme = t.dark ? 'dark' : 'light';
    }
  }, [t]);

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: t.bg }}>
        <ActivityIndicator />
      </View>
    );
  }

  const sheet = { presentation: Platform.OS === 'ios' ? ('modal' as const) : ('card' as const) };
  return (
    <>
      <StatusBar style={t.dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="car" options={sheet} />
        <Stack.Screen name="mileage" options={sheet} />
        <Stack.Screen name="part" options={sheet} />
        <Stack.Screen name="issue" options={sheet} />
        <Stack.Screen name="fuel" options={sheet} />
        <Stack.Screen name="reminder" options={sheet} />
        <Stack.Screen name="check" options={{ presentation: Platform.OS === 'ios' ? 'fullScreenModal' : 'card' }} />
        <Stack.Screen name="journey/[id]" options={sheet} />
        <Stack.Screen name="heatmap" options={sheet} />
        <Stack.Screen name="experimental" options={sheet} />
        <Stack.Screen name="share" options={sheet} />
        <Stack.Screen name="detected" options={{ ...sheet, gestureEnabled: false }} />
        <Stack.Screen name="spotify-auth" />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <Root />
      </StoreProvider>
    </SafeAreaProvider>
  );
}
