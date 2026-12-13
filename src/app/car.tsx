import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { close, Chips, Field, haptic, Row, Section, Sheet } from '@/components/ui';
import { confirmDestructive } from '@/lib/confirm';
import { num } from '@/lib/format';
import { uid, useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { CAR_COLORS, Car, FuelType } from '@/lib/types';
import { t as tr } from '@/lib/i18n';

const FUELS: { label: string; value: FuelType }[] = [
  { label: 'Petrol', value: 'petrol' },
  { label: 'Diesel', value: 'diesel' },
  { label: 'LPG', value: 'lpg' },
  { label: 'Hybrid', value: 'hybrid' },
  { label: 'Electric', value: 'electric' },
];

export default function CarForm() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, upsert, removeCar, setSettings } = useStore();
  const existing = data.cars.find((c) => c.id === id);

  const [name, setName] = useState(existing?.name ?? '');
  const [make, setMake] = useState(existing?.make ?? '');
  const [model, setModel] = useState(existing?.model ?? '');
  const [year, setYear] = useState(existing?.year ? String(existing.year) : '');
  const [plate, setPlate] = useState(existing?.plate ?? '');
  const [vin, setVin] = useState(existing?.vin ?? '');
  const [tank, setTank] = useState(existing?.tankSize ? String(existing.tankSize) : '');
  const [color, setColor] = useState(existing?.color ?? CAR_COLORS[0]);
  const [fuelType, setFuelType] = useState<FuelType>(existing?.fuelType ?? 'petrol');
  const [startKm, setStartKm] = useState('');

  const save = () => {
    const car: Car = {
      id: existing?.id ?? uid(),
      name: name.trim() || [make, model].filter(Boolean).join(' ') || tr('My Car'),
      make: make.trim(),
      model: model.trim(),
      year: year ? num(year) : undefined,
      plate: plate.trim() || undefined,
      vin: vin.trim().toUpperCase() || undefined,
      tankSize: tank ? num(tank) : undefined,
      color,
      fuelType,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };
    upsert('cars', car);
    if (!existing) {
      setSettings({ activeCarId: car.id });
      if (startKm) upsert('mileage', { id: uid(), carId: car.id, date: new Date().toISOString().slice(0, 10), km: num(startKm), note: tr('Initial reading') });
    }
    close();
  };

  return (
    <Sheet title={existing ? tr('Edit Car') : tr('New Car')} onSave={save} canSave={!!(name || make || model)}>
      <Section header={tr('Car')} footer={tr('The plate is used for the on-demand vignette check (BG TOLL) and is filled in for the insurance and inspection checks.')}>
        <Field label={tr('Name')} value={name} onChangeText={setName} placeholder={tr('Daily driver')} autoFocus={!existing} />
        <Field label={tr('Make')} value={make} onChangeText={setMake} placeholder="BMW" />
        <Field label={tr('Model')} value={model} onChangeText={setModel} placeholder="330d" />
        <Field label={tr('Year')} value={year} onChangeText={setYear} placeholder="2019" keyboardType="number-pad" />
        <Field label={tr('Plate')} value={plate} onChangeText={setPlate} placeholder="СА 1234 АВ" autoCapitalize="characters" />
        <Field label={tr('VIN')} value={vin} onChangeText={setVin} placeholder={tr('Optional')} autoCapitalize="characters" autoCorrect={false} />
        <Field label={tr('Tank size')} value={tank} onChangeText={setTank} placeholder={tr('Optional')} keyboardType="decimal-pad" suffix={tr('L')} />
        {!existing ? <Field label={tr('Odometer')} value={startKm} onChangeText={setStartKm} placeholder={tr('Current km')} keyboardType="number-pad" suffix={tr('km')} /> : null}
      </Section>

      <View style={{ marginBottom: 28 }}>
        <Chips options={FUELS.map((f) => f.value)} value={fuelType} onChange={setFuelType} labelFor={(v) => tr(FUELS.find((f) => f.value === v)!.label)} />
      </View>

      <Section header={tr('Color')}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, padding: 16, justifyContent: 'center' }}>
          {CAR_COLORS.map((c) => (
            <Pressable
              key={c}
              onPress={() => (haptic(), setColor(c))}
              style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: color === c ? t.text3 : 'transparent' }}
            >
              {color === c ? <Ionicons name="checkmark" size={20} color="#fff" /> : null}
            </Pressable>
          ))}
        </View>
      </Section>

      {existing ? (
        <Section footer={tr('Deleting a car also deletes all of its logs and journeys.')}>
          <Row
            title={tr('Delete Car')}
            destructive
            onPress={async () => {
              if (await confirmDestructive(tr('Delete {name}?', { name: existing.name }), tr('All mileage, fuel, part and journey logs for this car will be removed.'))) {
                removeCar(existing.id);
                close();
              }
            }}
          />
        </Section>
      ) : null}
    </Sheet>
  );
}
