import { categoryOf } from '../model/activities';
import type { IconName } from '../components/Icon';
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
  /** The distinct kinds of thing done that day (run, weights, surfing…), in the order done. */
  icons: IconName[];
  future: boolean;
}

function dayCells(sessions: Session[], first: Date, count: number, now: number): DayCell[] {
  const byDay = new Map<string, { count: number; seconds: number; runs: number; activities: number; icons: IconName[] }>();
  for (const s of [...sessions].sort((a, b) => a.startedAt - b.startedAt)) {
    const k = dayKey(s.startedAt);
    const cur = byDay.get(k) ?? { count: 0, seconds: 0, runs: 0, activities: 0, icons: [] };
    const icon = categoryOf(s).icon;
    const kind = sessionKind(s);
    byDay.set(k, {
      count: cur.count + 1,
      seconds: cur.seconds + s.durationSec,
      runs: cur.runs + (kind === 'run' ? 1 : 0),
      activities: cur.activities + (kind === 'activity' ? 1 : 0),
      icons: cur.icons.includes(icon) ? cur.icons : [...cur.icons, icon],
    });
  }
  const today = dayKey(now);
  const cells: DayCell[] = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(first.getFullYear(), first.getMonth(), first.getDate() + i);
    const k = dayKey(d);
    const got = byDay.get(k);
    cells.push({ date: k, count: got?.count ?? 0, runs: got?.runs ?? 0, activities: got?.activities ?? 0, seconds: got?.seconds ?? 0, icons: got?.icons ?? [], future: k > today });
  }
  return cells;
}

/** `weeks` Monday-to-Sunday weeks ending with the current one, oldest day first. */
export function activityGrid(sessions: Session[], now: number, weeks = 4): DayCell[] {
  const m = mondayOf(now);
  return dayCells(sessions, new Date(m.getFullYear(), m.getMonth(), m.getDate() - (weeks - 1) * 7), weeks * 7, now);
}

/** The Monday (YYYY-MM-DD) of the week containing `ts`. */
export function weekStartKey(ts: number): string {
  return dayKey(mondayOf(ts));
}

/** A week start moved by whole weeks. */
export function shiftWeek(start: string, weeks: number): string {
  const [y, m, d] = start.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + weeks * 7));
}

export interface WeekSummary {
  start: string;
  end: string;
  days: DayCell[];
  sessions: number;
  /** Days with at least one session. */
  activeDays: number;
  seconds: number;
  /** Kilometres covered on runs (other activities' distances are not included). */
  runKm: number;
  runs: number;
}

/** One Monday-to-Sunday week in full: its seven days and its totals. */
export function weekSummary(sessions: Session[], start: string, now: number): WeekSummary {
  const [y, m, d] = start.split('-').map(Number);
  const days = dayCells(sessions, new Date(y, m - 1, d), 7, now);
  const inWeek = new Set(days.map((c) => c.date));
  const mine = sessions.filter((s) => inWeek.has(dayKey(s.startedAt)));
  let runKm = 0;
  for (const s of mine) if (sessionKind(s) === 'run') runKm += s.distanceKm ?? 0;
  return {
    start,
    end: days[6].date,
    days,
    sessions: mine.length,
    activeDays: days.filter((c) => c.count > 0).length,
    seconds: mine.reduce((t, s) => t + s.durationSec, 0),
    runKm: Math.round(runKm * 100) / 100,
    runs: mine.filter((s) => sessionKind(s) === 'run').length,
  };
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
  /** Kilometres covered on runs. */
  runKm: number;
}

/** `weeks` Monday-to-Sunday totals ending with the current week, oldest first. */
export function weeklyTotals(sessions: Session[], now: number, weeks = 12): WeekTotal[] {
  const first = mondayOf(now);
  const out: WeekTotal[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    out.push({ start: dayKey(new Date(first.getFullYear(), first.getMonth(), first.getDate() - i * 7)), sessions: 0, seconds: 0, runKm: 0 });
  }
  const byStart = new Map(out.map((w) => [w.start, w]));
  for (const s of sessions) {
    if (s.startedAt > now) continue;
    const w = byStart.get(dayKey(mondayOf(s.startedAt)));
    if (!w) continue;
    w.sessions += 1;
    w.seconds += s.durationSec;
    if (sessionKind(s) === 'run') w.runKm += s.distanceKm ?? 0;
  }
  for (const w of out) w.runKm = Math.round(w.runKm * 100) / 100;
  return out;
}

export interface MixRow {
  key: string;
  name: string;
  icon: IconName;
  kind: SessionKind;
  count: number;
  seconds: number;
  km: number;
}

/** What you do, ranked by how often (then by time). */
export function activityMix(sessions: Session[]): MixRow[] {
  const rows = new Map<string, MixRow & { lastAt: number }>();
  for (const s of sessions) {
    const cat = categoryOf(s);
    const cur = rows.get(cat.key) ?? { key: cat.key, name: cat.name, icon: cat.icon, kind: sessionKind(s), count: 0, seconds: 0, km: 0, lastAt: 0 };
    cur.count += 1;
    cur.seconds += s.durationSec;
    cur.km += s.distanceKm ?? 0;
    if (s.startedAt >= cur.lastAt) {
      cur.lastAt = s.startedAt;
      cur.name = cat.name; // most recent spelling
    }
    rows.set(cat.key, cur);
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
  /** Kilometres covered on runs. */
  totalRunKm: number;
  totalSeconds: number;
  totalSessions: number;
}

/** A run has to be at least this far to count towards the best pace. */
const MIN_PACE_KM = 1;

export function records(sessions: Session[]): Records {
  const out: Records = { totalRunKm: 0, totalSeconds: 0, totalSessions: sessions.length };
  const perWeek = new Map<string, number>();
  const ordered = [...sessions].sort((a, b) => a.startedAt - b.startedAt);
  for (const s of ordered) {
    out.totalSeconds += s.durationSec;
    if (sessionKind(s) === 'run') out.totalRunKm += s.distanceKm ?? 0;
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
  out.totalRunKm = Math.round(out.totalRunKm * 100) / 100;
  for (const [start, n] of perWeek) {
    if (n > (out.busiestWeek?.sessions ?? 0) || (n === out.busiestWeek?.sessions && start > out.busiestWeek.start)) {
      out.busiestWeek = { start, sessions: n };
    }
  }
  return out;
}
