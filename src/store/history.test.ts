import {
  HISTORY_CORRUPT_KEY,
  HISTORY_KEY,
  addSession,
  importSessions,
  loadHistory,
  makeActivity,
  makeActivityDays,
  makeManualRun,
  paceSecPerKm,
  removeSession,
  replaceSessions,
  sessionKind,
  setDetails,
  saveHistory,
  setWeights,
  sessionFromRun,
  trackedExercises,
  type Session,
} from './history';
import { startRun } from '../engine/runner';
import type { Workout } from '../model/types';
import { memStorage, throwingStorage } from '../test/memStorage';

const sess = (over: Partial<Session> = {}): Session => ({
  id: 's1',
  workoutId: 'w1',
  workoutName: 'Full Body A',
  mode: 'interval',
  startedAt: 1_700_000_000_000,
  durationSec: 600,
  roundsDone: 1,
  laps: 0,
  completed: true,
  ...over,
});

describe('history store', () => {
  it('starts empty', () => {
    expect(loadHistory(memStorage())).toEqual([]);
  });

  it('round trips sessions', () => {
    const st = memStorage();
    saveHistory([sess(), sess({ id: 's2', note: 'felt strong' })], st);
    expect(loadHistory(st)).toEqual([sess(), sess({ id: 's2', note: 'felt strong' })]);
  });

  it('addSession appends and persists', () => {
    const st = memStorage();
    const out = addSession(sess(), st);
    expect(out).toHaveLength(1);
    expect(loadHistory(st)).toHaveLength(1);
    expect(addSession(sess({ id: 's2' }), st)).toHaveLength(2);
  });

  it('addSession ignores a duplicate id (a run is only ever logged once)', () => {
    const st = memStorage();
    addSession(sess(), st);
    expect(addSession(sess({ durationSec: 1 }), st)).toHaveLength(1);
    expect(loadHistory(st)[0].durationSec).toBe(600);
  });

  it('removeSession deletes by id', () => {
    const st = memStorage();
    addSession(sess(), st);
    addSession(sess({ id: 's2' }), st);
    expect(removeSession('s1', st).map((s) => s.id)).toEqual(['s2']);
    expect(loadHistory(st).map((s) => s.id)).toEqual(['s2']);
  });

  it('keeps readable sessions and sets unreadable data aside instead of losing it', () => {
    const raw = JSON.stringify([sess(), { id: 'bad' }, sess({ id: 's3' })]);
    const st = memStorage({ [HISTORY_KEY]: raw });
    expect(loadHistory(st).map((s) => s.id)).toEqual(['s1', 's3']);
    expect(st.getItem(HISTORY_CORRUPT_KEY)).toBe(raw);
  });

  it('corrupt JSON gives an empty history and keeps the raw copy', () => {
    const st = memStorage({ [HISTORY_KEY]: '{nope' });
    expect(loadHistory(st)).toEqual([]);
    expect(st.getItem(HISTORY_CORRUPT_KEY)).toBe('{nope');
  });

  it('does not throw when storage is unavailable', () => {
    expect(loadHistory(throwingStorage())).toEqual([]);
    expect(() => addSession(sess(), throwingStorage())).not.toThrow();
  });

  it('importSessions adds only sessions it does not already have and reports how many', () => {
    const st = memStorage();
    addSession(sess(), st);
    const out = importSessions([sess(), sess({ id: 's2' }), sess({ id: 's3' })], st);
    expect(out.added).toBe(2);
    expect(loadHistory(st).map((s) => s.id)).toEqual(['s1', 's2', 's3']);
    expect(importSessions([sess({ id: 's2' })], st).added).toBe(0);
  });

  it('setWeights stores positive weights with the unit, drops blanks and zeros, and clears when none are left', () => {
    const st = memStorage();
    addSession(sess(), st);
    const out = setWeights(
      's1',
      [
        { exercise: 'Goblet Squat', value: 16 },
        { exercise: 'Bicep Curls', value: 0 },
        { exercise: '  ', value: 5 },
        { exercise: 'Flat Bench', value: 22.5 },
      ],
      'kg',
      st,
    );
    expect(out[0].weights).toEqual([
      { exercise: 'Goblet Squat', value: 16 },
      { exercise: 'Flat Bench', value: 22.5 },
    ]);
    expect(out[0].unit).toBe('kg');
    const cleared = setWeights('s1', [], 'kg', st);
    expect(cleared[0].weights).toBeUndefined();
    expect(cleared[0].unit).toBeUndefined();
  });

  it('accepts sessions with the optional tracking fields and rejects malformed ones', () => {
    const good = sess({ tracked: ['A'], weights: [{ exercise: 'A', value: 10 }], unit: 'lb' });
    const st = memStorage();
    saveHistory([good], st);
    expect(loadHistory(st)).toEqual([good]);
    const bad = { ...sess({ id: 'b' }), weights: [{ exercise: 'A', value: 'heavy' }] };
    const st2 = memStorage({ [HISTORY_KEY]: JSON.stringify([bad]) });
    expect(loadHistory(st2)).toEqual([]);
  });
});

