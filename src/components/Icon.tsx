import type { ReactNode } from 'react';
import { I18nManager } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

import { size } from '@/theme/tokens';

/** Simple 24x24 line icons, drawn with a 1.75px stroke. */
const icons = {
  // Navigation and actions
  home: (
    <>
      <Path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z" />
      <Path d="M9.5 20v-6h5v6" />
    </>
  ),
  activity: (
    <>
      <Line x1="8" y1="6" x2="20" y2="6" />
      <Line x1="8" y1="12" x2="20" y2="12" />
      <Line x1="8" y1="18" x2="20" y2="18" />
      <Circle cx="4" cy="6" r="0.6" />
      <Circle cx="4" cy="12" r="0.6" />
      <Circle cx="4" cy="18" r="0.6" />
    </>
  ),
  reports: (
    <>
      <Line x1="4" y1="20" x2="20" y2="20" />
      <Line x1="7" y1="16" x2="7" y2="11" />
      <Line x1="12" y1="16" x2="12" y2="5" />
      <Line x1="17" y1="16" x2="17" y2="8" />
    </>
  ),
  budgets: (
    <>
      <Rect x="3" y="6" width="18" height="13" rx="3" />
      <Path d="M3 10h18" />
      <Line x1="15" y1="15" x2="17.5" y2="15" />
    </>
  ),
  plus: (
    <>
      <Line x1="12" y1="5" x2="12" y2="19" />
      <Line x1="5" y1="12" x2="19" y2="12" />
    </>
  ),
  minus: <Line x1="5" y1="12" x2="19" y2="12" />,
  back: (
    <>
      <Line x1="20" y1="12" x2="4" y2="12" />
      <Path d="m10 6-6 6 6 6" />
    </>
  ),
  chevron: <Path d="m9 6 6 6-6 6" />,
  close: (
    <>
      <Line x1="6" y1="6" x2="18" y2="18" />
      <Line x1="18" y1="6" x2="6" y2="18" />
    </>
  ),
  check: <Path d="m5 12.5 4.5 4.5L19 7.5" />,
  search: (
    <>
      <Circle cx="11" cy="11" r="6.5" />
      <Line x1="16" y1="16" x2="20" y2="20" />
    </>
  ),
  settings: (
    <>
      <Line x1="4" y1="7" x2="20" y2="7" />
      <Line x1="4" y1="17" x2="20" y2="17" />
      <Circle cx="9" cy="7" r="2.5" />
      <Circle cx="15" cy="17" r="2.5" />
    </>
  ),
  calendar: (
    <>
      <Rect x="4" y="5" width="16" height="15" rx="3" />
      <Line x1="4" y1="10" x2="20" y2="10" />
      <Line x1="8" y1="3" x2="8" y2="7" />
      <Line x1="16" y1="3" x2="16" y2="7" />
    </>
  ),
  backspace: (
    <>
      <Path d="M9 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6-7z" />
      <Line x1="12" y1="9.5" x2="17" y2="14.5" />
      <Line x1="17" y1="9.5" x2="12" y2="14.5" />
    </>
  ),
  trash: (
    <>
      <Line x1="4" y1="7" x2="20" y2="7" />
      <Path d="M9 7V4.5h6V7" />
      <Path d="M6.5 7 7.5 20h9l1-13" />
    </>
  ),
  globe: (
    <>
      <Circle cx="12" cy="12" r="8.5" />
      <Line x1="3.5" y1="12" x2="20.5" y2="12" />
      <Path d="M12 3.5c2.5 2.3 3.5 5.2 3.5 8.5s-1 6.2-3.5 8.5c-2.5-2.3-3.5-5.2-3.5-8.5s1-6.2 3.5-8.5z" />
    </>
  ),
  moon: <Path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z" />,
  bell: (
    <>
      <Path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" />
      <Path d="M10 20.5h4" />
    </>
  ),
  download: (
    <>
      <Line x1="12" y1="4" x2="12" y2="15" />
      <Path d="m7 10.5 5 5 5-5" />
      <Line x1="5" y1="20" x2="19" y2="20" />
    </>
  ),
  upload: (
    <>
      <Path d="M12 15V4" />
      <Path d="m7.5 8.5 4.5-4.5 4.5 4.5" />
      <Path d="M5 15v3a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-3" />
    </>
  ),
  lock: (
    <>
      <Rect x="5" y="10.5" width="14" height="9.5" rx="2.5" />
      <Path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
    </>
  ),
  repeat: (
    <>
      <Path d="M4 11V9.5A3.5 3.5 0 0 1 7.5 6H19" />
      <Path d="m16 3 3 3-3 3" />
      <Path d="M20 13v1.5a3.5 3.5 0 0 1-3.5 3.5H5" />
      <Path d="m8 21-3-3 3-3" />
    </>
  ),
  clock: (
    <>
      <Circle cx="12" cy="12" r="8.5" />
      <Path d="M12 7.5V12l3 2" />
    </>
  ),
  coins: (
    <>
      <Circle cx="12" cy="12" r="8.5" />
      <Path d="M14.5 9.5c-.5-.9-1.4-1.3-2.5-1.3-1.5 0-2.5.8-2.5 1.9 0 2.6 5 1.2 5 3.8 0 1.1-1 1.9-2.5 1.9-1.1 0-2-.4-2.5-1.3" />
      <Line x1="12" y1="6.5" x2="12" y2="17.5" />
    </>
  ),
  tag: (
    <>
      <Path d="M4 4h7.5l8.5 8.5-7.5 7.5L4 11.5z" />
      <Circle cx="8.5" cy="8.5" r="1.2" />
    </>
  ),
  edit: (
    <>
      <Path d="M4 20h4L19 9l-4-4L4 16z" />
      <Path d="m13.5 6.5 4 4" />
    </>
  ),
  transfer: (
    <>
      <Path d="M7 7h13l-3-3" />
      <Path d="M17 17H4l3 3" />
    </>
  ),
  swap: (
    <>
      <Path d="M8 4v16M8 20l-4-4M8 4l4 4" />
      <Path d="M16 20V4M16 4l4 4M16 20l-4-4" />
    </>
  ),
  archive: (
    <>
      <Rect x="4" y="5" width="16" height="4" rx="1" />
      <Path d="M5 9v10h14V9" />
      <Line x1="10" y1="13" x2="14" y2="13" />
    </>
  ),
  chevronDown: <Path d="m6 9 6 6 6-6" />,
  trendUp: <Path d="M12 19V5M6 11l6-6 6 6" />,
  trendDown: <Path d="M12 5v14M6 13l6 6 6-6" />,
  fingerprint: (
    <Path d="M12 11v4M8.5 8.5a5 5 0 0 1 8.5 3.5v2M7 12v1a5 5 0 0 0 1 3M12 7a5 5 0 0 0-5 5M17 16.5a8 8 0 0 1-1.5 3M5 9a8 8 0 0 1 14 1" />
  ),
  // Account types
  cash: (
    <>
      <Rect x="3" y="7" width="18" height="10" rx="1.5" />
      <Circle cx="12" cy="12" r="1.6" />
      <Line x1="6" y1="10" x2="6" y2="14" />
      <Line x1="18" y1="10" x2="18" y2="14" />
    </>
  ),
  bankCard: (
    <>
      <Rect x="3" y="6" width="18" height="12" rx="2" />
      <Line x1="3" y1="10" x2="21" y2="10" />
      <Line x1="7" y1="15" x2="10" y2="15" />
    </>
  ),
  instapay: <Path d="M13 3 5 14h6l-1 7 8-11h-6z" />,
  wallet: (
    <>
      <Rect x="7" y="3" width="10" height="18" rx="2" />
      <Line x1="11" y1="18" x2="13" y2="18" />
    </>
  ),
  // Category icons
  food: (
    <>
      <Path d="M7 3v7a2 2 0 0 0 2 2v9" />
      <Line x1="9" y1="3" x2="9" y2="9" />
      <Path d="M11 3v7a2 2 0 0 1-2 2" />
      <Path d="M17 21v-7h-2.5V8c0-2.5 1-4.5 2.5-5z" />
    </>
  ),
  groceries: (
    <>
      <Path d="M3 4h2.5l2.2 11h10.3l2-8H6.5" />
      <Circle cx="9" cy="19" r="1.4" />
      <Circle cx="17" cy="19" r="1.4" />
    </>
  ),
  transport: (
    <>
      <Path d="M5 11 6.5 6.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11" />
      <Rect x="3" y="11" width="18" height="6" rx="2" />
      <Line x1="6" y1="17" x2="6" y2="19.5" />
      <Line x1="18" y1="17" x2="18" y2="19.5" />
      <Circle cx="7.5" cy="14" r="0.6" />
      <Circle cx="16.5" cy="14" r="0.6" />
    </>
  ),
  bills: (
    <>
      <Path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
      <Line x1="9" y1="8" x2="15" y2="8" />
      <Line x1="9" y1="12" x2="15" y2="12" />
    </>
  ),
  entertainment: (
    <>
      <Rect x="3" y="8" width="18" height="10" rx="5" />
      <Line x1="8" y1="11" x2="8" y2="15" />
      <Line x1="6" y1="13" x2="10" y2="13" />
      <Circle cx="15" cy="14.5" r="0.6" />
      <Circle cx="17.5" cy="11.5" r="0.6" />
    </>
  ),
  rent: (
    <>
      <Circle cx="8" cy="12" r="4" />
      <Line x1="12" y1="12" x2="21" y2="12" />
      <Line x1="17" y1="12" x2="17" y2="15.5" />
      <Line x1="20" y1="12" x2="20" y2="14.5" />
    </>
  ),
  health: (
    <Path d="M12 20S4 15 4 9.5A4.2 4.2 0 0 1 12 7.5 4.2 4.2 0 0 1 20 9.5C20 15 12 20 12 20z" />
  ),
  shopping: (
    <>
      <Path d="M5 8h14l-1 12H6z" />
      <Path d="M9 8V7a3 3 0 0 1 6 0v1" />
    </>
  ),
  gift: (
    <>
      <Rect x="4" y="9" width="16" height="4" rx="1" />
      <Path d="M5.5 13v7h13v-7" />
      <Line x1="12" y1="9" x2="12" y2="20" />
      <Path d="M12 9C10 9 8 8 8 6.5S10 4 12 9c2-5 4-4 4-2.5S14 9 12 9z" />
    </>
  ),
  education: (
    <>
      <Path d="M4 5.5C6.5 4.5 9.5 4.5 12 6v13c-2.5-1.5-5.5-1.5-8-.5z" />
      <Path d="M20 5.5C17.5 4.5 14.5 4.5 12 6v13c2.5-1.5 5.5-1.5 8-.5z" />
    </>
  ),
  travel: (
    <>
      <Path d="M3 13.5 21 5l-5 15-3.5-6z" />
      <Line x1="12.5" y1="14" x2="21" y2="5" />
    </>
  ),
  coffee: (
    <>
      <Path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z" />
      <Path d="M16 10.5h1.5a2.5 2.5 0 0 1 0 5H16" />
      <Line x1="8" y1="3.5" x2="8" y2="6" />
      <Line x1="12" y1="3.5" x2="12" y2="6" />
    </>
  ),
  work: (
    <>
      <Rect x="3" y="7.5" width="18" height="12" rx="2.5" />
      <Path d="M9 7.5V5.5h6v2" />
      <Line x1="3" y1="13" x2="21" y2="13" />
    </>
  ),
  phone: (
    <>
      <Rect x="7" y="3" width="10" height="18" rx="2.5" />
      <Line x1="11" y1="17.5" x2="13" y2="17.5" />
    </>
  ),
  gameya: (
    <>
      <Path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3" />
      <Path d="M18 3v4h-4M6 21v-4h4" />
    </>
  ),
  charity: <Path d="M12 20s-6-3.8-6-8.5A3.5 3.5 0 0 1 12 9.2a3.5 3.5 0 0 1 6 2.3C18 16.2 12 20 12 20z" />,
  salary: (
    <>
      <Line x1="12" y1="4" x2="12" y2="18" />
      <Path d="m6 12 6 6 6-6" />
    </>
  ),
  freelance: (
    <>
      <Rect x="4" y="6" width="16" height="10" rx="1.5" />
      <Line x1="2" y1="19" x2="22" y2="19" />
    </>
  ),
  other: (
    <>
      <Circle cx="6" cy="12" r="0.8" />
      <Circle cx="12" cy="12" r="0.8" />
      <Circle cx="18" cy="12" r="0.8" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof icons;

/** Icons a user can pick for a category. */
export const CATEGORY_ICONS = [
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
  'freelance',
  'gift',
  'shopping',
  'travel',
  'coffee',
  'work',
  'tag',
  'other',
] as const satisfies readonly IconName[];
export type CategoryIconName = (typeof CATEGORY_ICONS)[number];

/** Icons that point in a direction and must flip in right-to-left layouts. */
const DIRECTIONAL: IconName[] = ['back', 'chevron', 'transfer'];

type IconProps = {
  name: IconName;
  color: string;
  size?: number;
};

export function Icon({ name, color, size: px = 24 }: IconProps) {
  const flip = I18nManager.isRTL && DIRECTIONAL.includes(name);
  return (
    <Svg
      width={px}
      height={px}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={size.iconStroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={flip ? { transform: [{ scaleX: -1 }] } : undefined}>
      {icons[name]}
    </Svg>
  );
}
