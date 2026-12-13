import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { DateField } from '@/components/DateField';
import { close, Field, NoteField, Row, Section, Sheet } from '@/components/ui';
import { confirmDestructive } from '@/lib/confirm';
import { fmtKm, num, todayISO } from '@/lib/format';
import { currentOdometer, odometerSeries } from '@/lib/stats';
import { uid, useCarData, useStore } from '@/lib/store';
import { t as tr } from '@/lib/i18n';

export default function MileageForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, activeCar, upsert, remove } = useStore();
  const existing = data.mileage.find((m) => m.id === id);
  const carId = existing?.carId ?? activeCar?.id;
  const { mileage, fuel, parts } = useCarData(carId);
  const odo = useMemo(() => currentOdometer(odometerSeries(mileage, fuel, parts)), [mileage, fuel, parts]);

  const [date, setDate] = useState(existing?.date ?? todayISO());
  const [km, setKm] = useState(existing ? String(existing.km) : '');
  const [note, setNote] = useState(existing?.note ?? '');

  if (!carId) return <Sheet title={tr('Mileage')}>{null}</Sheet>;

  const save = () => {
    upsert('mileage', { id: existing?.id ?? uid(), carId, date, km: num(km), note: note.trim() || undefined });
    close();
  };

  const lower = !existing && km && num(km) < odo;
  return (
    <Sheet title={existing ? tr('Edit Reading') : tr('Log Mileage')} onSave={save} canSave={num(km) > 0}>
      <Section footer={odo ? tr('Last known: {km}', { km: fmtKm(odo) }) + (lower ? ' — ' + tr('this reading is lower.') : '') : undefined}>
        <DateField value={date} onChange={setDate} />
        <Field label={tr('Odometer')} value={km} onChangeText={setKm} placeholder={odo ? String(odo) : '0'} keyboardType="number-pad" suffix={tr('km')} autoFocus={!existing} />
      </Section>
      <Section>
        <NoteField value={note} onChangeText={setNote} />
      </Section>
      {existing ? (
        <Section>
          <Row
            title={tr('Delete Reading')}
            destructive
            onPress={async () => {
              if (await confirmDestructive(tr('Delete reading?'), tr('This cannot be undone.'))) {
                remove('mileage', existing.id);
                close();
              }
            }}
          />
        </Section>
      ) : null}
    </Sheet>
  );
}
