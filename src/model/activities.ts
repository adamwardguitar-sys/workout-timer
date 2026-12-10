import { sessionKind, type Session } from '../store/history';

export interface ActivityType {
  name: string;
  /** Whether it is measured in kilometres. */
  distance: boolean;
}

/** The activities offered with one tap, in the order shown. */
export const ACTIVITY_TYPES: ActivityType[] = [
  { name: 'Run', distance: true },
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
    if (!key || builtIn.has(key) || seen.has(key)) continue;
    seen.add(key);
    out.push(s.workoutName.trim());
  }
  return out;
}
