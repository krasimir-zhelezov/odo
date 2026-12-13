import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import React, { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { Button, close, haptic, T } from '@/components/ui';
import { notify } from '@/lib/confirm';
import { fmtDate } from '@/lib/format';
import { emitOfficialResult, injectedScript, OFFICIAL_URLS, OfficialKind, OfficialResult, parseInspection, parseInsurance } from '@/lib/officialCheck';
import { KIND_META, kindLabel, normalizePlate, scheduleReminder } from '@/lib/reminders';
import { uid, useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import type { Reminder } from '@/lib/types';
import { t as tr } from '@/lib/i18n';

/**
 * Shows the official check page inside the app with the plate pre-filled.
 * The user solves the security code and taps search; the app reads the result.
 */
export default function OfficialCheck() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { kind = 'insurance', carId } = useLocalSearchParams<{ kind?: OfficialKind; carId?: string }>();
  const { data, activeCar, upsert } = useStore();
  const car = data.cars.find((c) => c.id === carId) ?? activeCar;
  const meta = KIND_META[kind];
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<OfficialResult | null>(null);
  const insurancePages = useRef(0);
  const web = useRef<React.ComponentRef<typeof WebView>>(null);
  const plate = car?.plate ? normalizePlate(car.plate) : '';
  const script = useMemo(() => injectedScript(kind, car?.plate ?? ''), [kind, car?.plate]);

  const onMessage = (e: WebViewMessageEvent) => {
    let msg: { type: string; data?: Record<string, unknown>; text?: string };
    try {
      msg = JSON.parse(e.nativeEvent.data);
    } catch {
      return;
    }
    if (msg.type === 'inspection' && msg.data) {
      haptic('success');
      setResult(parseInspection(msg.data));
    } else if (msg.type === 'insurance-page' && typeof msg.text === 'string') {
      // The first page is the empty form; results arrive after the user submits it.
      insurancePages.current += 1;
      if (insurancePages.current < 2) return;
      const r = parseInsurance(msg.text);
      if (r) {
        haptic(r.found ? 'success' : 'warning');
        setResult(r);
      }
    }
  };

  const use = async () => {
    if (!result?.expiresAt || !car) return;
    // An open reminder form takes the result (so the user can review and save it).
    if (emitOfficialResult(result)) return close();

    // Opened directly: save it as the car's reminder for this kind.
    const existing = (data.reminders ?? [])
      .filter((r) => r.carId === car.id && r.kind === kind)
      .sort((a, b) => b.expiresAt.localeCompare(a.expiresAt))[0];
    const base: Reminder = existing && existing.expiresAt <= result.expiresAt ? existing : { id: uid(), carId: car.id, kind, expiresAt: result.expiresAt };
    const next: Reminder = {
      ...base,
      validFrom: result.validFrom ?? base.validFrom,
      expiresAt: result.expiresAt,
      provider: result.provider ?? base.provider,
      number: result.number ?? base.number,
      note: result.extra ? [base.note, result.extra].filter(Boolean).join('\n') : base.note,
      source: 'official',
      checkedAt: Date.now(),
    };
    next.notificationIds = await scheduleReminder(next, car).catch(() => base.notificationIds);
    upsert('reminders', next);
    notify(tr('{name} saved', { name: kindLabel(kind) }), tr('Valid until {date}.', { date: fmtDate(result.expiresAt) }));
    close();
  };

  if (!car?.plate) {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center', padding: 32 }}>
        <T v="title3" style={{ textAlign: 'center' }}>
          {tr('Plate number needed')}
        </T>
        <T color={t.text2} style={{ textAlign: 'center', marginVertical: 12 }}>
          {tr('Add the registration plate in the car details first.')}
        </T>
        <Button title={tr('Close')} onPress={close} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <View style={[s.header, { paddingTop: insets.top + 8, borderBottomColor: t.separator, backgroundColor: t.card }]}>
        <Pressable onPress={close} hitSlop={10}>
          <T color={t.tint}>{tr('Close')}</T>
        </Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <T v="headline" numberOfLines={1}>
            {meta.bg}
          </T>
          <T v="caption" color={t.text2} numberOfLines={1}>
            {meta.officialName}
          </T>
        </View>
        {loading ? <ActivityIndicator /> : <View style={{ width: 40 }} />}
      </View>

      <View style={[s.banner, { backgroundColor: meta.color + '1A' }]}>
        <Ionicons name="information-circle" size={18} color={meta.color} />
        <T v="footnote" style={{ flex: 1, marginLeft: 8 }}>
          {kind === 'inspection'
            ? tr('{plate} is filled in. Type the code from the picture and tap “Провери”.', { plate })
            : tr('{plate} is filled in. Tick “Натисни за проверка”, then tap “търси”.', { plate })}
        </T>
      </View>

      <WebView
        ref={web}
        source={{ uri: OFFICIAL_URLS[kind] }}
        injectedJavaScript={script}
        onMessage={onMessage}
        onLoadStart={() => setLoading(true)}
        onLoadEnd={() => {
          setLoading(false);
          // Backup in case the platform skipped injectedJavaScript; the script ignores a second run.
          web.current?.injectJavaScript(script);
        }}
        javaScriptEnabled
        domStorageEnabled
        sharedCookiesEnabled
        setSupportMultipleWindows={false}
        style={{ flex: 1, backgroundColor: '#fff' }}
      />

      {result ? (
        <View style={[s.result, { backgroundColor: t.card, paddingBottom: insets.bottom + 16, shadowColor: '#000' }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
            <Ionicons
              name={result.found ? 'checkmark-circle' : 'alert-circle'}
              size={26}
              color={result.found && result.expiresAt && result.expiresAt >= new Date().toISOString().slice(0, 10) ? t.green : t.orange}
            />
            <T v="headline" style={{ marginLeft: 8, flex: 1 }}>
              {result.found && result.expiresAt ? tr('Valid until {date}', { date: fmtDate(result.expiresAt) }) : result.message}
            </T>
            <Pressable onPress={() => setResult(null)} hitSlop={10}>
              <Ionicons name="close-circle" size={24} color={t.text3} />
            </Pressable>
          </View>
          {result.found ? (
            <T v="subhead" color={t.text2} style={{ marginBottom: 14 }}>
              {[result.message, result.validFrom ? tr('from {date}', { date: fmtDate(result.validFrom) }) : null, result.provider, result.number, result.extra].filter(Boolean).join(' · ')}
            </T>
          ) : null}
          {result.found && result.expiresAt ? (
            <Button title={tr('Use this date')} icon="checkmark" color={meta.color} onPress={use} />
          ) : (
            <T v="footnote" color={t.text2}>
              {tr('Check the page above, or close and enter the date yourself.')}
            </T>
          )}
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  banner: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10 },
  result: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: 20,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    shadowOpacity: 0.2,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: -4 },
    elevation: 12,
  },
});
