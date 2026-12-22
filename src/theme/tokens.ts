export type ThemeName = 'dark' | 'light';
export type ThemePreference = 'system' | ThemeName;

export type Palette = {
  bg: string;
  surface: string;
  surface2: string;
  line: string;
  text: string;
  muted: string;
  /**
   * The primary colour (#BFFA00). Always a fill with `onAccent` content on top, never text:
   * primary buttons, add button, switch track, selected states, active tab pill, progress fills.
   */
  accent: string;
  /** Text and icons drawn on top of `accent`. */
  onAccent: string;
  /** Positive (income) amounts. */
  positiveText: string;
  /** Background of progress bars behind the `accent` fill. */
  progressTrack: string;
  /** Over-budget text. Always paired with a text label. */
  warn: string;
  /** Over-budget bars. */
  warnBar: string;
  /** Dimmed backdrop behind bottom sheets. */
  scrim: string;
};

export const palettes: Record<ThemeName, Palette> = {
  dark: {
    bg: '#0F1318',
    surface: '#181E26',
    surface2: '#212934',
    line: '#2A3340',
    text: '#F3F5F7',
    muted: '#A3AEBB',
    accent: '#BFFA00',
    onAccent: '#0F1318',
    positiveText: '#BFFA00',
    progressTrack: '#2A3340',
    warn: '#FFAA66',
    warnBar: '#FF8A3D',
    scrim: '#00000073',
  },
  light: {
    bg: '#F4F6F8',
    surface: '#FFFFFF',
    surface2: '#E9EDF1',
    line: '#D9DFE6',
    text: '#10161D',
    muted: '#55616E',
    accent: '#BFFA00',
    onAccent: '#10161D',
    positiveText: '#10161D',
    progressTrack: '#10161D',
    warn: '#B4510A',
    warnBar: '#E0701A',
    scrim: '#00000073',
  },
};

/** Category colours from the design canvas. "other" is the neutral grey for spending without a category. */
export const CATEGORY_COLOR_KEYS = [
  'food',
  'groceries',
  'transport',
  'bills',
  'phone',
  'health',
  'education',
  'entertainment',
  'rent',
  'gameya',
  'charity',
  'salary',
  'other',
] as const;
export type CategoryColorKey = (typeof CATEGORY_COLOR_KEYS)[number];

/**
 * Colours offered when editing a category. "other" grey is reserved for "no category", and "salary" is left out
 * because in the light theme it is the same green as "charity" (a category already using it still shows it).
 */
export const CATEGORY_COLOR_CHOICES: readonly CategoryColorKey[] = CATEGORY_COLOR_KEYS.filter(
  (key) => key !== 'other' && key !== 'salary',
);

export const categoryColors: Record<ThemeName, Record<CategoryColorKey, string>> = {
  dark: {
    food: '#FFAA66',
    groceries: '#5FD4D6',
    transport: '#7DB8FF',
    bills: '#F5D76E',
    phone: '#8FE3A8',
    health: '#FF8F8F',
    education: '#A8C5FF',
    entertainment: '#C9A2FF',
    rent: '#FF9BB0',
    gameya: '#F0A6E0',
    charity: '#B8D97A',
    salary: '#C6F56B',
    other: '#A3AEBB',
  },
  light: {
    food: '#C2540A',
    groceries: '#0E7C86',
    transport: '#1D62C4',
    bills: '#8A6A00',
    phone: '#1E7F45',
    health: '#B42318',
    education: '#3A56C5',
    entertainment: '#7440C9',
    rent: '#C02B55',
    gameya: '#A21CAF',
    charity: '#4D7C0F',
    salary: '#4D7C0F',
    other: '#55616E',
  },
};

export const radius = {
  input: 14,
  chip: 14,
  button: 18,
  card: 20,
  cardLarge: 24,
  pill: 999,
} as const;

export const size = {
  button: 54,
  input: 48,
  touch: 44,
  chip: 44,
  screenPadding: 20,
  screenTop: 56,
  iconStroke: 1.75,
} as const;

/** Adds an alpha channel to a #RRGGBB colour. */
export function withAlpha(hex: string, alpha: number): string {
  const a = Math.round(Math.min(1, Math.max(0, alpha)) * 255)
    .toString(16)
    .padStart(2, '0');
  return `${hex}${a}`;
}
