import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { DateField } from '@/components/DateField';
import { close, Field, NoteField, Row, Section, Segmented, Sheet, Toggle } from '@/components/ui';
import { confirmDestructive } from '@/lib/confirm';
import { fmtKm, num, todayISO } from '@/lib/format';
import { currentOdometer, odometerSeries } from '@/lib/stats';
import { uid, useCarData, useStore } from '@/lib/store';
import { t as tr } from '@/lib/i18n';
import { FillFuel, isDualFuel } from '@/lib/types';

export default function FuelForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, activeCar, upsert, remove } = useStore();
  const existing = data.fuel.find((f) => f.id === id);
  const carId = existing?.carId ?? activeCar?.id;
  const { mileage, fuel, parts } = useCarData(carId);
  const odo = useMemo(() => currentOdometer(odometerSeries(mileage, fuel, parts)), [mileage, fuel, parts]);
  const cur = data.settings.currency;
  const car = data.cars.find((c) => c.id === carId);
  const dual = isDualFuel(car);
  // LPG cars also fill petrol; older fill-ups without a choice are LPG.
  const [tank, setTank] = useState<FillFuel>(existing?.fuel ?? 'lpg');
  const lastPriceOf = (k: FillFuel) => fuel.find((f) => !dual || (f.fuel ?? 'lpg') === k)?.pricePerLiter;
  const lastPrice = lastPriceOf(tank);
  const [priceTouched, setPriceTouched] = useState(!!existing);

  const [date, setDate] = useState(existing?.date ?? todayISO());
  const [km, setKm] = useState(existing ? String(existing.km) : '');
  const [liters, setLiters] = useState(existing ? String(existing.liters) : '');
  const [price, setPrice] = useState(existing ? String(existing.pricePerLiter) : lastPrice ? String(lastPrice) : '');
  const [total, setTotal] = useState(existing ? String(existing.total) : '');
  const [full, setFull] = useState(existing?.fullTank ?? true);
  const [station, setStation] = useState(existing?.station ?? '');
  const [note, setNote] = useState(existing?.note ?? '');
  // Which of liters/price/total the user typed last two of; the third is computed.
  const [auto, setAuto] = useState<'total' | 'liters' | 'price'>('total');

  if (!carId) return <Sheet title={tr('Fuel')}>{null}</Sheet>;

  const L = num(liters),
    P = num(price),
    TT = num(total);
  const computed = {
    total: auto === 'total' && L && P ? (L * P).toFixed(2) : total,
    liters: auto === 'liters' && TT && P ? (TT / P).toFixed(2) : liters,
    price: auto === 'price' && TT && L ? (TT / L).toFixed(3) : price,
  };

  const save = () => {
    const l = num(computed.liters);
    const p = num(computed.price);
    const tot = num(computed.total) || l * p;
    upsert('fuel', {
      id: existing?.id ?? uid(),
      carId,
      date,
      km: num(km),
      fuel: dual ? tank : undefined,
      liters: l,
      pricePerLiter: p || (l ? tot / l : 0),
      total: tot,
      fullTank: full,
      station: station.trim() || undefined,
      note: note.trim() || undefined,
    });
    close();
  };

  return (
    <Sheet title={existing ? tr('Edit Fill-up') : tr('Add Fill-up')} onSave={save} canSave={num(km) > 0 && num(computed.liters) > 0}>
      {dual ? (
        <Segmented
          style={{ marginHorizontal: 16, marginBottom: 20 }}
          value={tank}
          onChange={(k) => {
            setTank(k);
            // Suggest that fuel's last price unless the user already typed one.
            if (!priceTouched) {
              const p = lastPriceOf(k);
              setPrice(p ? String(p) : '');
            }
          }}
          options={[
            { label: tr('LPG'), value: 'lpg' },
            { label: tr('Petrol'), value: 'petrol' },
          ]}
        />
      ) : null}
      <Section footer={odo ? tr('Last known odometer: {km}', { km: fmtKm(odo) }) : undefined}>
        <DateField value={date} onChange={setDate} />
        <Field label={tr('Odometer')} value={km} onChangeText={setKm} placeholder={odo ? String(odo) : '0'} keyboardType="number-pad" suffix={tr('km')} autoFocus={!existing} />
      </Section>
      <Section footer={tr('Enter any two of liters, price and total — the third is calculated.')}>
        <Field
          label={tr('Liters')}
          value={computed.liters}
          onChangeText={(v) => {
            setLiters(v);
            if (auto === 'liters') setAuto('total');
          }}
          placeholder="0.00"
          keyboardType="decimal-pad"
          suffix={tr('L')}
        />
        <Field
          label={tr('Price / L')}
          value={computed.price}
          onChangeText={(v) => {
            setPrice(v);
            setPriceTouched(true);
            if (auto === 'price') setAuto('total');
          }}
          placeholder="0.000"
          keyboardType="decimal-pad"
          suffix={cur}
        />
        <Field
          label={tr('Total')}
          value={computed.total}
          onChangeText={(v) => {
            setTotal(v);
            setAuto(liters && !price ? 'price' : 'liters');
          }}
          placeholder="0.00"
          keyboardType="decimal-pad"
          suffix={cur}
        />
        <Toggle label={tr('Full tank')} value={full} onChange={setFull} />
      </Section>
      <Section>
        <Field label={tr('Station')} value={station} onChangeText={setStation} placeholder={tr('Optional')} />
        <NoteField value={note} onChangeText={setNote} />
      </Section>
      {existing ? (
        <Section>
          <Row
            title={tr('Delete Fill-up')}
            destructive
            onPress={async () => {
              if (await confirmDestructive(tr('Delete fill-up?'), tr('This cannot be undone.'))) {
                remove('fuel', existing.id);
                close();
              }
            }}
          />
        </Section>
      ) : null}
    </Sheet>
  );
}
