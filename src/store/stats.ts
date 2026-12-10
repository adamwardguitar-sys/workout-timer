import { paceSecPerKm, sessionKind, type Session, type SessionKind, type WeightUnit } from './history';

const pad = (n: number) => String(n).padStart(2, '0');

/** Local calendar day as YYYY-MM-DD. */
export function dayKey(ts: number | Date): string {
  const d = typeof ts === 'number' ? new Date(ts) : ts;
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Midnight at the start of the Monday of the week containing `ts`. */
function mondayOf(ts: number): Date {
  const d = new Date(ts);
  const offset = (d.getDay() + 6) % 7;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - offset);
}

export function thisWeek(sessions: Session[], now: number): { sessions: number; seconds: number } {
  const start = mondayOf(now).getTime();
  const mine = sessions.filter((s) => s.startedAt >= start && s.startedAt <= now);
  return { sessions: mine.length, seconds: mine.reduce((sum, s) => sum + s.durationSec, 0) };
}

export interface DayCell {
  date: string;
  count: number;
  /** How many of the day's sessions were runs logged by hand. */
  runs: number;
  /** How many were other hand-logged activities (surfing, a walk…). */
  activities: number;
  seconds: number;
  future: boolean;
}

/** `weeks` Monday-to-Sunday weeks ending with the current one, oldest day first. */
export function activityGrid(sessions: Session[], now: number, weeks = 4): DayCell[] {
  const byDay = new Map<string, { count: number; seconds: number; runs: number; activities: number }>();
  for (const s of sessions) {
    const k = dayKey(s.startedAt);
    const cur = byDay.get(k) ?? { count: 0, seconds: 0, runs: 0, activities: 0 };
    const kind = sessionKind(s);
    byDay.set(k, {
      count: cur.count + 1,
      seconds: cur.seconds + s.durationSec,
      runs: cur.runs + (kind === 'run' ? 1 : 0),
      activities: cur.activities + (kind === 'activity' ? 1 : 0),
    });
  }
  const first = mondayOf(now);
  const today = dayKey(now);
  const cells: DayCell[] = [];
  for (let i = -(weeks - 1) * 7; i < 7; i++) {
    const d = new Date(first.getFullYear(), first.getMonth(), first.getDate() + i);
    const k = dayKey(d);
    cells.push({
      date: k,
      count: byDay.get(k)?.count ?? 0,
      runs: byDay.get(k)?.runs ?? 0,
      activities: byDay.get(k)?.activities ?? 0,
      seconds: byDay.get(k)?.seconds ?? 0,
      future: k > today,
    });
  }
  return cells;
}

export function workoutStats(sessions: Session[]): Map<string, { count: number; lastAt: number }> {
  const map = new Map<string, { count: number; lastAt: number }>();
  for (const s of sessions) {
    const cur = map.get(s.workoutId);
    map.set(s.workoutId, { count: (cur?.count ?? 0) + 1, lastAt: Math.max(cur?.lastAt ?? 0, s.startedAt) });
  }
  return map;
}

export function groupByDay(sessions: Session[]): { date: string; sessions: Session[] }[] {
  const sorted = [...sessions].sort((a, b) => b.startedAt - a.startedAt);
  const groups: { date: string; sessions: Session[] }[] = [];
  for (const s of sorted) {
    const k = dayKey(s.startedAt);
    const last = groups[groups.length - 1];
    if (last && last.date === k) last.sessions.push(s);
    else groups.push({ date: k, sessions: [s] });
  }
  return groups;
}

export interface WeightPoint {
  value: number;
  unit: WeightUnit;
  at: number;
}

export interface ExerciseProgress {
  exercise: string;
  latest: WeightPoint;
  /** Every logged weight in the latest unit, oldest first (for charting). */
  points: WeightPoint[];
  /** The most recent earlier weight that was different (same unit), if any. */
  previous?: WeightPoint;
}

/** Every logged weight, oldest first, grouped by exercise name (case-insensitive). */
function weightHistory(sessions: Session[]): Map<string, { exercise: string; points: WeightPoint[] }> {
  const map = new Map<string, { exercise: string; points: WeightPoint[] }>();
  const ordered = [...sessions].sort((a, b) => a.startedAt - b.startedAt);
  for (const s of ordered) {
    for (const w of s.weights ?? []) {
      const key = w.exercise.trim().toLowerCase();
      const entry = map.get(key) ?? { exercise: w.exercise.trim(), points: [] };
      entry.exercise = w.exercise.trim(); // keep the most recent spelling
      entry.points.push({ value: w.value, unit: s.unit ?? 'kg', at: s.startedAt });
      map.set(key, entry);
    }
  }
  return map;
}

/** The most recent weight for each exercise, keyed by lower-case name. */
export function lastWeights(sessions: Session[]): Map<string, WeightPoint & { exercise: string }> {
  const out = new Map<string, WeightPoint & { exercise: string }>();
  for (const [key, e] of weightHistory(sessions)) out.set(key, { exercise: e.exercise, ...e.points[e.points.length - 1] });
  return out;
}

