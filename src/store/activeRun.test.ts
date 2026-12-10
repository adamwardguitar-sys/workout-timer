import { ACTIVE_RUN_KEY, clearActiveRun, loadActiveRun, saveActiveRun, settleActiveRun } from './activeRun';
import { startRun } from '../engine/runner';
import { seedWorkouts } from './seed';
import { memStorage, throwingStorage } from '../test/memStorage';
import { loadHistory } from './history';

const run = () => startRun(seedWorkouts()[0], 1_000);
const quickRun = (now: number) =>
  startRun(
    {
      ...seedWorkouts()[0],
      prepSeconds: 0,
      rounds: 1,
      advance: 'step',
      restBetweenRounds: 0,
      steps: [{ id: 'go', label: 'Go', kind: 'timed', role: 'work', seconds: 5 }],
    },
    now,
  );

describe('activeRun store', () => {
  it('round trips a run', () => {
    const st = memStorage();
    const r = run();
    saveActiveRun(r, st, 5_000);
    expect(loadActiveRun(st, 6_000)).toEqual(r);
  });

  it('is empty when nothing was saved, and after clear', () => {
    const st = memStorage();
    expect(loadActiveRun(st)).toBeNull();
    saveActiveRun(run(), st);
    clearActiveRun(st);
    expect(loadActiveRun(st)).toBeNull();
  });

  it('ignores and removes a run saved more than 6 hours ago', () => {
    const st = memStorage();
    saveActiveRun(run(), st, 0);
    expect(loadActiveRun(st, 6 * 3600_000 + 1)).toBeNull();
    expect(st.getItem(ACTIVE_RUN_KEY)).toBeNull();
  });

  it('ignores corrupt or wrong-shape data', () => {
    expect(loadActiveRun(memStorage({ [ACTIVE_RUN_KEY]: '{nope' }))).toBeNull();
    expect(loadActiveRun(memStorage({ [ACTIVE_RUN_KEY]: JSON.stringify({ savedAt: 1, state: { index: 'x' } }) }), 2)).toBeNull();
    expect(loadActiveRun(memStorage({ [ACTIVE_RUN_KEY]: JSON.stringify({ savedAt: 1, state: { ...run(), index: 99 } }) }), 2)).toBeNull();
  });

  it('ignores a finished run', () => {
    const st = memStorage();
    saveActiveRun({ ...run(), finished: true }, st);
    expect(loadActiveRun(st)).toBeNull();
  });

  it('does not throw when storage is unavailable', () => {
    expect(loadActiveRun(throwingStorage())).toBeNull();
    expect(() => saveActiveRun(run(), throwingStorage())).not.toThrow();
    expect(() => clearActiveRun(throwingStorage())).not.toThrow();
  });

  it('drops, and removes, a run that would already have finished by now', () => {
    const st = memStorage();
    saveActiveRun(quickRun(0), st, 0);
    expect(loadActiveRun(st, 60_000)).toBeNull();
    expect(st.getItem(ACTIVE_RUN_KEY)).toBeNull();
  });

  it('keeps a run that is still going, and a paused run however long ago it paused', () => {
    const st = memStorage();
    saveActiveRun(quickRun(0), st, 0);
    expect(loadActiveRun(st, 2_000)).not.toBeNull();
    const paused = { ...quickRun(0), pausedAt: 1_000 };
    saveActiveRun(paused, st, 1_000);
    expect(loadActiveRun(st, 3_600_000)).not.toBeNull();
  });

  it('logs a run that finished while the app was closed, using its real end time', () => {
    const st = memStorage();
    saveActiveRun(quickRun(0), st, 0);
    expect(loadActiveRun(st, 600_000)).toBeNull();
    const logged = loadHistory(st);
    expect(logged).toHaveLength(1);
    expect(logged[0]).toMatchObject({ completed: true, durationSec: 5, roundsDone: 1, startedAt: 0 });
    // loading again must not log it a second time
    loadActiveRun(st, 700_000);
    expect(loadHistory(st)).toHaveLength(1);
  });
});

describe('an interrupted run is kept, not lost', () => {
  const HOUR = 3600_000;

  it('a run left open for over 6 hours is logged as far as it got, once, when found', () => {
    const st = memStorage();
    const r = startRun(seedWorkouts()[0], 10_000);
    saveActiveRun(r, st, 10_000 + 20 * 60_000); // last saved 20 minutes in
    expect(loadActiveRun(st, 10_000 + 20 * 60_000 + 7 * HOUR)).toBeNull();
    const [s] = loadHistory(st);
    expect(loadHistory(st)).toHaveLength(1);
    expect(s).toMatchObject({ workoutId: r.workout.id, startedAt: 10_000, durationSec: 20 * 60, completed: false });
    expect(st.getItem(ACTIVE_RUN_KEY)).toBeNull();
  });

  it('is not logged if it barely started', () => {
    const st = memStorage();
    saveActiveRun(startRun(seedWorkouts()[0], 0), st, 10_000);
    expect(loadActiveRun(st, 10_000 + 7 * HOUR)).toBeNull();
    expect(loadHistory(st)).toEqual([]);
  });

  it('an open-ended workout with a round done counts as done, not ended early', () => {
    const st = memStorage();
    const base = startRun(seedWorkouts()[2], 0);
    // pretend the first work block is over and the rest is running
    const restIndex = base.segments.findIndex((x) => x.role === 'rest');
    saveActiveRun({ ...base, index: restIndex, round: base.segments[restIndex].round }, st, 25 * 60_000);
    expect(loadActiveRun(st, 25 * 60_000 + 8 * HOUR)).toBeNull();
    expect(loadHistory(st)[0]).toMatchObject({ completed: true, durationSec: 25 * 60 });
    expect(loadHistory(st)[0].roundsDone).toBeGreaterThan(0);
  });

  it('settleActiveRun logs a saved run that you are moving on from, then clears it', () => {
    const st = memStorage();
    saveActiveRun(startRun(seedWorkouts()[0], 0), st, 5 * 60_000);
    settleActiveRun(st);
    expect(loadHistory(st)).toHaveLength(1);
    expect(loadHistory(st)[0].durationSec).toBe(300);
    expect(st.getItem(ACTIVE_RUN_KEY)).toBeNull();
    settleActiveRun(st); // nothing left to settle
    expect(loadHistory(st)).toHaveLength(1);
  });
});
