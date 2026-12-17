import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import React, { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { DateField } from '@/components/DateField';
import { Button, Chips, close, Field, NoteField, Row, Section, Sheet, T, Toggle } from '@/components/ui';
import { confirmDestructive, notify } from '@/lib/confirm';
import { fmtDate, num, todayISO } from '@/lib/format';
import { onOfficialResult } from '@/lib/officialCheck';
import { addPreset, cancelReminder, checkVignette, KIND_META, kindLabel, kindSub, normalizePlate, scheduleReminder, statusOf, statusText } from '@/lib/reminders';
import { uid, useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import type { Reminder, ReminderKind } from '@/lib/types';
import { t as tr } from '@/lib/i18n';

const KINDS = Object.keys(KIND_META) as ReminderKind[];
const defaultPreset = (k: ReminderKind) => KIND_META[k].presets.find((p) => p.months === 12) ?? KIND_META[k].presets.at(-1) ?? { months: 12 };

export default function ReminderForm() {
  const t = useTheme();
  const params = useLocalSearchParams<{ id?: string; kind?: ReminderKind }>();
  const { data, activeCar, upsert, remove } = useStore();
  const existing = (data.reminders ?? []).find((r) => r.id === params.id);
  const car = data.cars.find((c) => c.id === (existing?.carId ?? activeCar?.id));
  const cur = data.settings.currency;

  const [kind, setKind] = useState<ReminderKind>(existing?.kind ?? params.kind ?? 'inspection');
  const [title, setTitle] = useState(existing?.title ?? '');
  const [validFrom, setValidFrom] = useState(existing?.validFrom ?? todayISO());
  const [expiresAt, setExpiresAt] = useState(existing?.expiresAt ?? addPreset(todayISO(), defaultPreset(kind)));
  const [price, setPrice] = useState(existing?.price != null ? String(existing.price) : '');
  const [provider, setProvider] = useState(existing?.provider ?? '');
  const [number, setNumber] = useState(existing?.number ?? '');
  const [note, setNote] = useState(existing?.note ?? '');
  const [notifyOn, setNotifyOn] = useState(existing ? (existing.notificationIds?.length ?? 0) > 0 || !existing.notificationIds : true);
  const [source, setSource] = useState<Reminder['source']>(existing?.source ?? 'manual');
  const [checking, setChecking] = useState(false);
  const [checkMsg, setCheckMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Results from the in-app official check fill this form for review.
  useEffect(
    () =>
      onOfficialResult((r) => {
        if (!r.expiresAt) return;
        setKind(r.kind);
        if (r.validFrom) setValidFrom(r.validFrom);
        setExpiresAt(r.expiresAt);
        if (r.provider) setProvider(r.provider);
        if (r.number) setNumber(r.number);
        if (r.extra) setNote((n) => (n.includes(r.extra!) ? n : [n, r.extra].filter(Boolean).join('\n')));
        setSource('official');
        setCheckMsg(tr('Filled from the official check: valid until {date}. Review and tap Save.', { date: fmtDate(r.expiresAt) }));
      }),
    [],
  );

  if (!car) return <Sheet title={tr('Reminder')}>{null}</Sheet>;
  const meta = KIND_META[kind];

  const save = async () => {
    setSaving(true);
    const r: Reminder = {
      id: existing?.id ?? uid(),
      carId: car.id,
      kind,
      title: kind === 'custom' ? title.trim() || tr('Reminder') : undefined,
      validFrom,
      expiresAt,
      price: price ? num(price) : undefined,
      provider: provider.trim() || undefined,
      number: number.trim() || undefined,
      note: note.trim() || undefined,
      source,
      checkedAt: existing?.checkedAt,
      notificationIds: existing?.notificationIds,
    };
    // Save and close straight away; notifications are scheduled in the background
    // (slow on some Android phones) and their ids stored when ready.
    upsert('reminders', r);
    close();
    const previous = r.notificationIds;
    (notifyOn ? scheduleReminder(r, car) : cancelReminder(r).then(() => []))
      .catch(() => previous ?? []) // notifications are optional; keep the reminder anyway
      .then((notificationIds) => upsert('reminders', { ...r, notificationIds }));
  };

  const runVignetteCheck = async () => {
    if (!car.plate) return notify(tr('Plate number needed'), tr('Add the registration plate in the car details first.'));
    setChecking(true);
    setCheckMsg(null);
    try {
      const res = await checkVignette(car.plate);
      if (res.found && res.expiresAt) {
        if (res.validFrom) setValidFrom(res.validFrom);
        setExpiresAt(res.expiresAt);
        if (res.number) setNumber(res.number);
        if (res.price != null) setPrice(String(res.price));
        setProvider('BG TOLL');
        setSource('bgtoll');
        setCheckMsg(tr('Found a valid vignette until {date}{status}. Tap Save to keep it.', { date: fmtDate(res.expiresAt), status: res.status ? ` · ${res.status}` : '' }));
      } else setCheckMsg(res.message ?? tr('No valid vignette found.'));
    } catch (e) {
      setCheckMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setChecking(false);
    }
  };

  const openOfficial = async () => {
    if (!meta.officialUrl) return;
    if (Platform.OS !== 'web' && (kind === 'insurance' || kind === 'inspection')) {
      if (!car.plate) return notify(tr('Plate number needed'), tr('Add the registration plate in the car details first.'));
      return router.push({ pathname: '/check', params: { kind, carId: car.id } });
    }
    if (car.plate) await Clipboard.setStringAsync(normalizePlate(car.plate)).catch(() => {});
    if (Platform.OS === 'web') window.open(meta.officialUrl, '_blank', 'noopener');
    else await WebBrowser.openBrowserAsync(meta.officialUrl);
  };

  const st = statusOf({ ...(existing ?? { id: '', carId: '', kind }), expiresAt } as Reminder);
  const stColor = st.status === 'expired' ? t.red : st.status === 'soon' ? t.orange : t.green;

  return (
    <Sheet title={existing ? kindLabel(kind) : tr('New Reminder')} onSave={save} canSave={!!expiresAt && !saving}>
      {!existing ? (
        <View style={{ marginBottom: 20 }}>
          <Chips
            options={KINDS}
            value={kind}
            labelFor={kindLabel}
            onChange={(k) => {
              setKind(k);
              setExpiresAt(addPreset(validFrom, defaultPreset(k)));
            }}
            colorFor={(k) => KIND_META[k].color}
          />
        </View>
      ) : null}

      <View style={{ marginHorizontal: 20, marginBottom: 16 }}>
        <T v="title2">{kind === 'custom' && title ? title : kindLabel(kind)}</T>
        <T v="subhead" color={t.text2}>
          {[kindSub(kind), car.name].filter(Boolean).join(' · ')}
          {car.plate ? ` · ${car.plate}` : ''}
        </T>
        <T v="subhead" color={stColor} style={{ marginTop: 4, fontWeight: '600' }}>
          {statusText(st)}
        </T>
      </View>

      {meta.autoCheck ? (
        <Section
          header={tr('Check online')}
          footer={checkMsg ?? tr('Looks up {plate} in the official BG TOLL register. Only runs when you tap it.', { plate: car.plate ? normalizePlate(car.plate) : tr('your plate') })}
        >
          <View style={{ padding: 12 }}>
            <Button title={tr('Check BG TOLL now')} icon="cloud-download-outline" color={meta.color} onPress={runVignetteCheck} loading={checking} />
          </View>
        </Section>
      ) : meta.officialUrl ? (
        <Section
          header={tr('Check online')}
          footer={
            checkMsg ??
            (Platform.OS === 'web'
              ? tr('Opens the {name} check in a new tab with your plate copied. Solve the security code there, then enter the date below.', { name: meta.officialName ?? '' })
              : tr('Opens the official {name} check with your plate filled in. You solve the security code; the app reads the date.', { name: meta.officialName ?? '' }))
          }
        >
          <Row icon={Platform.OS === 'web' ? 'open-outline' : 'search'} iconColor={meta.color} title={tr('Check with {name}', { name: meta.officialName ?? '' })} onPress={openOfficial} />
        </Section>
      ) : null}

      <Section header={tr('Validity')}>
        {kind === 'custom' ? <Field label={tr('Title')} value={title} onChangeText={setTitle} placeholder={tr('e.g. First aid kit')} /> : null}
        <DateField label={tr('Valid from')} value={validFrom} onChange={setValidFrom} />
        <View style={{ paddingVertical: 10 }}>
          <Chips
            options={meta.presets.map((p) => p.label)}
            value={meta.presets.find((p) => addPreset(validFrom, p) === expiresAt)?.label}
            onChange={(label) => setExpiresAt(addPreset(validFrom, meta.presets.find((p) => p.label === label)!))}
            colorFor={() => meta.color}
            labelFor={(l) => tr(l)}
          />
        </View>
        <DateField label={tr('Valid until')} value={expiresAt} onChange={setExpiresAt} />
      </Section>

      <Section header={tr('Details')}>
        <Field label={tr('Price')} value={price} onChangeText={setPrice} placeholder={tr('Optional')} keyboardType="decimal-pad" suffix={cur} />
        <Field
          label={tr(kind === 'inspection' ? 'Station' : kind === 'vignette' ? 'Seller' : kind === 'extinguisher' ? 'Service company' : 'Insurer')}
          value={provider}
          onChangeText={setProvider}
          placeholder={tr('Optional')}
        />
        <Field label={tr(kind === 'vignette' ? 'Vignette no.' : kind === 'insurance' || kind === 'casco' ? 'Policy no.' : 'Document no.')} value={number} onChangeText={setNumber} placeholder={tr('Optional')} autoCapitalize="characters" />
        <NoteField value={note} onChangeText={setNote} />
      </Section>

      <Section
        footer={
          Platform.OS === 'web'
            ? tr('Phone notifications are only available in the iOS and Android apps. On the web, expiring documents are highlighted in the Garage tab.')
            : tr('You’ll get a notification 30, 7 and 1 day before, and on the day it expires.')
        }
      >
        <Toggle label={tr('Notify me')} value={notifyOn} onChange={setNotifyOn} />
      </Section>

      {existing ? (
        <Section>
          <Row
            title={tr('Delete Reminder')}
            destructive
            onPress={async () => {
              if (await confirmDestructive(tr('Delete reminder?'), tr('Scheduled notifications will be cancelled.'))) {
                await cancelReminder(existing);
                remove('reminders', existing.id);
                close();
              }
            }}
          />
        </Section>
      ) : null}
    </Sheet>
  );
}
