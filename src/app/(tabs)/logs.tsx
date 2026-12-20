import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { AreaChart, BarChart, StackBar } from '@/components/charts';
import { CarSwitcher } from '@/components/CarSwitcher';
import { IssueRow } from '@/components/IssueRow';
import { Button, Card, Chips, CircleButton, Empty, Row, Screen, Section, Segmented, Stat, StatGrid, T } from '@/components/ui';
import { CATEGORY_META, fmt1, fmt2, fmtDate, fmtInt, fmtKm, fmtMoney, fmtMoney0 } from '@/lib/format';
import { fuelRows, fuelSummary, monthlyTotals, odometerSeries, rowsOf } from '@/lib/stats';
import { useCarData, useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { FillFuel, isDualFuel, PART_CATEGORIES, PartCategory } from '@/lib/types';
import { getLocale, t as tr } from '@/lib/i18n';

type Tab = 'mileage' | 'fuel' | 'parts' | 'todo';
const ROUTE: Record<Tab, string> = { fuel: '/fuel', parts: '/part', mileage: '/mileage', todo: '/issue' };

export default function Logs() {
  const t = useTheme();
  const { data, activeCar: car } = useStore();
  // Other screens can open a tab directly, e.g. "See all" on the Garage's To do list.
  const { tab: asked } = useLocalSearchParams<{ tab?: Tab }>();
  const [tab, setTab] = useState<Tab>(asked ?? 'fuel');
  const [lastAsked, setLastAsked] = useState(asked);
  if (asked !== lastAsked) {
    setLastAsked(asked);
    if (asked) setTab(asked);
  }
  const add = () => router.push(ROUTE[tab]);

  return (
    <Screen title={tr('Logs')} right={car ? <CircleButton icon="add" onPress={add} /> : null}>
      <CarSwitcher />
      {!car ? (
        <Empty icon="list-outline" title={tr('No car selected')} message={tr('Add a car in the Garage tab first.')} />
      ) : (
        <>
          <Segmented
            style={{ marginHorizontal: 16, marginBottom: 20 }}
            value={tab}
            onChange={setTab}
            options={[
              { label: tr('Fuel'), value: 'fuel' },
              { label: tr('Parts'), value: 'parts' },
              { label: tr('Mileage'), value: 'mileage' },
              { label: tr('To do'), value: 'todo' },
            ]}
          />
          {tab === 'fuel' ? <FuelLog carId={car.id} dual={isDualFuel(car)} cur={data.settings.currency} /> : null}
          {tab === 'parts' ? <PartsLog carId={car.id} cur={data.settings.currency} /> : null}
          {tab === 'mileage' ? <MileageLog carId={car.id} color={t.tint} /> : null}
          {tab === 'todo' ? <TodoLog carId={car.id} /> : null}
        </>
      )}
    </Screen>
  );
}

const shortMonth = (key: string) => new Date(key + '-01T00:00:00').toLocaleDateString(getLocale(), { month: 'short' });

const tankLabel = (tank: FillFuel) => tr(tank === 'lpg' ? 'LPG' : 'Petrol');

function FuelLog({ carId, cur, dual }: { carId: string; cur: string; dual: boolean }) {
  const t = useTheme();
  const { fuel } = useCarData(carId);
  // LPG cars: look at one tank at a time, or both together.
  const [view, setView] = useState<FillFuel | 'both'>('both');
  const tank = dual && view !== 'both' ? view : undefined;
  const allRows = useMemo(() => fuelRows(fuel, dual ? 'lpg' : 'petrol'), [fuel, dual]);
  const rows = rowsOf(allRows, tank);
  const sum = fuelSummary(rows);
  const lpg = dual ? fuelSummary(rowsOf(allRows, 'lpg')) : undefined;
  const petrol = dual ? fuelSummary(rowsOf(allRows, 'petrol')) : undefined;
  const monthly = monthlyTotals(rows, (f) => f.total, 6);
  // One consumption line only makes sense for one tank.
  const chartTank: FillFuel | undefined = dual ? (tank ?? 'lpg') : undefined;
  const consumption = rowsOf(allRows, chartTank)
    .filter((r) => r.consumption)
    .map((r) => ({ x: new Date(r.date).getTime(), y: r.consumption! }))
    .reverse();
  const tankColor = (k: FillFuel) => (dual && k === 'lpg' ? t.teal : t.orange);

  if (!fuel.length)
    return (
      <Empty
        icon="flame-outline"
        title={tr('No fill-ups yet')}
        message={tr('Log each fill-up with the odometer reading. Mark full tanks to get accurate consumption.')}
        action={<Button title={tr('Add Fill-up')} icon="add" color={t.orange} onPress={() => router.push('/fuel')} />}
      />
    );

  return (
    <>
      {dual ? (
        <Segmented
          style={{ marginHorizontal: 16, marginBottom: 16 }}
          value={view}
          onChange={setView}
          options={[
            { label: tr('Both'), value: 'both' },
            { label: tankLabel('lpg'), value: 'lpg' },
            { label: tankLabel('petrol'), value: 'petrol' },
          ]}
        />
      ) : null}
      <View style={{ marginHorizontal: 16, marginBottom: 16 }}>
        <Card>
          {dual && !tank && lpg && petrol ? (
            <StatGrid>
              <Stat label={tankLabel('lpg')} color={t.teal} value={lpg.avgConsumption ? fmt1(lpg.avgConsumption) : '—'} unit={tr('L/100km')} />
              <Stat label={tankLabel('petrol')} color={t.orange} value={petrol.avgConsumption ? fmt1(petrol.avgConsumption) : '—'} unit={tr('L/100km')} />
              <Stat label={tr('Total spent')} value={fmtMoney0(sum.totalCost, cur)} />
              <Stat label={tr('{fuel} spent', { fuel: tankLabel('lpg') })} value={fmtMoney0(lpg.totalCost, cur)} />
              <Stat label={tr('{fuel} spent', { fuel: tankLabel('petrol') })} value={fmtMoney0(petrol.totalCost, cur)} />
              <Stat label={tr('Per km')} value={sum.costPerKm ? fmtMoney(sum.costPerKm, cur) : '—'} />
            </StatGrid>
          ) : (
          <StatGrid>
            <Stat label={tr('Average')} color={tank ? tankColor(tank) : t.orange} value={sum.avgConsumption ? fmt1(sum.avgConsumption) : '—'} unit={tr('L/100km')} />
            <Stat label={tr('Last')} color={tank ? tankColor(tank) : t.orange} value={sum.lastConsumption ? fmt1(sum.lastConsumption) : '—'} unit={tr('L/100km')} />
            <Stat label={tr('Total spent')} value={fmtMoney0(sum.totalCost, cur)} />
            <Stat label={tr('Total fuel')} value={fmtInt(sum.totalLiters)} unit={tr('L')} />
            <Stat label={tr('Avg price')} value={fmtMoney(sum.avgPrice, cur)} unit={'/' + tr('L')} />
            <Stat label={tr('Per km')} value={sum.costPerKm ? fmtMoney(sum.costPerKm, cur) : '—'} />
          </StatGrid>
          )}
        </Card>
      </View>
      {consumption.length >= 2 ? (
        <View style={{ marginHorizontal: 16, marginBottom: 16 }}>
          <Card>
            <T v="headline" style={{ marginBottom: 6 }}>
              {chartTank ? tr('{fuel} consumption', { fuel: tankLabel(chartTank) }) : tr('Consumption')}
            </T>
            <AreaChart data={consumption} color={chartTank ? tankColor(chartTank) : t.orange} formatY={(v) => `${fmt1(v)} ${tr('L')}`} height={160} />
          </Card>
        </View>
      ) : null}
      <View style={{ marginHorizontal: 16, marginBottom: 28 }}>
        <Card>
          <T v="headline" style={{ marginBottom: 10 }}>
            {tr('Monthly fuel spend')}
          </T>
          <BarChart data={monthly.map((m) => ({ label: shortMonth(m.key), value: m.value }))} color={t.orange} formatY={(v) => fmtMoney0(v, cur)} />
        </Card>
      </View>
      <Section header={tr('Fill-ups')}>
        {rows.map((r) => (
          <Row
            key={r.id}
            icon={r.fullTank ? 'flame' : 'flame-outline'}
            iconColor={tankColor(r.tank)}
            title={`${dual ? `${tankLabel(r.tank)} · ` : ''}${fmt2(r.liters)} ${tr('L')} · ${fmtMoney(r.total, cur)}`}
            subtitle={[
              fmtDate(r.date),
              fmtKm(r.km),
              r.distance ? `+${fmtKm(r.distance)}` : null,
              r.consumption ? `${fmt1(r.consumption)} ${tr('L/100')}` : r.fullTank ? null : tr('partial'),
              r.station,
            ]
              .filter(Boolean)
              .join(' · ')}
            onPress={() => router.push({ pathname: '/fuel', params: { id: r.id } })}
          />
        ))}
      </Section>
    </>
  );
}

function TodoLog({ carId }: { carId: string }) {
  const t = useTheme();
  const { issues } = useCarData(carId);
  const [filter, setFilter] = useState<'all' | 'problem' | 'upgrade'>('all');
  const shown = filter === 'all' ? issues : issues.filter((i) => i.kind === filter);
  const open = shown.filter((i) => !i.closedAt);
  const closed = shown.filter((i) => i.closedAt);

  if (!issues.length)
    return (
      <Empty
        icon="clipboard-outline"
        title={tr('Nothing to do')}
        message={tr('Note problems with the car, like a leak or overheating, and upgrades you’d like to do. Log the part when it’s done and the item closes.')}
        action={<Button title={tr('Add Problem or Upgrade')} icon="add" onPress={() => router.push('/issue')} />}
      />
    );

  return (
    <>
      <Segmented
        style={{ marginHorizontal: 16, marginBottom: 20 }}
        value={filter}
        onChange={setFilter}
        options={[
          { label: tr('All'), value: 'all' },
          { label: tr('Problems'), value: 'problem' },
          { label: tr('Upgrades'), value: 'upgrade' },
        ]}
      />
      <Section header={tr('Open')}>
        {open.map((i) => (
          <IssueRow key={i.id} issue={i} />
        ))}
        <Row icon="add" iconColor={t.tint} title={filter === 'upgrade' ? tr('Add Upgrade') : filter === 'problem' ? tr('Add Problem') : tr('Add Problem or Upgrade')} onPress={() => router.push({ pathname: '/issue', params: filter === 'all' ? {} : { kind: filter } })} />
      </Section>
      {closed.length ? (
        <Section header={tr('Closed')}>
          {closed.map((i) => (
            <IssueRow key={i.id} issue={i} />
          ))}
        </Section>
      ) : null}
    </>
  );
}

function PartsLog({ carId, cur }: { carId: string; cur: string }) {
  const t = useTheme();
  const { parts } = useCarData(carId);
  const [filter, setFilter] = useState<PartCategory | 'All'>('All');
  const used = PART_CATEGORIES.filter((c) => parts.some((p) => p.category === c));
  const shown = filter === 'All' ? parts : parts.filter((p) => p.category === filter);
  const byCat = used
    .map((c) => ({ label: c, color: CATEGORY_META[c].color, value: parts.filter((p) => p.category === c).reduce((s, p) => s + p.price + (p.labor ?? 0), 0) }))
    .sort((a, b) => b.value - a.value);
  const total = byCat.reduce((s, c) => s + c.value, 0);

  if (!parts.length)
    return (
      <Empty
        icon="construct-outline"
        title={tr('No parts logged')}
        message={tr('Log replaced parts and services with their price and mileage. Add an interval to get reminders.')}
        action={<Button title={tr('Add Part')} icon="add" color={t.indigo} onPress={() => router.push('/part')} />}
      />
    );

  return (
    <>
      <View style={{ marginHorizontal: 16, marginBottom: 16 }}>
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', marginBottom: 12 }}>
            <T v="headline" style={{ flex: 1 }}>
              {tr('Spend by category')}
            </T>
            <T v="headline">{fmtMoney0(total, cur)}</T>
          </View>
          <StackBar items={byCat} />
          <View style={{ marginTop: 12, gap: 6 }}>
            {byCat.slice(0, 6).map((c) => (
              <View key={c.label} style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.color, marginRight: 8 }} />
                <T v="subhead" style={{ flex: 1 }}>
                  {tr(c.label)}
                </T>
                <T v="subhead" color={t.text2}>
                  {fmtMoney0(c.value, cur)} · {Math.round((c.value / (total || 1)) * 100)}%
                </T>
              </View>
            ))}
          </View>
        </Card>
      </View>
      <View style={{ marginBottom: 16 }}>
        <Chips options={['All', ...used] as (PartCategory | 'All')[]} value={filter} onChange={setFilter} colorFor={(c) => (c === 'All' ? t.tint : CATEGORY_META[c].color)} labelFor={(c) => tr(c)} />
      </View>
      <Section>
        {shown.map((p) => (
          <Row
            key={p.id}
            icon={CATEGORY_META[p.category].icon}
            iconColor={CATEGORY_META[p.category].color}
            title={p.name}
            subtitle={[fmtDate(p.date), fmtKm(p.km), p.brand].filter(Boolean).join(' · ')}
            value={fmtMoney(p.price + (p.labor ?? 0), cur)}
            onPress={() => router.push({ pathname: '/part', params: { id: p.id } })}
          />
        ))}
      </Section>
    </>
  );
}

