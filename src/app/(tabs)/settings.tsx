import { exchangeCodeAsync, ResponseType, useAuthRequest } from 'expo-auth-session';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Platform, Share, Switch, TextInput, View } from 'react-native';
import { Button, Chips, Field, Row, Screen, Section, Segmented, T } from '@/components/ui';
import { autoDriveSupported } from '@/lib/autodrive';
import { confirmDestructive, notify } from '@/lib/confirm';
import { demoData } from '@/lib/demo';
import { fetchProfile, SPOTIFY_DISCOVERY, SPOTIFY_SCOPES, spotifyRedirectUri } from '@/lib/spotify';
import { emptyData, useStore } from '@/lib/store';
import { font, type, useTheme } from '@/lib/theme';
import type { Data } from '@/lib/types';
import { plural, t as tr } from '@/lib/i18n';
import { appVersion, fetchUpdate, promptUpdate } from '@/lib/updates';

const CURRENCIES = ['€', '$', '£', 'лв ', 'CHF ', 'zł ', 'kr '];

export default function Settings() {
  const t = useTheme();
  const { data, setSettings, replaceAll } = useStore();
  const [importText, setImportText] = useState('');
  const [showImport, setShowImport] = useState(false);
  const counts = [
    plural(data.cars.length, '{n} car', '{n} cars'),
    plural(data.fuel.length, '{n} fill-up', '{n} fill-ups'),
    plural(data.parts.length, '{n} part', '{n} parts'),
    plural(data.mileage.length, '{n} reading', '{n} readings'),
    plural(data.journeys.length, '{n} journey', '{n} journeys'),
  ].join(' · ');

  const experimentalOn = [data.settings.autoDrive, data.settings.receiptScan].filter((on) => on === true).length;

  const exportData = async () => {
    const json = JSON.stringify(data, null, 2);
    const name = `odo-backup-${new Date().toISOString().slice(0, 10)}.json`;
    if (Platform.OS === 'web') {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      a.download = name;
      a.click();
      URL.revokeObjectURL(a.href);
    } else {
      await Share.share({ message: json, title: name });
    }
  };

  const doImport = async (raw: string) => {
    try {
      const parsed = JSON.parse(raw) as Data;
      if (!Array.isArray(parsed.cars)) throw new Error(tr('Not an Odo backup file.'));
      if (await confirmDestructive(tr('Replace all data?'), tr('Your current data will be replaced by the backup.'), tr('Replace'))) {
        replaceAll(parsed);
        setShowImport(false);
        setImportText('');
        notify(tr('Backup restored'));
      }
    } catch (e) {
      notify(tr('Import failed'), e instanceof Error ? e.message : String(e));
    }
  };

  const importData = () => {
    if (Platform.OS === 'web') {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'application/json,.json';
      input.onchange = async () => {
        const f = input.files?.[0];
        if (f) doImport(await f.text());
      };
      input.click();
    } else setShowImport((v) => !v);
  };

  return (
    <Screen title={tr('Settings')}>
      <Section header={tr('Language')} footer={tr('“System” follows your phone’s language.')}>
        <View style={{ padding: 12 }}>
          <Segmented
            value={data.settings.language ?? 'system'}
            onChange={(language) => setSettings({ language })}
            options={[
              { label: tr('System'), value: 'system' },
              { label: 'English', value: 'en' },
              { label: 'Български', value: 'bg' },
            ]}
          />
        </View>
      </Section>

      <Section header={tr('Appearance')} footer={tr('“System” follows your phone’s light or dark mode.')}>
        <View style={{ padding: 12 }}>
          <Segmented
            value={data.settings.appearance ?? 'system'}
            onChange={(appearance) => setSettings({ appearance })}
            options={[
              { label: tr('System'), value: 'system' },
              { label: tr('Light'), value: 'light' },
              { label: tr('Dark'), value: 'dark' },
            ]}
          />
        </View>
      </Section>

      <Section header={tr('Currency')}>
        <View style={{ paddingVertical: 12 }}>
          <Chips options={CURRENCIES} value={data.settings.currency} onChange={(currency) => setSettings({ currency })} />
        </View>
      </Section>

      <SpotifySection />

      <Section header={tr('Data')} footer={`${tr('Stored only on this device.')} ${counts}.`}>
        <Row icon="share-outline" iconColor={t.tint} title={tr('Export Backup')} onPress={exportData} />
        <Row icon="download-outline" iconColor={t.green} title={tr('Restore Backup')} onPress={importData} />
        {showImport ? (
          <View style={{ padding: 16, gap: 10 }}>
            <TextInput
              value={importText}
              onChangeText={setImportText}
              multiline
              placeholder={tr('Paste backup JSON here')}
              placeholderTextColor={t.text3}
              style={[type.footnote, { minHeight: 120, color: t.text, fontFamily: font, backgroundColor: t.fill, borderRadius: 10, padding: 10, textAlignVertical: 'top' }]}
            />
            <Button title={tr('Restore')} onPress={() => doImport(importText)} disabled={!importText} />
          </View>
        ) : null}
        <Row icon="sparkles" iconColor={t.purple} title={tr('Add Demo Car')} subtitle={tr('A sample car with a year of logs')} onPress={() => replaceAll(demoData(data))} />
        <Row
          title={tr('Erase All Data')}
          destructive
          onPress={async () => {
            if (await confirmDestructive(tr('Erase everything?'), tr('All cars, logs and journeys will be permanently deleted from this device. Export a backup first if you want to keep them.'), tr('Erase'))) {
              replaceAll(emptyData());
            }
          }}
        />
      </Section>

      {autoDriveSupported ? (
        <Section footer={tr('New features that are still being tried out. They may change or be removed.')}>
          <Row
            icon="flask"
            iconColor={t.orange}
            title={tr('Experimental Features')}
            value={experimentalOn ? tr('{n} on', { n: experimentalOn }) : tr('Off')}
            onPress={() => router.push('/experimental')}
          />
        </Section>
      ) : null}

      <Section
        header={tr('About')}
        footer={tr('Odo keeps your data on this device. No account, no servers, no tracking. Spotify is optional and talks directly to Spotify from your device. The update check only asks GitHub for the latest version number.')}
      >
        <Row icon="car-sport" iconColor={t.gray} title="Odo" value={appVersion} />
        {Platform.OS !== 'web' ? <UpdateRows /> : null}
      </Section>
    </Screen>
  );
}

