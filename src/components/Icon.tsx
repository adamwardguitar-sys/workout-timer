import type { ReactNode } from 'react';
import type { Mode } from '../model/types';

const PATHS = {
  dumbbell: <path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11" />,
  chart: <path d="M5 20V11M12 20V4M19 20v-7M3 20h18" />,
  sliders: (
    <>
      <path d="M4 7h9M19 7h1M4 17h1M11 17h9" />
      <circle cx="16" cy="7" r="2.5" />
      <circle cx="8" cy="17" r="2.5" />
    </>
  ),
  play: <path d="M8 5.5l10 6.5-10 6.5z" fill="currentColor" />,
  pause: (
    <>
      <rect x="6" y="5" width="4" height="14" rx="1.5" fill="currentColor" />
      <rect x="14" y="5" width="4" height="14" rx="1.5" fill="currentColor" />
    </>
  ),
  copy: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="2.5" />
      <path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15" />
    </>
  ),
  trash: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />,
  back: <path d="M15 5l-7 7 7 7" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  plus: <path d="M12 5v14M5 12h14" />,
  more: (
    <>
      <circle cx="5" cy="12" r="1.6" fill="currentColor" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" />
      <circle cx="19" cy="12" r="1.6" fill="currentColor" />
    </>
  ),
  chevron: <path d="M6 9l6 6 6-6" />,
  run: (
    <>
      <circle cx="15.5" cy="4.5" r="2.1" fill="currentColor" />
      <path d="M12.5 8.5L10 14l3.5 2.5-.5 5M10 14l-3 3.5-3.5.5M12.5 8.5l4 1.5 2.5-1.5M12.5 8.5L8.5 9l-1.5 3" />
    </>
  ),
  grip: (
    <>
      <circle cx="9" cy="6" r="1.2" fill="currentColor" />
      <circle cx="15" cy="6" r="1.2" fill="currentColor" />
      <circle cx="9" cy="12" r="1.2" fill="currentColor" />
      <circle cx="15" cy="12" r="1.2" fill="currentColor" />
      <circle cx="9" cy="18" r="1.2" fill="currentColor" />
      <circle cx="15" cy="18" r="1.2" fill="currentColor" />
    </>
  ),
  prev: <path d="M7 5v14M19 5l-9 7 9 7z" />,
  next: <path d="M17 5v14M5 5l9 7-9 7z" />,
  timer: (
    <>
      <circle cx="12" cy="13.5" r="7.5" />
      <path d="M12 9.5v4l2.5 1.5M9.5 3h5" />
    </>
  ),
  bolt: <path d="M13 2.5L5 13.5h6l-1 8 8-11h-6z" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  repeat: <path d="M17 2.5l3.5 3.5L17 9.5M3.5 11V9.5A3.5 3.5 0 0 1 7 6h13.5M7 21.5L3.5 18 7 14.5M20.5 13v1.5A3.5 3.5 0 0 1 17 18H3.5" />,
  kettlebell: (
    <>
      <path d="M8.5 8.5a4 4 0 0 1 7 0" />
      <circle cx="12" cy="15" r="6" />
    </>
  ),
  walk: (
    <>
      <circle cx="13" cy="4.5" r="2" fill="currentColor" />
      <path d="M13 8.5l-1.5 5 2.5 3 .5 5M11.5 13.5l-3 2.5M13 8.5l3 3 3 .5M13 8.5L10 10l-1 3" />
    </>
  ),
  bike: (
    <>
      <circle cx="6" cy="16" r="3.5" />
      <circle cx="18" cy="16" r="3.5" />
      <path d="M6 16l3-6h6l3 6M9 10l3 6M9 10H7M15 10l-1-3h2" />
    </>
  ),
  swim: (
    <>
      <circle cx="16.5" cy="6" r="2" fill="currentColor" />
      <path d="M5 13l5-3 4 2 2-3M3 18c1.5 0 1.5-1 3-1s1.5 1 3 1 1.5-1 3-1 1.5 1 3 1 1.5-1 3-1 1.5 1 3 1" />
    </>
  ),
  hike: <path d="M2.5 19l6.5-11 4 6.5 2-3 6.5 7.5zM9 8l1.5 2.5" />,
  surf: <path d="M3 17c0-6 5-10 11-9-3 1-4 3-3 5 .8 1.8 3.5 2 6.5 1M3 20.5h18" />,
  yoga: (
    <>
      <circle cx="12" cy="5.5" r="2" fill="currentColor" />
      <path d="M12 8.5v5M7 12l5 1.5 5-1.5M5 19c2-2 5-3 7-3s5 1 7 3" />
    </>
  ),
  sport: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 3v18M3 12h18M5.5 5.5c3 3 3 10 0 13M18.5 5.5c-3 3-3 10 0 13" />
    </>
  ),
  multi: (
    <>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
    </>
  ),
  list: <path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01" />,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof PATHS;
export const ICON_NAMES = Object.keys(PATHS) as IconName[];

export const MODE_ICONS: Record<Mode, IconName> = {
  interval: 'timer',
  tabata: 'bolt',
  emom: 'clock',
  amrap: 'repeat',
  flow: 'kettlebell',
  custom: 'list',
};

/** Decorative line icon that takes the colour of the surrounding text. */
export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  return (
    <svg
      className="icon"
      data-icon={name}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  );
}