function MileageLog({ carId, color }: { carId: string; color: string }) {
  const t = useTheme();
  const { mileage, fuel, parts } = useCarData(carId);
  const series = useMemo(() => odometerSeries(mileage, fuel, parts), [mileage, fuel, parts]);
  const monthlyKm = useMemo(() => {
    // km driven in a month = highest reading up to that month − highest reading up to the month before.
    const keys = monthlyTotals(series, () => 0, 7).map((x) => x.key);
    const upTo = (k: string) => Math.max(0, ...series.filter((r) => r.date.slice(0, 7) <= k).map((r) => r.km));
    return keys.slice(1).map((k, i) => {
      const prev = upTo(keys[i]);
      return { label: shortMonth(k), value: prev ? Math.max(0, upTo(k) - prev) : 0 };
    });
  }, [series]);

  return (
    <>
      <View style={{ marginHorizontal: 16, marginBottom: 16 }}>
        <Card>
          <T v="headline" style={{ marginBottom: 6 }}>
            {tr('Odometer')}
          </T>
          {series.length >= 2 ? (
            <AreaChart data={series.map((r) => ({ x: new Date(r.date).getTime(), y: r.km }))} color={color} formatY={(v) => fmtKm(v)} />
          ) : (
            <T v="subhead" color={t.text2} style={{ paddingVertical: 24, textAlign: 'center' }}>
              {tr('Add at least two readings to see the chart. Fuel-ups and part changes count too.')}
            </T>
          )}
        </Card>
      </View>
      {series.length >= 2 ? (
        <View style={{ marginHorizontal: 16, marginBottom: 28 }}>
          <Card>
            <T v="headline" style={{ marginBottom: 10 }}>
              {tr('Distance per month')}
            </T>
            <BarChart data={monthlyKm} color={color} formatY={(v) => fmtInt(v)} />
          </Card>
        </View>
      ) : null}
      {mileage.length ? (
        <Section header={tr('Readings')} footer={tr('Readings from fuel-ups and part changes are included in the chart automatically.')}>
          {mileage.map((m, i) => {
            const prev = mileage[i + 1];
            return (
              <Row
                key={m.id}
                icon="speedometer"
                iconColor={t.tint}
                title={fmtKm(m.km)}
                subtitle={[fmtDate(m.date), m.note].filter(Boolean).join(' · ')}
                value={prev ? `+${fmtInt(m.km - prev.km)}` : undefined}
                onPress={() => router.push({ pathname: '/mileage', params: { id: m.id } })}
              />
            );
          })}
        </Section>
      ) : (
        <Empty icon="speedometer-outline" title={tr('No readings')} message={tr('Log your odometer regularly to track how much you drive.')} action={<Button title={tr('Add Reading')} icon="add" onPress={() => router.push('/mileage')} />} />
      )}
    </>
  );
}
