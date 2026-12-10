import { isWeightsName, sessionKind, type Session } from '../store/history';
import type { IconName } from '../components/Icon';

export interface ActivityType {
  name: string;
  /** Whether it is measured in kilometres. */
  distance: boolean;
}

/** The activities offered with one tap, in the order shown. */
export const ACTIVITY_TYPES: ActivityType[] = [
  { name: 'Run', distance: true },
  { name: 'Weights', distance: false },
  { name: 'Walk', distance: true },
  { name: 'Cycling', distance: true },
  { name: 'Swimming', distance: true },
  { name: 'Hiking', distance: true },
  { name: 'Surfing', distance: false },
  { name: 'Yoga', distance: false },
  { name: 'Sport', distance: false },
];

export function hasDistance(name: string): boolean {
  const n = name.trim().toLowerCase();
  if (n === 'running') return true;
  return ACTIVITY_TYPES.some((t) => t.name.toLowerCase() === n && t.distance);
}

/** Names you typed yourself (not the built-in ones), most recently used first, one spelling each. */
export function recentActivityNames(sessions: Session[]): string[] {
  const builtIn = new Set(ACTIVITY_TYPES.map((t) => t.name.toLowerCase()));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const s of [...sessions].sort((a, b) => b.startedAt - a.startedAt)) {
    if (sessionKind(s) !== 'activity') continue;
    const key = s.workoutName.trim().toLowerCase();
    if (!key || builtIn.has(key) || isWeightsName(key) || seen.has(key)) continue;
    seen.add(key);
    out.push(s.workoutName.trim());
  }
  return out;
}

const ICONS: Record<string, IconName> = {
  run: 'run',
  running: 'run',
  walk: 'walk',
  cycling: 'bike',
  swimming: 'swim',
  hiking: 'hike',
  surfing: 'surf',
  yoga: 'yoga',
  sport: 'sport',
};

/** The small icon for an activity by name; anything unknown gets the bolt. */
export function activityIcon(name: string): IconName {
  if (isWeightsName(name)) return 'kettlebell';
  return ICONS[name.trim().toLowerCase()] ?? 'bolt';
}

export interface Category {
  key: string;
  name: string;
  icon: IconName;
}

/** What a session counts as when you look back: timer workouts and weights are all "Weights". */
export function categoryOf(s: Session): Category {
  if (sessionKind(s) === 'workout') return { key: 'weights', name: 'Weights', icon: 'kettlebell' };
  return { key: s.workoutId, name: s.workoutName, icon: activityIcon(s.workoutName) };
}

/** The icon for a calendar day: what you did, or a multiple icon when it was several things. */
export function dayIcon(icons: IconName[]): IconName | undefined {
  return icons.length === 0 ? undefined : icons.length === 1 ? icons[0] : 'multi';
}