describe('weight tracking from a run', () => {
  const w: Workout = {
    id: 'w',
    name: 'W',
    mode: 'interval',
    prepSeconds: 0,
    rounds: 1,
    advance: 'step',
    restBetweenRounds: 0,
    steps: [
      { id: '1', label: 'Goblet Squat', kind: 'timed', role: 'work', seconds: 40, weighted: true },
      { id: '2', label: 'Chin Ups', kind: 'timed', role: 'work', seconds: 40 },
      { id: '3', label: 'Rest', kind: 'timed', role: 'rest', seconds: 20, weighted: true },
      { id: '4', label: ' Goblet Squat ', kind: 'timed', role: 'work', seconds: 40, weighted: true },
      { id: '5', label: 'Bicep Curls', kind: 'timed', role: 'work', seconds: 40, weighted: true },
    ],
  };

  it('trackedExercises lists each weighted work exercise once, in order', () => {
    expect(trackedExercises(w)).toEqual(['Goblet Squat', 'Bicep Curls']);
  });

  it('a logged session remembers which exercises could be weighed', () => {
    expect(sessionFromRun(startRun(w, 0), 1000).tracked).toEqual(['Goblet Squat', 'Bicep Curls']);
    const none = { ...w, steps: w.steps.map((x) => ({ ...x, weighted: false })) };
    expect(sessionFromRun(startRun(none, 0), 1000).tracked).toBeUndefined();
  });
});

describe('manual run log', () => {
  it('makeManualRun makes a completed session for the moment given, named Run, with no time yet', () => {
    const now = new Date(2026, 10, 21, 7, 30).getTime();
    const r = makeManualRun(now);
    expect(r).toMatchObject({
      workoutId: 'run',
      workoutName: 'Run',
      mode: 'custom',
      startedAt: now,
      durationSec: 0,
      roundsDone: 0,
      laps: 0,
      completed: true,
      manual: true,
    });
    expect(makeManualRun(now).id).not.toBe(r.id);
  });

  it('a manual run round trips through storage and accepts only a boolean manual flag', () => {
    const st = memStorage();
    const r = makeManualRun(1_000);
    saveHistory([r], st);
    expect(loadHistory(st)).toEqual([r]);
    const bad = { ...r, manual: 'yes' };
    expect(loadHistory(memStorage({ [HISTORY_KEY]: JSON.stringify([bad]) }))).toEqual([]);
  });

  it('setDetails sets time in whole seconds and distance, never negative, and clears a zero distance', () => {
    const st = memStorage();
    const r = makeManualRun(1_000);
    saveHistory([r], st);
    expect(setDetails(r.id, { durationSec: 1830.6, distanceKm: 5.25 }, st)[0]).toMatchObject({
      durationSec: 1831,
      distanceKm: 5.25,
    });
    const cleared = setDetails(r.id, { durationSec: -5, distanceKm: 0 }, st)[0];
    expect(cleared.durationSec).toBe(0);
    expect('distanceKm' in cleared).toBe(false);
    expect(setDetails(r.id, { durationSec: 60 }, st)[0].distanceKm).toBeUndefined();
  });

  it('distanceKm round trips and must be a non-negative number', () => {
    const st = memStorage();
    const r = { ...makeManualRun(1_000), distanceKm: 5 };
    saveHistory([r], st);
    expect(loadHistory(st)).toEqual([r]);
    for (const bad of ['5', -1, null]) {
      expect(loadHistory(memStorage({ [HISTORY_KEY]: JSON.stringify([{ ...r, distanceKm: bad }]) }))).toEqual([]);
    }
  });
});