/** Latest weight per exercise and how it changed, most recently used first. */
export function exerciseProgress(sessions: Session[]): ExerciseProgress[] {
  const rows: ExerciseProgress[] = [];
  for (const e of weightHistory(sessions).values()) {
    const latest = e.points[e.points.length - 1];
    const previous = [...e.points]
      .reverse()
      .slice(1)
      .find((p) => p.unit === latest.unit && p.value !== latest.value);
    const points = e.points.filter((p) => p.unit === latest.unit);
    rows.push({ exercise: e.exercise, latest, points, ...(previous ? { previous } : {}) });
  }
  return rows.sort((a, b) => b.latest.at - a.latest.at);
}

export interface WeekTotal {
  /** Monday of the week, YYYY-MM-DD. */
  start: string;
  sessions: number;
  seconds: number;
  km: number;
}

/** `weeks` Monday-to-Sunday totals ending with the current week, oldest first. */
export function weeklyTotals(sessions: Session[], now: number, weeks = 12): WeekTotal[] {
  const first = mondayOf(now);
  const out: WeekTotal[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    out.push({ start: dayKey(new Date(first.getFullYear(), first.getMonth(), first.getDate() - i * 7)), sessions: 0, seconds: 0, km: 0 });
  }
  const byStart = new Map(out.map((w) => [w.start, w]));
  for (const s of sessions) {
    if (s.startedAt > now) continue;
    const w = byStart.get(dayKey(mondayOf(s.startedAt)));
    if (!w) continue;
    w.sessions += 1;
    w.seconds += s.durationSec;
    w.km += s.distanceKm ?? 0;
  }
  for (const w of out) w.km = Math.round(w.km * 100) / 100;
  return out;
}

export interface MixRow {
  key: string;
  name: string;
  kind: SessionKind;
  count: number;
  seconds: number;
  km: number;
}

/** What you do, ranked by how often (then by time). */
export function activityMix(sessions: Session[]): MixRow[] {
  const rows = new Map<string, MixRow & { lastAt: number }>();
  for (const s of sessions) {
    const cur = rows.get(s.workoutId) ?? { key: s.workoutId, name: s.workoutName, kind: sessionKind(s), count: 0, seconds: 0, km: 0, lastAt: 0 };
    cur.count += 1;
    cur.seconds += s.durationSec;
    cur.km += s.distanceKm ?? 0;
    if (s.startedAt >= cur.lastAt) {
      cur.lastAt = s.startedAt;
      cur.name = s.workoutName; // most recent spelling
    }
    rows.set(s.workoutId, cur);
  }
  return [...rows.values()]
    .map(({ lastAt: _l, ...r }) => {
      void _l;
      return { ...r, km: Math.round(r.km * 100) / 100 };
    })
    .sort((a, b) => b.count - a.count || b.seconds - a.seconds);
}

export interface Records {
  longestRun?: { km: number; at: number };
  bestPace?: { secPerKm: number; km: number; at: number };
  longestSession?: { seconds: number; name: string; at: number };
  busiestWeek?: { start: string; sessions: number };
  totalKm: number;
  totalSeconds: number;
}

/** A run has to be at least this far to count towards the best pace. */
const MIN_PACE_KM = 1;

export function records(sessions: Session[]): Records {
  const out: Records = { totalKm: 0, totalSeconds: 0 };
  const perWeek = new Map<string, number>();
  const ordered = [...sessions].sort((a, b) => a.startedAt - b.startedAt);
  for (const s of ordered) {
    out.totalSeconds += s.durationSec;
    out.totalKm += s.distanceKm ?? 0;
    const wk = dayKey(mondayOf(s.startedAt));
    perWeek.set(wk, (perWeek.get(wk) ?? 0) + 1);
    if (s.durationSec > 0 && s.durationSec > (out.longestSession?.seconds ?? 0)) {
      out.longestSession = { seconds: s.durationSec, name: s.workoutName, at: s.startedAt };
    }
    if (sessionKind(s) === 'run' && s.distanceKm && s.distanceKm > (out.longestRun?.km ?? 0)) {
      out.longestRun = { km: s.distanceKm, at: s.startedAt };
    }
    const pace = paceSecPerKm(s);
    if (sessionKind(s) === 'run' && pace !== undefined && s.distanceKm! >= MIN_PACE_KM && pace < (out.bestPace?.secPerKm ?? Infinity)) {
      out.bestPace = { secPerKm: pace, km: s.distanceKm!, at: s.startedAt };
    }
  }
  out.totalKm = Math.round(out.totalKm * 100) / 100;
  for (const [start, n] of perWeek) {
    if (n > (out.busiestWeek?.sessions ?? 0) || (n === out.busiestWeek?.sessions && start > out.busiestWeek.start)) {
      out.busiestWeek = { start, sessions: n };
    }
  }
  return out;
}
