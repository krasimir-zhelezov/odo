export type FuelType = 'petrol' | 'diesel' | 'lpg' | 'electric' | 'hybrid';

/** LPG cars have two tanks (LPG and petrol), so their fill-ups say which one. */
export const isDualFuel = (car?: { fuelType: FuelType }) => car?.fuelType === 'lpg';

export interface Car {
  id: string;
  name: string;
  make: string;
  model: string;
  year?: number;
  plate?: string;
  vin?: string;
  color: string;
  fuelType: FuelType;
  tankSize?: number;
  createdAt: string;
}

export interface MileageEntry {
  id: string;
  carId: string;
  date: string; // ISO date
  km: number;
  note?: string;
}

export interface PartEntry {
  id: string;
  carId: string;
  date: string;
  km: number;
  name: string;
  category: PartCategory;
  price: number;
  labor?: number;
  brand?: string;
  note?: string;
  nextServiceKm?: number; // interval in km, e.g. 15000 for oil
}

/** What went into the tank. Only LPG cars choose: they also fill petrol, in a separate tank. */
export type FillFuel = 'lpg' | 'petrol';

export interface FuelEntry {
  id: string;
  carId: string;
  date: string;
  km: number; // odometer at fill-up
  /** LPG cars only; missing means the car's main fuel (LPG). */
  fuel?: FillFuel;
  liters: number;
  pricePerLiter: number;
  total: number;
  fullTank: boolean;
  station?: string;
  note?: string;
}

export interface TrackPoint {
  lat: number;
  lng: number;
  t: number; // ms epoch
  speed: number; // km/h
  /** First point after a pause: the stretch before it was not driven, so it isn't counted. */
  resume?: true;
}

export interface PlayedTrack {
  id: string;
  name: string;
  artists: string;
  album: string;
  image?: string;
  playedAt: string;
  url?: string;
}

export interface Journey {
  id: string;
  carId: string;
  name?: string;
  startedAt: number;
  endedAt: number;
  points: TrackPoint[];
  distanceKm: number;
  durationMs: number;
  movingMs: number;
  avgKmh: number;
  movingAvgKmh: number;
  maxKmh: number;
  /** Time spent paused (stops like a fuel station), not counted in the duration. */
  pausedMs?: number;
  tracks?: PlayedTrack[];
  addedToOdometer?: boolean;
}

export type ReminderKind = 'inspection' | 'insurance' | 'vignette' | 'casco' | 'tax' | 'extinguisher' | 'custom';

/** A document or fee that expires on a date (annual inspection, insurance, vignette…). */
export interface Reminder {
  id: string;
  carId: string;
  kind: ReminderKind;
  title?: string; // for custom reminders
  validFrom?: string; // ISO date
  expiresAt: string; // ISO date (last valid day)
  price?: number;
  provider?: string; // insurer, inspection station…
  number?: string; // policy / vignette number
  note?: string;
  source?: 'manual' | 'bgtoll' | 'official';
  checkedAt?: number; // last online check (ms)
  notificationIds?: string[];
}

export interface SpotifyAuth {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number; // ms epoch
  displayName?: string;
}

export interface Settings {
  currency: string;
  language?: 'system' | 'en' | 'bg';
  appearance?: 'system' | 'light' | 'dark';
  activeCarId?: string;
  spotifyClientId?: string;
  spotify?: SpotifyAuth;
  /** Look for a new Odo release on GitHub at launch (default on). */
  updateCheck?: boolean;
}

export interface Data {
  version: 1;
  cars: Car[];
  mileage: MileageEntry[];
  parts: PartEntry[];
  fuel: FuelEntry[];
  journeys: Journey[];
  reminders: Reminder[];
  settings: Settings;
}

export const PART_CATEGORIES = [
  'Oil & Fluids',
  'Filters',
  'Brakes',
  'Tires & Wheels',
  'Battery & Electrical',
  'Engine',
  'Cooling',
  'Fuel System',
  'Suspension',
  'Transmission',
  'Timing',
  'Body & Glass',
  'Interior',
  'Audio',
  'Inspection',
  'Other',
] as const;
export type PartCategory = (typeof PART_CATEGORIES)[number];

export const CAR_COLORS = ['#007AFF', '#FF3B30', '#34C759', '#FF9500', '#AF52DE', '#1C1C1E', '#8E8E93', '#30B0C7', '#FF2D55', '#A2845E'];