describe('activities', () => {
  const noon = (d: number) => new Date(2026, 10, d, 12, 0).getTime();

  it('sessionKind tells workouts, runs and other activities apart', () => {
    expect(sessionKind(sess())).toBe('workout');
    expect(sessionKind(makeManualRun(1))).toBe('run');
    expect(sessionKind(makeActivity('Surfing', 1))).toBe('activity');
    expect(sessionKind(sess({ workoutId: 'run', manual: undefined }))).toBe('workout');
  });

  it('makeActivity names the session and keeps its details', () => {
    const a = makeActivity('  Surfing ', noon(10), { durationSec: 5400, distanceKm: 0 });
    expect(a).toMatchObject({
      workoutId: 'activity:surfing',
      workoutName: 'Surfing',
      mode: 'custom',
      startedAt: noon(10),
      durationSec: 5400,
      completed: true,
      manual: true,
    });
    expect('distanceKm' in a).toBe(false);
    expect(makeActivity('Surfing', 1).id).not.toBe(a.id);
  });

  it('an activity called run or running is a run', () => {
    for (const n of ['run', 'Running', ' RUN ']) {
      const a = makeActivity(n, 1, { distanceKm: 5 });
      expect(a).toMatchObject({ workoutId: 'run', workoutName: 'Run', distanceKm: 5 });
      expect(sessionKind(a)).toBe('run');
    }
  });

  it('makeActivityDays makes one session per day from the day tapped, at midday', () => {
    const list = makeActivityDays('Surfing', noon(10) - 5 * 3_600_000, 3, noon(20), { durationSec: 3600 });
    expect(list.map((s) => new Date(s.startedAt).getDate())).toEqual([10, 11, 12]);
    expect(list.every((s) => new Date(s.startedAt).getHours() === 12)).toBe(true);
    expect(list.every((s) => s.durationSec === 3600)).toBe(true);
    expect(new Set(list.map((s) => s.id)).size).toBe(3);
  });

  it('makeActivityDays skips days that have not happened and uses the moment for today', () => {
    const now = new Date(2026, 10, 12, 8, 15).getTime();
    const list = makeActivityDays('Surfing', noon(11), 7, now);
    expect(list.map((s) => new Date(s.startedAt).getDate())).toEqual([11, 12]);
    expect(list[1].startedAt).toBe(now);
    expect(makeActivityDays('Surfing', noon(13), 3, now)).toEqual([]);
  });

  it('makeActivityDays caps the number of days at 31 and needs at least one', () => {
    expect(makeActivityDays('Surfing', noon(1), 99, noon(28) + 40 * 86_400_000)).toHaveLength(31);
    expect(makeActivityDays('Surfing', noon(1), 0, noon(28))).toHaveLength(1);
  });

  it('paceSecPerKm needs both a time and a distance', () => {
    expect(paceSecPerKm({ durationSec: 1500, distanceKm: 5 })).toBe(300);
    expect(paceSecPerKm({ durationSec: 0, distanceKm: 5 })).toBeUndefined();
    expect(paceSecPerKm({ durationSec: 1500 })).toBeUndefined();
    expect(paceSecPerKm({ durationSec: 1500, distanceKm: 0 })).toBeUndefined();
  });
});

describe('replaceSessions', () => {
  it('swaps some sessions for new ones in one go', () => {
    const st = memStorage();
    const a = makeActivity('Surfing', 1_000);
    const keep = makeActivity('Yoga', 2_000);
    saveHistory([a, keep], st);
    const b = makeActivity('Walk', 3_000);
    const next = replaceSessions([a.id], [b], st);
    expect(next.map((s) => s.id).sort()).toEqual([keep.id, b.id].sort());
    expect(loadHistory(st)).toEqual(next);
  });

  it('with nothing to add it just removes', () => {
    const st = memStorage();
    const a = makeActivity('Surfing', 1_000);
    saveHistory([a], st);
    expect(replaceSessions([a.id], [], st)).toEqual([]);
  });
});

describe('weights sessions', () => {
  it('count as workouts, whether logged by hand or by the timer', () => {
    expect(sessionKind(makeActivity('Weights', 1))).toBe('workout');
    expect(sessionKind({ ...makeActivity('Kettlebells', 1), workoutId: 'activity:kettlebells' })).toBe('workout');
    expect(sessionKind(makeActivity('Surfing', 1))).toBe('activity');
  });
});
