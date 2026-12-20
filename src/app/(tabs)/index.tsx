import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { AreaChart } from '@/components/charts';
import { Documents } from '@/components/Documents';
import { CarSwitcher } from '@/components/CarSwitcher';
import { IssueRow } from '@/components/IssueRow';
import { Button, Card, CircleButton, Empty, haptic, IconName, Row, Screen, Section, Stat, StatGrid, T } from '@/components/ui';
import { CATEGORY_META, fmt1, fmtDate, fmtInt, fmtKm, fmtMoney, fmtMoney0 } from '@/lib/format';
import { currentOdometer, fuelRows, fuelSummary, kmPerDay, odometerSeries, rowsOf, upcomingService } from '@/lib/stats';
import { useCarData, useStore } from '@/lib/store';
import { type Issue, isDualFuel } from '@/lib/types';
import { useTheme } from '@/lib/theme';
import { plural, t as tr } from '@/lib/i18n';

export default function Garage() {
  const t = useTheme();
  const { data, activeCar: car } = useStore();
  const { mileage, fuel, parts, journeys, issues } = useCarData(car?.id);
  const cur = data.settings.currency;

  const series = useMemo(() => odometerSeries(mileage, fuel, parts), [mileage, fuel, parts]);
  const odo = currentOdometer(series);
  const perDay = kmPerDay(series);
  const dual = isDualFuel(car);
  const fuelS = useMemo(() => {
    const rows = fuelRows(fuel, dual ? 'lpg' : 'petrol');
    // Total spend and cost per km cover every fill; consumption is the main tank's.
    return { ...fuelSummary(rows), avgConsumption: fuelSummary(rowsOf(rows, dual ? 'lpg' : undefined)).avgConsumption };
  }, [fuel, dual]);
  const partsCost = parts.reduce((s, p) => s + p.price + (p.labor ?? 0), 0);
  const thisMonth = new Date().toISOString().slice(0, 7);
  const monthSpend =
    fuel.filter((f) => f.date.startsWith(thisMonth)).reduce((s, f) => s + f.total, 0) +
    parts.filter((p) => p.date.startsWith(thisMonth)).reduce((s, p) => s + p.price + (p.labor ?? 0), 0);
  const service = useMemo(() => upcomingService(parts, odo).slice(0, 4), [parts, odo]);

  if (!car) {
    return (
      <Screen title={tr('Garage')}>
        <Empty
          icon="car-sport-outline"
          title={tr('No cars yet')}
          message={tr('Add your first car to start tracking mileage, fuel, parts and journeys. Everything stays on this device.')}
          action={<Button title={tr('Add Car')} icon="add" onPress={() => router.push('/car')} />}
        />
      </Screen>
    );
  }

  const recent = [
    ...fuel.map((f) => ({ id: 'f' + f.id, date: f.date, icon: 'flame' as IconName, color: t.orange, title: dual ? tr(f.fuel === 'petrol' ? '{l} L petrol' : '{l} L LPG', { l: fmt1(f.liters) }) : tr('{l} L fuel', { l: fmt1(f.liters) }), sub: f.station || fmtKm(f.km), value: fmtMoney(f.total, cur), go: () => router.push({ pathname: '/fuel', params: { id: f.id } }) })),
    ...parts.map((p) => ({ id: 'p' + p.id, date: p.date, icon: CATEGORY_META[p.category].icon, color: CATEGORY_META[p.category].color, title: p.name, sub: `${tr(p.category)} · ${fmtKm(p.km)}`, value: fmtMoney(p.price + (p.labor ?? 0), cur), go: () => router.push({ pathname: '/part', params: { id: p.id } }) })),
    ...mileage.map((m) => ({ id: 'm' + m.id, date: m.date, icon: 'speedometer' as IconName, color: t.tint, title: fmtKm(m.km), sub: m.note || tr('Odometer reading'), value: '', go: () => router.push({ pathname: '/mileage', params: { id: m.id } }) })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);

  return (
    <Screen
      title={car.name}
      subtitle={[car.make, car.model, car.year].filter(Boolean).join(' ') || tr('My car')}
      right={<CircleButton icon="create-outline" onPress={() => router.push({ pathname: '/car', params: { id: car.id } })} />}
    >
      <CarSwitcher />

      {/* Hero odometer card */}
      <View style={{ marginHorizontal: 16, marginBottom: 16 }}>
        <View style={[s.hero, { backgroundColor: car.color }]}>
          <View style={s.heroGlow} />
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Ionicons name="speedometer" size={16} color="rgba(255,255,255,0.85)" />
            <T v="footnote" color="rgba(255,255,255,0.85)" style={{ marginLeft: 6, fontWeight: '600', textTransform: 'uppercase' }}>
              {tr('Odometer')}
            </T>
            <View style={{ flex: 1 }} />
            {car.plate ? (
              <View style={s.plate}>
                <T v="caption" color="#000" style={{ fontWeight: '700', letterSpacing: 1 }}>
                  {car.plate.toUpperCase()}
                </T>
              </View>
            ) : null}
          </View>
          <T color="#fff" style={{ fontSize: 48, fontWeight: '700', letterSpacing: -1, marginTop: 8, fontVariant: ['tabular-nums'] }}>
            {fmtInt(odo)}
            <T v="title3" color="rgba(255,255,255,0.8)">
              {' '}
              {tr('km')}
            </T>
          </T>
          <T v="subhead" color="rgba(255,255,255,0.85)">
            {perDay > 0 ? tr('≈ {d} km/day · {y} km/year', { d: fmtInt(perDay), y: fmtInt(perDay * 365) }) : tr('Log readings to see your driving pace')}
          </T>
        </View>
      </View>

      {/* Quick actions */}
      <View style={s.actions}>
        <Quick icon="speedometer" color={t.tint} label={tr('Mileage')} onPress={() => router.push('/mileage')} />
        <Quick icon="flame" color={t.orange} label={tr('Fuel')} onPress={() => router.push('/fuel')} />
        <Quick icon="construct" color={t.indigo} label={tr('Part')} onPress={() => router.push('/part')} />
        <Quick icon="navigate" color={t.green} label={tr('Drive')} onPress={() => router.push('/drive')} />
      </View>

      <TodoSection open={issues.filter((i) => !i.closedAt)} />

      <Documents car={car} />

      {/* Mileage chart */}
      <View style={{ marginHorizontal: 16, marginBottom: 28 }}>
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', marginBottom: 6 }}>
            <T v="headline" style={{ flex: 1 }}>
              {tr('Mileage')}
            </T>
            <T v="footnote" color={t.text2}>
              {plural(series.length, '{n} reading', '{n} readings')}
            </T>
          </View>
          {series.length >= 2 ? (
            <AreaChart data={series.map((r) => ({ x: new Date(r.date).getTime(), y: r.km }))} formatY={(v) => fmtKm(v)} color={car.color === '#1C1C1E' ? t.tint : car.color} />
          ) : (
            <T v="subhead" color={t.text2} style={{ paddingVertical: 24, textAlign: 'center' }}>
              {tr('Add at least two odometer readings to see the chart.')}
            </T>
          )}
        </Card>
      </View>

      {/* Stats */}
      <View style={{ marginHorizontal: 16, marginBottom: 28 }}>
        <Card>
          <StatGrid>
            <Stat label={tr('Consumption')} icon="water" color={t.orange} value={fuelS.avgConsumption ? fmt1(fuelS.avgConsumption) : '—'} unit={tr('L/100km')} />
            <Stat label={tr('This month')} icon="calendar" color={t.tint} value={fmtMoney0(monthSpend, cur)} />
            <Stat label={tr('Fuel total')} icon="flame" color={t.red} value={fmtMoney0(fuelS.totalCost, cur)} />
            <Stat label={tr('Parts total')} icon="construct" color={t.indigo} value={fmtMoney0(partsCost, cur)} />
            <Stat label={tr('Cost per km')} icon="trending-up" color={t.teal} value={fuelS.costPerKm ? fmtMoney(fuelS.costPerKm, cur) : '—'} />
            <Stat label={tr('Journeys')} icon="navigate" color={t.green} value={String(journeys.length)} unit={journeys.length ? fmtKm(journeys.reduce((s, j) => s + j.distanceKm, 0)) : undefined} />
          </StatGrid>
        </Card>
      </View>

      {service.length ? (
        <Section header={tr('Upcoming service')}>
          {service.map(({ part, remaining, progress, dueKm }) => {
            const color = remaining < 0 ? t.red : remaining < 1000 ? t.orange : t.green;
            return (
              <Row
                key={part.id}
                icon={CATEGORY_META[part.category].icon}
                iconColor={CATEGORY_META[part.category].color}
                title={part.name}
                subtitle={
                  <View style={{ marginTop: 6 }}>
                    <View style={{ height: 5, borderRadius: 3, backgroundColor: t.fill, overflow: 'hidden' }}>
                      <View style={{ width: `${progress * 100}%`, height: 5, backgroundColor: color }} />
                    </View>
                    <T v="caption" color={t.text2} style={{ marginTop: 4 }}>
                      {tr('Due at {km}', { km: fmtKm(dueKm) })}
                    </T>
                  </View>
                }
                value={remaining < 0 ? tr('{km} over', { km: fmtKm(-remaining) }) : fmtKm(remaining)}
                valueColor={color}
                onPress={() => router.push({ pathname: '/part', params: { id: part.id } })}
              />
            );
          })}
        </Section>
      ) : null}

      {Platform.OS !== 'web' && (series.length > 1 || journeys.length || fuel.length) ? (
        <Section>
          <Row
            icon="share-social"
            iconColor={t.pink}
            title={tr('Share Your Stats')}
            subtitle={tr('A story picture of your month or year')}
            onPress={() => router.push({ pathname: '/share', params: { kind: 'recap' } })}
          />
        </Section>
      ) : null}

      {recent.length ? (
        <Section header={tr('Recent activity')} right={<Pressable onPress={() => router.push('/logs')}><T v="footnote" color={t.tint}>{tr('See all')}</T></Pressable>}>
          {recent.map((r) => (
            <Row key={r.id} icon={r.icon} iconColor={r.color} title={r.title} subtitle={`${fmtDate(r.date)} · ${r.sub}`} value={r.value || undefined} onPress={r.go} />
          ))}
        </Section>
      ) : null}
    </Screen>
  );
}

function Quick({ icon, color, label, onPress }: { icon: IconName; color: string; label: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={() => (haptic(), onPress())}
      style={({ pressed }) => [s.quick, { backgroundColor: t.card, opacity: pressed ? 0.7 : 1 }]}
    >
      <View style={[s.quickIcon, { backgroundColor: color + '1F' }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <T v="footnote" style={{ fontWeight: '600', marginTop: 6 }}>
        {label}
      </T>
    </Pressable>
  );
}

const s = StyleSheet.create({
  hero: { borderRadius: 24, padding: 20, overflow: 'hidden' },
  heroGlow: { position: 'absolute', right: -60, top: -60, width: 200, height: 200, borderRadius: 100, backgroundColor: 'rgba(255,255,255,0.12)' },
  plate: { backgroundColor: '#fff', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2, borderWidth: 1, borderColor: 'rgba(0,0,0,0.2)' },
  actions: { flexDirection: 'row', gap: 10, marginHorizontal: 16, marginBottom: 16 },
  quick: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: 16 },
  quickIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
});

/** Open problems (most urgent first) and upgrades. */
function TodoSection({ open }: { open: Issue[] }) {
  const t = useTheme();
  return (
    <Section
      header={tr('To do')}
      right={
        open.length > 3 ? (
          <Pressable onPress={() => router.navigate({ pathname: '/logs', params: { tab: 'todo' } })}>
            <T v="footnote" color={t.tint}>
              {tr('See all')}
            </T>
          </Pressable>
        ) : undefined
      }
    >
      {open.slice(0, 3).map((i) => (
        <IssueRow key={i.id} issue={i} />
      ))}
      <Row
        icon="add"
        iconColor={t.tint}
        title={open.length ? tr('Add Problem or Upgrade') : tr('Add a problem or upgrade')}
        subtitle={open.length ? undefined : tr('A leak, a warning light, or sports seats you want')}
        onPress={() => router.push('/issue')}
      />
    </Section>
  );
}
