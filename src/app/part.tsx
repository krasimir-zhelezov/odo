import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { DateField } from '@/components/DateField';
import { close, Chips, Field, NoteField, Row, Section, Sheet } from '@/components/ui';
import { confirmDestructive } from '@/lib/confirm';
import { CATEGORY_META, fmtKm, num, todayISO } from '@/lib/format';
import { currentOdometer, odometerSeries } from '@/lib/stats';
import { uid, useCarData, useStore } from '@/lib/store';
import { PART_CATEGORIES, PartCategory } from '@/lib/types';
import { t as tr } from '@/lib/i18n';

// Common suggestions per category, with a default service interval in km.
const PRESETS: Partial<Record<PartCategory, { name: string; interval?: number }[]>> = {
  'Oil & Fluids': [{ name: 'Engine oil', interval: 15000 }, { name: 'Coolant', interval: 60000 }, { name: 'Brake fluid', interval: 40000 }, { name: 'Gearbox oil', interval: 60000 }],
  Filters: [{ name: 'Oil filter', interval: 15000 }, { name: 'Air filter', interval: 30000 }, { name: 'Cabin filter', interval: 15000 }, { name: 'Fuel filter', interval: 60000 }],
  Brakes: [{ name: 'Front pads', interval: 40000 }, { name: 'Rear pads', interval: 60000 }, { name: 'Front discs', interval: 80000 }, { name: 'Rear discs' }],
  'Tires & Wheels': [{ name: 'Summer tires' }, { name: 'Winter tires' }, { name: 'Alignment' }, { name: 'Tire rotation', interval: 10000 }],
  'Battery & Electrical': [{ name: 'Battery' }, { name: 'Spark plugs', interval: 60000 }, { name: 'Bulbs' }],
  Cooling: [{ name: 'Radiator' }, { name: 'Thermostat' }, { name: 'Water pump', interval: 120000 }, { name: 'Radiator fan' }, { name: 'Coolant hoses' }, { name: 'Coolant reservoir' }, { name: 'Intercooler' }, { name: 'Air intake' }],
  'Fuel System': [{ name: 'Fuel pump' }, { name: 'Fuel filter', interval: 60000 }, { name: 'Fuel injectors' }, { name: 'Fuel pressure regulator' }, { name: 'Fuel lines' }, { name: 'Fuel tank' }],
  Audio: [{ name: 'Radio' }, { name: 'Speakers' }, { name: 'Subwoofer' }, { name: 'Amplifier' }, { name: 'Antenna' }, { name: 'Audio wiring' }],
  Timing: [{ name: 'Timing belt kit', interval: 120000 }, { name: 'Water pump', interval: 120000 }],
  Inspection: [{ name: 'Annual inspection' }, { name: 'Full service', interval: 30000 }],
};

export default function PartForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, activeCar, upsert, remove } = useStore();
  const existing = data.parts.find((p) => p.id === id);
  const carId = existing?.carId ?? activeCar?.id;
  const { mileage, fuel, parts } = useCarData(carId);
  const odo = useMemo(() => currentOdometer(odometerSeries(mileage, fuel, parts)), [mileage, fuel, parts]);
  const cur = data.settings.currency;

  const [category, setCategory] = useState<PartCategory>(existing?.category ?? 'Oil & Fluids');
  const [name, setName] = useState(existing?.name ?? '');
  const [date, setDate] = useState(existing?.date ?? todayISO());
  const [km, setKm] = useState(existing ? String(existing.km) : odo ? String(odo) : '');
  const [price, setPrice] = useState(existing ? String(existing.price) : '');
  const [labor, setLabor] = useState(existing?.labor ? String(existing.labor) : '');
  const [brand, setBrand] = useState(existing?.brand ?? '');
  const [interval, setIntervalKm] = useState(existing?.nextServiceKm ? String(existing.nextServiceKm) : '');
  const [note, setNote] = useState(existing?.note ?? '');

  if (!carId) return <Sheet title={tr('Part')}>{null}</Sheet>;

  const save = () => {
    upsert('parts', {
      id: existing?.id ?? uid(),
      carId,
      category,
      name: name.trim(),
      date,
      km: num(km),
      price: num(price),
      labor: labor ? num(labor) : undefined,
      brand: brand.trim() || undefined,
      nextServiceKm: interval ? num(interval) : undefined,
      note: note.trim() || undefined,
    });
    close();
  };

  const presets = PRESETS[category] ?? [];
  return (
    <Sheet title={existing ? tr('Edit Part') : tr('Add Part')} onSave={save} canSave={!!name.trim()}>
      <View style={{ marginBottom: 16 }}>
        <Chips options={[...PART_CATEGORIES]} value={category} onChange={setCategory} colorFor={(c) => CATEGORY_META[c].color} labelFor={(c) => tr(c)} />
      </View>
      {presets.length && !existing ? (
        <View style={{ marginBottom: 20 }}>
          <Chips
            options={presets.map((p) => tr(p.name))}
            value={name}
            onChange={(n) => {
              setName(n);
              const p = presets.find((x) => tr(x.name) === n);
              setIntervalKm(p?.interval ? String(p.interval) : '');
            }}
          />
        </View>
      ) : null}
      <Section>
        <Field label={tr('Part')} value={name} onChangeText={setName} placeholder={tr('e.g. Engine oil 5W-30')} />
        <Field label={tr('Brand')} value={brand} onChangeText={setBrand} placeholder={tr('Optional')} />
        <DateField value={date} onChange={setDate} />
        <Field label={tr('Odometer')} value={km} onChangeText={setKm} placeholder="0" keyboardType="number-pad" suffix={tr('km')} />
      </Section>
      <Section header={tr('Cost')}>
        <Field label={tr('Part price')} value={price} onChangeText={setPrice} placeholder="0.00" keyboardType="decimal-pad" suffix={cur} />
        <Field label={tr('Labor')} value={labor} onChangeText={setLabor} placeholder={tr('Optional')} keyboardType="decimal-pad" suffix={cur} />
      </Section>
      <Section
        header={tr('Reminder')}
        footer={interval && num(km) ? tr('Next change due at {km}.', { km: fmtKm(num(km) + num(interval)) }) : tr('Set a replacement interval to see it under Upcoming service.')}
      >
        <Field label={tr('Replace every')} value={interval} onChangeText={setIntervalKm} placeholder={tr('Optional')} keyboardType="number-pad" suffix={tr('km')} />
      </Section>
      <Section>
        <NoteField value={note} onChangeText={setNote} />
      </Section>
      {existing ? (
        <Section>
          <Row
            title={tr('Delete Part')}
            destructive
            onPress={async () => {
              if (await confirmDestructive(tr('Delete part?'), tr('This cannot be undone.'))) {
                remove('parts', existing.id);
                close();
              }
            }}
          />
        </Section>
      ) : null}
    </Sheet>
  );
}
