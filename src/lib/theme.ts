import { Platform, useColorScheme } from 'react-native';
import { useAppearance } from './store';

// iOS system palette (light / dark), used on every platform for a consistent Apple look.
const light = {
  bg: '#F2F2F7', // systemGroupedBackground
  card: '#FFFFFF', // secondarySystemGroupedBackground
  cardAlt: '#F2F2F7',
  fill: 'rgba(120,120,128,0.12)', // tertiarySystemFill
  text: '#000000',
  text2: 'rgba(60,60,67,0.6)', // secondaryLabel
  text3: 'rgba(60,60,67,0.3)', // tertiaryLabel
  separator: 'rgba(60,60,67,0.29)',
  tint: '#007AFF',
  green: '#34C759',
  red: '#FF3B30',
  orange: '#FF9500',
  yellow: '#FFCC00',
  teal: '#30B0C7',
  indigo: '#5856D6',
  purple: '#AF52DE',
  pink: '#FF2D55',
  gray: '#8E8E93',
  spotify: '#1DB954',
  tabBar: 'rgba(249,249,249,0.94)',
  dark: false,
};

const dark: typeof light = {
  bg: '#000000',
  card: '#1C1C1E',
  cardAlt: '#2C2C2E',
  fill: 'rgba(118,118,128,0.24)',
  text: '#FFFFFF',
  text2: 'rgba(235,235,245,0.6)',
  text3: 'rgba(235,235,245,0.3)',
  separator: 'rgba(84,84,88,0.65)',
  tint: '#0A84FF',
  green: '#30D158',
  red: '#FF453A',
  orange: '#FF9F0A',
  yellow: '#FFD60A',
  teal: '#40C8E0',
  indigo: '#5E5CE6',
  purple: '#BF5AF2',
  pink: '#FF375F',
  gray: '#8E8E93',
  spotify: '#1ED760',
  tabBar: 'rgba(22,22,24,0.94)',
  dark: true,
};

export type Theme = typeof light;

/** The palette for the appearance picked in Settings, or the phone's setting when it is "System". */
export function useTheme(): Theme {
  const system = useColorScheme();
  const pref = useAppearance();
  const scheme = pref === 'system' ? system : pref;
  return scheme === 'dark' ? dark : light;
}

export const font = Platform.select({
  web: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "Helvetica Neue", Helvetica, Arial, sans-serif',
  default: undefined,
});

export const type = {
  largeTitle: { fontSize: 34, fontWeight: '700' as const, letterSpacing: 0.37 },
  title1: { fontSize: 28, fontWeight: '700' as const, letterSpacing: 0.36 },
  title2: { fontSize: 22, fontWeight: '700' as const, letterSpacing: 0.35 },
  title3: { fontSize: 20, fontWeight: '600' as const, letterSpacing: 0.38 },
  headline: { fontSize: 17, fontWeight: '600' as const, letterSpacing: -0.41 },
  body: { fontSize: 17, fontWeight: '400' as const, letterSpacing: -0.41 },
  callout: { fontSize: 16, fontWeight: '400' as const, letterSpacing: -0.32 },
  subhead: { fontSize: 15, fontWeight: '400' as const, letterSpacing: -0.24 },
  footnote: { fontSize: 13, fontWeight: '400' as const, letterSpacing: -0.08 },
  caption: { fontSize: 12, fontWeight: '400' as const, letterSpacing: 0 },
};

export const radius = { card: 14, button: 12, pill: 999 };

// Max content width so the web version looks like a centered app column on big screens.
export const MAX_WIDTH = 720;
