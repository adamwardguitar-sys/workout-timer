import { summarize, update, type RunState } from '../engine/runner';
import { addSession, MIN_LOGGED_SECONDS, sessionFromRun } from './history';
import { isWorkout } from './library';

export const ACTIVE_RUN_KEY = 'workout-timer:active-run';
export const MAX_AGE_MS = 6 * 60 * 60 * 1000;

function defaultStorage(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

export function saveActiveRun(
  state: RunState,
  storage: Storage | undefined = defaultStorage(),
  now: number = Date.now(),
): void {
  try {
    storage?.setItem(ACTIVE_RUN_KEY, JSON.stringify({ savedAt: now, state }));
  } catch {
    /* ignore */
  }
}

export function clearActiveRun(storage: Storage | undefined = defaultStorage()): void {
  try {
    storage?.removeItem(ACTIVE_RUN_KEY);
  } catch {
    /* ignore */
  }
}

function isRunState(x: unknown): x is RunState {
  if (typeof x !== 'object' || x === null) return false;
  const s = x as Record<string, unknown>;
  return (
    isWorkout(s.workout) &&
    Array.isArray(s.segments) &&
    s.segments.length > 0 &&
    typeof s.index === 'number' &&
    Number.isInteger(s.index) &&
    s.index >= 0 &&
    s.index < s.segments.length &&
    typeof s.round === 'number' &&
    typeof s.segmentStart === 'number' &&
    (s.startedAt === undefined || typeof s.startedAt === 'number') &&
    (s.pausedMs === undefined || typeof s.pausedMs === 'number') &&
    (s.pausedAt === null || typeof s.pausedAt === 'number') &&
    (s.lastCountdown === null || typeof s.lastCountdown === 'number') &&
    typeof s.laps === 'number' &&
    typeof s.finished === 'boolean' &&
    typeof s.beepSeconds === 'number'
  );
}

function readSaved(storage: Storage | undefined): { savedAt: number; state: RunState } | null {
  const raw = storage?.getItem(ACTIVE_RUN_KEY);
  if (!raw) return null;
  const saved = JSON.parse(raw) as { savedAt?: unknown; state?: unknown };
  if (typeof saved.savedAt !== 'number' || !isRunState(saved.state)) return null;
  // runs saved before time tracking existed have no start time: use the current segment's start
  const st = saved.state;
  return {
    savedAt: saved.savedAt,
    state: { ...st, startedAt: st.startedAt ?? st.segmentStart, pausedMs: st.pausedMs ?? 0 },
  };
}

/** Keep a run that was left behind in the history, as far as it got (if it got anywhere). */
function logAbandoned(saved: { savedAt: number; state: RunState }, storage: Storage | undefined): void {
  const run = saved.state;
  if (run.finished) return; // the runner logged it when it finished
  const sum = summarize(run, saved.savedAt);
  if (sum.durationSec < MIN_LOGGED_SECONDS) return;
  // an open-ended workout has no finish line: a round done is the workout done
  const completed = run.workout.rounds === null && sum.roundsDone > 0;
  addSession(sessionFromRun(run, saved.savedAt, completed), storage);
}

/** Log (once) and forget a saved run that is being moved on from. */
export function settleActiveRun(storage: Storage | undefined = defaultStorage()): void {
  try {
    const saved = readSaved(storage);
    if (saved) logAbandoned(saved, storage);
  } catch {
    /* ignore */
  }
  clearActiveRun(storage);
}

/** The saved, unfinished run, or null (also null, and cleared, when it is too old or unreadable). */
export function loadActiveRun(
  storage: Storage | undefined = defaultStorage(),
  now: number = Date.now(),
): RunState | null {
  try {
    if (!storage?.getItem(ACTIVE_RUN_KEY)) return null;
    const saved = readSaved(storage);
    if (!saved || now - saved.savedAt > MAX_AGE_MS || saved.state.finished) {
      if (saved) logAbandoned(saved, storage);
      clearActiveRun(storage);
      return null;
    }
    const run = saved.state;
    if (run.pausedAt === null) {
      const fast = update(run, now);
      if (fast.state.finished) {
        // it ran to the end while the app was closed: keep it in the history, once
        addSession(sessionFromRun(fast.state, now), storage);
        clearActiveRun(storage);
        return null;
      }
    }
    return run;
  } catch {
    return null;
  }
}
