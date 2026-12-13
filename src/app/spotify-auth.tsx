import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useTheme } from '@/lib/theme';

// Spotify redirects here after login. On web this closes the login popup and hands the code
// back to the Settings screen; on native the auth session usually intercepts it first.
WebBrowser.maybeCompleteAuthSession();

export default function SpotifyAuth() {
  const t = useTheme();
  useEffect(() => {
    const id = setTimeout(() => router.replace('/settings'), 800);
    return () => clearTimeout(id);
  }, []);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: t.bg }}>
      <ActivityIndicator />
    </View>
  );
}