function UpdateRows() {
  const t = useTheme();
  const { data, setSettings } = useStore();
  const [checking, setChecking] = useState(false);
  const check = async () => {
    setChecking(true);
    try {
      const u = await fetchUpdate();
      if (u) promptUpdate(u, false);
      else notify(tr('Odo is up to date'), tr('You have the latest version, {v}.', { v: appVersion }));
    } catch {
      notify(tr('Could not check for updates'), tr('Check your internet connection and try again.'));
    } finally {
      setChecking(false);
    }
  };
  return (
    <>
      <Row
        icon="cloud-download"
        iconColor={t.tint}
        title={tr('Check for Updates')}
        value={checking ? tr('Checking…') : undefined}
        onPress={checking ? undefined : check}
      />
      <Row
        icon="notifications"
        iconColor={t.green}
        title={tr('Check automatically')}
        subtitle={tr('Ask when a new version is out')}
        right={
          <Switch
            value={data.settings.updateCheck !== false}
            onValueChange={(v) => setSettings({ updateCheck: v })}
          />
        }
      />
    </>
  );
}

function SpotifySection() {
  const t = useTheme();
  const { data, setSettings } = useStore();
  const [clientId, setClientId] = useState(data.settings.spotifyClientId ?? '');
  const redirectUri = spotifyRedirectUri();
  const [request, response, promptAsync] = useAuthRequest(
    { clientId: clientId || 'missing', scopes: SPOTIFY_SCOPES, usePKCE: true, responseType: ResponseType.Code, redirectUri },
    SPOTIFY_DISCOVERY,
  );

  useEffect(() => {
    if (response?.type !== 'success' || !request?.codeVerifier) return;
    (async () => {
      try {
        const tok = await exchangeCodeAsync(
          { clientId, code: response.params.code, redirectUri, extraParams: { code_verifier: request.codeVerifier! } },
          SPOTIFY_DISCOVERY,
        );
        const profile = await fetchProfile(tok.accessToken).catch(() => null);
        setSettings({
          spotifyClientId: clientId,
          spotify: {
            accessToken: tok.accessToken,
            refreshToken: tok.refreshToken,
            expiresAt: Date.now() + (tok.expiresIn ?? 3600) * 1000,
            displayName: profile?.display_name ?? profile?.id,
          },
        });
      } catch (e) {
        notify(tr('Spotify login failed'), e instanceof Error ? e.message : String(e));
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [response]);

  if (data.settings.spotify) {
    return (
      <Section header="Spotify" footer={tr('Songs you play during a journey are attached to it automatically when you stop recording.')}>
        <Row icon="musical-notes" iconColor={t.spotify} title={tr('Connected')} subtitle={data.settings.spotify.displayName} />
        <Row title={tr('Disconnect Spotify')} destructive onPress={() => setSettings({ spotify: undefined })} />
      </Section>
    );
  }

  const onLocalhost = Platform.OS === 'web' && window.location.hostname === 'localhost';
  return (
    <Section
      header="Spotify"
      footer={tr('1. Create an app at developer.spotify.com/dashboard (Web API).\n2. Add this Redirect URI: {uri}\n3. Paste the Client ID above and connect.', { uri: redirectUri }) + (onLocalhost ? '\n\n' + tr('Spotify rejects "localhost": open this page at http://127.0.0.1 instead.') : '')}
    >
      <Field label="Client ID" value={clientId} onChangeText={setClientId} placeholder={tr('Spotify app Client ID')} autoCapitalize="none" autoCorrect={false} />
      <Row
        icon="musical-notes"
        iconColor={t.spotify}
        title={tr('Connect Spotify')}
        onPress={() => {
          if (!clientId.trim()) return notify(tr('Client ID needed'), tr('Paste your Spotify app Client ID first.'));
          setSettings({ spotifyClientId: clientId.trim() });
          promptAsync();
        }}
      />
      <Row icon="open-outline" iconColor={t.gray} title={tr('Open Spotify Dashboard')} onPress={() => Linking.openURL('https://developer.spotify.com/dashboard')} />
    </Section>
  );
}
