import { journeyStats } from './stats';
import type { Car, Data, FuelEntry, Journey, MileageEntry, PartEntry, Reminder, TrackPoint } from './types';
import { t as tr } from './i18n';

/** Realistic sample data so you can explore the app before logging your own. */
export function demoData(base: Data): Data {
  const carId = 'demo-' + Date.now().toString(36);
  const car: Car = { id: carId, name: 'Golf', make: 'Volkswagen', model: 'Golf 2.0 TDI', year: 2018, plate: 'CA 1234 AB', color: '#007AFF', fuelType: 'diesel', tankSize: 50, createdAt: new Date().toISOString() };

  const day = 864e5;
  const now = Date.now();
  const start = now - 365 * day;
  const startKm = 98400;
  const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
  const kmAt = (t: number) => Math.round(startKm + ((t - start) / day) * 46 + Math.sin(t / (day * 30)) * 120);

  const fuel: FuelEntry[] = [];
  let t = start + 3 * day;
  let i = 0;
  while (t < now) {
    const liters = Math.round((38 + Math.random() * 10) * 100) / 100;
    const ppl = Math.round((1.48 + Math.sin(i / 4) * 0.08 + Math.random() * 0.04) * 1000) / 1000;
    fuel.push({ id: `${carId}-f${i}`, carId, date: iso(t), km: kmAt(t), liters, pricePerLiter: ppl, total: Math.round(liters * ppl * 100) / 100, fullTank: i % 7 !== 3, station: ['Shell', 'OMV', 'Lukoil', 'Eko'][i % 4] });
    t += (13 + Math.random() * 6) * day;
    i++;
  }

  const mileage: MileageEntry[] = [];
  for (let m = 0; m <= 12; m++) {
    const tt = start + m * 30 * day;
    if (tt < now) mileage.push({ id: `${carId}-m${m}`, carId, date: iso(tt), km: kmAt(tt) });
  }

  const p = (n: number, name: string, category: PartEntry['category'], price: number, daysAgo: number, extra: Partial<PartEntry> = {}): PartEntry => ({
    id: `${carId}-p${n}`,
    carId,
    name: tr(name),
    category,
    price,
    date: iso(now - daysAgo * day),
    km: kmAt(now - daysAgo * day),
    ...extra,
  });
  const parts: PartEntry[] = [
    p(1, 'Engine oil', 'Oil & Fluids', 62, 300, { brand: 'Castrol 5W-30', nextServiceKm: 15000, labor: 20 }),
    p(2, 'Oil filter', 'Filters', 14, 300, { brand: 'Mann', nextServiceKm: 15000 }),
    p(3, 'Front pads', 'Brakes', 78, 210, { brand: 'Brembo', nextServiceKm: 40000, labor: 45 }),
    p(4, 'Winter tires', 'Tires & Wheels', 420, 60, { brand: 'Michelin Alpin 6', labor: 30 }),
    p(5, 'Cabin filter', 'Filters', 18, 150, { nextServiceKm: 15000 }),
    p(6, 'Battery', 'Battery & Electrical', 145, 120, { brand: 'Varta' }),
    p(7, 'Annual inspection', 'Inspection', 45, 90),
    p(8, 'Wiper blades', 'Body & Glass', 24, 40),
  ];

  // A synthetic ~60 km trip.
  const points: TrackPoint[] = [];
  const t0 = now - 3 * day;
  let lat = 42.6977,
    lng = 23.3219,
    tt = t0;
  for (let k = 0; k < 360; k++) {
    const speed = k < 20 ? 25 + k * 2 : k > 340 ? 40 - (k - 340) : 85 + Math.sin(k / 15) * 30 + Math.random() * 8;
    const dtS = 10;
    const distKm = (speed * dtS) / 3600;
    const bearing = 1.95 + Math.sin(k / 40) * 0.35;
    lat += (distKm / 111) * Math.cos(bearing);
    lng += (distKm / (111 * Math.cos((lat * Math.PI) / 180))) * Math.sin(bearing);
    tt += dtS * 1000;
    points.push({ lat, lng, t: tt, speed: Math.round(speed) });
  }
  const journey: Journey = {
    id: `${carId}-j1`,
    carId,
    name: tr('Weekend trip'),
    startedAt: t0,
    endedAt: tt,
    points,
    ...journeyStats(points, t0, tt),
    tracks: [
      { id: 'd1', name: 'Open Road', artists: 'Sample Artist', album: 'Highway', playedAt: new Date(t0 + 4 * 60000).toISOString() },
      { id: 'd2', name: 'Night Drive', artists: 'Demo Band', album: 'Cruise Control', playedAt: new Date(t0 + 9 * 60000).toISOString() },
      { id: 'd3', name: 'Mile Marker', artists: 'The Placeholders', album: 'Road Songs', playedAt: new Date(t0 + 13 * 60000).toISOString() },
    ],
  };

  // Repeated city drives so the heat map has busy and quiet roads: a daily commute, plus a few trips to the gym.
  const drive = (way: [number, number][], t0: number, id: string, name?: string): Journey => {
    const pts: TrackPoint[] = [];
    let tt = t0;
    const jitter = () => (Math.random() - 0.5) * 0.00008; // ~±4 m of GPS drift
    for (let w = 1; w < way.length; w++) {
      const [la0, ln0] = way[w - 1];
      const [la1, ln1] = way[w];
      const distKm = Math.hypot((la1 - la0) * 111, (ln1 - ln0) * 111 * Math.cos((la0 * Math.PI) / 180));
      const steps = Math.max(1, Math.round(distKm / 0.08));
      for (let s = 0; s < steps; s++) {
        const k = s / steps;
        const speed = 30 + Math.random() * 25;
        tt += ((distKm / steps) / speed) * 3600_000;
        pts.push({ lat: la0 + (la1 - la0) * k + jitter(), lng: ln0 + (ln1 - ln0) * k + jitter(), t: tt, speed: Math.round(speed) });
      }
    }
    return { id, carId, name, startedAt: t0, endedAt: tt, points: pts, ...journeyStats(pts, t0, tt) };
  };
  const home: [number, number] = [42.6977, 23.3219];
  const commute: [number, number][] = [home, [42.6935, 23.3215], [42.6905, 23.3302], [42.6862, 23.3365], [42.6802, 23.3412], [42.6745, 23.3505], [42.6712, 23.3598]];
  const gym: [number, number][] = [...commute.slice(0, 4), [42.6878, 23.3455], [42.6901, 23.3552], [42.6935, 23.3611]];
  const city: Journey[] = [];
  for (let d = 1; d <= 9; d++) {
    const morning = new Date(now - d * day);
    morning.setHours(7, 40 + ((d * 7) % 25), 0, 0);
    const t0 = morning.getTime();
    city.push(drive(commute, t0, `${carId}-c${d}a`, tr('Commute')));
    if (d % 3) city.push(drive([...commute].reverse(), t0 + 9 * 3600_000, `${carId}-c${d}b`, tr('Commute')));
    if (d % 3 === 0) city.push(drive(gym, t0 + 10 * 3600_000, `${carId}-g${d}`, tr('Gym')));
  }

  const reminders: Reminder[] = [
    { id: `${carId}-r1`, carId, kind: 'inspection', validFrom: iso(now - 345 * day), expiresAt: iso(now + 19 * day), price: 55, provider: 'ГТП Люлин' },
    { id: `${carId}-r2`, carId, kind: 'insurance', validFrom: iso(now - 120 * day), expiresAt: iso(now + 244 * day), price: 312, provider: 'ДЗИ', number: 'BG/06/125000123456' },
    { id: `${carId}-r3`, carId, kind: 'tax', validFrom: iso(now - 200 * day), expiresAt: iso(now + 165 * day), price: 98 },
  ];

  return {
    ...base,
    reminders: [...(base.reminders ?? []), ...reminders],
    cars: [...base.cars, car],
    fuel: [...base.fuel, ...fuel],
    mileage: [...base.mileage, ...mileage],
    parts: [...base.parts, ...parts],
    journeys: [...base.journeys, ...city, journey].sort((a, b) => b.startedAt - a.startedAt),
    settings: { ...base.settings, activeCarId: carId },
  };
}
