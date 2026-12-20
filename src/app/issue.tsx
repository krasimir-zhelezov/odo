import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { DateField } from '@/components/DateField';
import { close, Chips, Field, NoteField, Row, Section, Segmented, Sheet } from '@/components/ui';
import { confirmDestructive } from '@/lib/confirm';
import { CATEGORY_META, fmtDate, fmtMoney, num, todayISO } from '@/lib/format';
import { t as tr } from '@/lib/i18n';
import { issueStatus } from '@/lib/issues';
import { uid, useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { type Issue, type IssueKind, type IssueResolution, type IssueUrgency, PART_CATEGORIES, type PartCategory } from '@/lib/types';

// Quick picks for new items: a title and the category it belongs to.
const PRESETS: Record<IssueKind, { title: string; category: PartCategory }[]> = {
  problem: [
    { title: 'Overheating', category: 'Cooling' },
    { title: 'Coolant leak', category: 'Cooling' },
    { title: 'Oil leak', category: 'Oil & Fluids' },
    { title: 'Fuel leak or smell', category: 'Fuel System' },
    { title: 'Check engine light', category: 'Engine' },
    { title: 'Brakes squeal', category: 'Brakes' },
    { title: 'Vibration', category: 'Tires & Wheels' },
    { title: 'Battery drains', category: 'Battery & Electrical' },
    { title: 'Strange noise', category: 'Other' },
  ],
  upgrade: [
    { title: 'Sports seats', category: 'Interior' },
    { title: 'New speakers', category: 'Audio' },
    { title: 'New wheels', category: 'Tires & Wheels' },
    { title: 'Window tint', category: 'Body & Glass' },
    { title: 'LED lights', category: 'Battery & Electrical' },
  ],
};

export default function IssueForm() {
  const t = useTheme();
  const { id, kind: kindParam } = useLocalSearchParams<{ id?: string; kind?: IssueKind }>();
  const { data, activeCar, upsert, remove } = useStore();
  const existing = (data.issues ?? []).find((i) => i.id === id);
  const carId = existing?.carId ?? activeCar?.id;
  const fixedBy = existing?.partId ? data.parts.find((p) => p.id === existing.partId) : undefined;

  const [kind, setKind] = useState<IssueKind>(existing?.kind ?? kindParam ?? 'problem');
  const [title, setTitle] = useState(existing?.title ?? '');
  const [category, setCategory] = useState<PartCategory>(existing?.category ?? 'Other');
  const [urgency, setUrgency] = useState<IssueUrgency>(existing?.urgency ?? 'soon');
  const [date, setDate] = useState(existing?.date ?? todayISO());
  const [km, setKm] = useState(existing?.km ? String(existing.km) : '');
  const [note, setNote] = useState(existing?.note ?? '');

  if (!carId) return <Sheet title={tr('To do')}>{null}</Sheet>;

  /** The item as edited here. Closing fields come from the store, which the part form may have just changed. */
  const build = (patch?: Partial<Issue>): Issue => ({
    id: existing?.id ?? uid(),
    carId,
    kind,
    title: title.trim(),
    category,
    urgency: kind === 'problem' ? urgency : undefined,
    date,
    km: km ? num(km) : undefined,
    note: note.trim() || undefined,
    closedAt: existing?.closedAt,
    resolution: existing?.resolution,
    partId: existing?.partId,
    ...patch,
  });

  const save = () => {
    upsert('issues', build());
    close();
  };

  const closeAs = (resolution: IssueResolution) => {
    upsert('issues', build({ closedAt: todayISO(), resolution, partId: undefined }));
    close();
  };

  const fixWithPart = () => {
    // Keep what was typed here, then log the part; saving it closes this item.
    const item = build();
    upsert('issues', item);
    router.push({ pathname: '/part', params: { issueId: item.id } });
  };

  const isProblem = kind === 'problem';
  const presets = PRESETS[kind];
  const canSave = !!title.trim();
  return (
    <Sheet title={existing ? (isProblem ? tr('Problem') : tr('Upgrade')) : isProblem ? tr('Add Problem') : tr('Add Upgrade')} onSave={save} canSave={canSave}>
      <Segmented
        style={{ marginHorizontal: 16, marginBottom: 16 }}
        value={kind}
        onChange={setKind}
        options={[
          { label: tr('Problem'), value: 'problem' },
          { label: tr('Upgrade'), value: 'upgrade' },
        ]}
      />
      {!existing ? (
        <View style={{ marginBottom: 16 }}>
          <Chips
            options={presets.map((p) => tr(p.title))}
            value={title}
            onChange={(v) => {
              setTitle(v);
              const p = presets.find((x) => tr(x.title) === v);
              if (p) setCategory(p.category);
            }}
          />
        </View>
      ) : null}
      <Section>
        <Field label={isProblem ? tr('Problem') : tr('Upgrade')} value={title} onChangeText={setTitle} placeholder={isProblem ? tr('e.g. Coolant leak') : tr('e.g. Sports seats')} autoFocus={!existing} />
      </Section>
      <Section header={tr('Category')}>
        <View style={{ paddingVertical: 12 }}>
          <Chips options={[...PART_CATEGORIES]} value={category} onChange={setCategory} colorFor={(c) => CATEGORY_META[c].color} labelFor={(c) => tr(c)} />
        </View>
      </Section>
      {isProblem ? (
        <Section
          header={tr('How bad is it?')}
          footer={urgency === 'stop' ? tr('Shown in red at the top of your Garage until it’s fixed.') : urgency === 'soon' ? tr('Needs fixing soon, but the car is still safe to drive.') : tr('Not urgent: keep an eye on it.')}
        >
          <View style={{ padding: 12 }}>
            <Segmented
              value={urgency}
              onChange={setUrgency}
              options={[
                { label: tr('Watch'), value: 'watch' },
                { label: tr('Fix soon'), value: 'soon' },
                { label: tr('Don’t drive'), value: 'stop' },
              ]}
            />
          </View>
        </Section>
      ) : null}
      <Section>
        <DateField value={date} onChange={setDate} />
        <Field label={tr('Odometer')} value={km} onChangeText={setKm} placeholder={tr('Optional')} keyboardType="number-pad" suffix={tr('km')} />
        <NoteField value={note} onChangeText={setNote} />
      </Section>

      {existing?.closedAt ? (
        <Section header={tr('Status')}>
          <Row icon="checkmark-circle" iconColor={t.green} title={issueStatus(existing)} />
          {fixedBy ? (
            <Row
              icon={CATEGORY_META[fixedBy.category].icon}
              iconColor={CATEGORY_META[fixedBy.category].color}
              title={fixedBy.name}
              subtitle={`${fmtDate(fixedBy.date)} · ${fmtMoney(fixedBy.price + (fixedBy.labor ?? 0), data.settings.currency)}`}
              onPress={() => router.push({ pathname: '/part', params: { id: fixedBy.id } })}
            />
          ) : null}
          <Row icon="arrow-undo" iconColor={t.orange} title={tr('Reopen')} onPress={() => (upsert('issues', build({ closedAt: undefined, resolution: undefined, partId: undefined })), close())} />
        </Section>
      ) : existing ? (
        <Section header={tr('Close')} footer={tr('Log the part and work in your maintenance log, and this item closes with a link to it.')}>
          <Row icon="construct" iconColor={t.indigo} title={isProblem ? tr('Fix with a part…') : tr('Log the part…')} onPress={canSave ? fixWithPart : undefined} />
          <Row icon="checkmark-circle" iconColor={t.green} title={isProblem ? tr('Fixed, no part to log') : tr('Done, no part to log')} onPress={canSave ? () => closeAs('done') : undefined} />
          {isProblem ? <Row icon="sunny" iconColor={t.orange} title={tr('It went away')} onPress={canSave ? () => closeAs('gone') : undefined} /> : null}
          <Row icon="close-circle" iconColor={t.gray} title={isProblem ? tr('Won’t fix') : tr('Won’t do it')} onPress={canSave ? () => closeAs('dropped') : undefined} />
        </Section>
      ) : null}

      {existing ? (
        <Section>
          <Row
            title={isProblem ? tr('Delete Problem') : tr('Delete Upgrade')}
            destructive
            onPress={async () => {
              if (await confirmDestructive(tr('Delete this item?'), tr('This cannot be undone.'))) {
                remove('issues', existing.id);
                // The part it was fixed with stays in the log; only the link goes.
                if (fixedBy) upsert('parts', { ...fixedBy, issueId: undefined });
                close();
              }
            }}
          />
        </Section>
      ) : null}
    </Sheet>
  );
}
