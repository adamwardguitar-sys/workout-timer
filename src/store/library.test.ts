import {
  LIBRARY_KEY,
  addNewStarters,
  MIGRATIONS_KEY,
  clearCorrupt,
  exportLibrary,
  listCorrupt,
  loadLibrary,
  mergeImport,
  parseImport,
  saveLibrary,
} from './library';
import { FULL_BODY_A, FULL_BODY_B, fullBodyBlast, seedWorkouts } from './seed';
import type { Workout } from '../model/types';
import type { Session } from './history';
import { validateWorkout } from '../model/segments';
import { memStorage, throwingStorage } from '../test/memStorage';

describe('seedWorkouts', () => {
  it('has the three starting workouts in order', () => {
    expect(seedWorkouts().map((w) => w.name)).toEqual([
      'Full Body A',
      'Full Body B',
      'Kettlebell Rounds (Athenian Complex)',
    ]);
  });

  it('Full Body A and B run 40s on / 20s off through the list, once, after a 30s get ready', () => {
    const [a, b] = seedWorkouts();
    for (const w of [a, b]) {
      expect(w).toMatchObject({ mode: 'interval', prepSeconds: 30, rounds: 1, restBetweenSteps: 20 });
      expect(w.steps).toHaveLength(10);
      expect(w.steps.every((x) => x.kind === 'timed' && x.role === 'work' && x.seconds === 40)).toBe(true);
      expect(validateWorkout(w)).toEqual([]);
    }
  });

  it('the Athenian Complex is a flow: tap once per round, 2:00 rest, until I stop', () => {
    const c = seedWorkouts()[2];
    expect(c).toMatchObject({ mode: 'flow', prepSeconds: 30, rounds: null, restBetweenRounds: 120 });
    expect(c.steps.every((x) => x.kind === 'tap' && x.role === 'work')).toBe(true);
    expect(validateWorkout(c)).toEqual([]);
  });

  it('Full Body A and B have the exercises from the screenshots', () => {
    const [a, b] = seedWorkouts();
    expect(a.steps.map((s) => s.label)).toEqual([
      'Flat Bench',
      'Reverse Lunge',
      'Deep Press-Ups',
      'Chin Ups',
      'Oblique Dips',
      'B Stance RDL',
      'KB Shoulder Press',
      'Goblet Squat',
      'Bicep Curls',
      'Calf Raises',
    ]);
    expect(b.steps.map((s) => s.label)).toEqual([
      'Offset Squats',
      'Deep Handle Push',
      '1 Arm Rows',
      'Reverse Lunges',
      'Thrusters',
      'Single RDL',
      'KB Shoulder Press',
      'High Pulls',
      'Horn Curls',
      'Weighted Crunches',
    ]);
  });

  it('the Athenian Complex has 9 steps with the right reps', () => {
    const c = seedWorkouts()[2];
    expect(c.steps.map((s) => s.label)).toEqual([
      'Rows',
      'Squats',
      'Cleans',
      'Swings',
      'High Pulls',
      'Snatches',
      'Thrusters',
      'Push Presses',
      'Press Ups',
    ]);
    expect(c.steps.map((s) => s.reps)).toEqual([5, 5, 5, 5, 5, 5, 5, 5, 10]);
  });
});

const oldFlowSeed = (name: string, labels: string[], id: string): Workout => ({
  id,
  name,
  mode: 'flow',
  prepSeconds: 10,
  rounds: null,
  advance: 'round',
  restBetweenRounds: 120,
  steps: labels.map((label, i) => ({ id: `${id}-${i}`, label, kind: 'tap', role: 'work' })),
});

describe('moving untouched old Full Body seeds to 40s/20s', () => {
  it('converts them in place, keeping id and position, and leaves other workouts alone', () => {
    const athenian = seedWorkouts()[2];
    const st = memStorage();
    saveLibrary([oldFlowSeed('Full Body A', FULL_BODY_A, 'idA'), athenian, oldFlowSeed('Full Body B', FULL_BODY_B, 'idB')], st);
    const ws = loadLibrary(st);
    expect(ws.map((w) => [w.id, w.name, w.mode])).toEqual([
      ['idA', 'Full Body A', 'interval'],
      [athenian.id, 'Kettlebell Rounds (Athenian Complex)', 'flow'],
      ['idB', 'Full Body B', 'interval'],
    ]);
    expect(ws[0]).toMatchObject({ rounds: 1, restBetweenSteps: 20 });
    expect(ws[0].steps.map((x) => x.label)).toEqual(FULL_BODY_A);
    expect(ws[1]).toEqual(athenian);
    expect(loadLibrary(st)).toEqual(ws); // stored, and stable on the next load
    expect(listCorrupt(st)).toEqual([]);
  });

  it('does not touch a copy you have edited', () => {
    const edited = { ...oldFlowSeed('Full Body A', FULL_BODY_A, 'idA'), restBetweenRounds: 90 };
    const renamedStep = oldFlowSeed('Full Body B', FULL_BODY_B, 'idB');
    renamedStep.steps[0].label = 'My own first move';
    const st = memStorage({ [MIGRATIONS_KEY]: '["prep-30","weights-1"]' });
    saveLibrary([edited, renamedStep], st);
    const ws = loadLibrary(st);
    expect(ws[0]).toEqual(edited);
    expect(ws[1]).toEqual(renamedStep);
  });

  it('does not touch a workout of the same name that is not a flow', () => {
    const mine = { ...oldFlowSeed('Full Body A', FULL_BODY_A, 'idA'), mode: 'custom' as const };
    const st = memStorage({ [MIGRATIONS_KEY]: '["prep-30","weights-1"]' });
    saveLibrary([mine], st);
    expect(loadLibrary(st)[0]).toEqual(mine);
  });
});

describe('30 second get-ready default', () => {
  const withPrep = (w: Workout, prepSeconds: number): Workout => ({ ...w, prepSeconds });

  it('moves workouts still on the old 10s default to 30s, once, and leaves other values alone', () => {
    const [a, b, c] = seedWorkouts();
    const st = memStorage();
    saveLibrary([withPrep(a, 10), withPrep(b, 15), withPrep(c, 0)], st);
    expect(loadLibrary(st).map((w) => w.prepSeconds)).toEqual([30, 15, 0]);
    // you choose 10 yourself afterwards: it must stay 10
    saveLibrary(loadLibrary(st).map((w) => withPrep(w, 10)), st);
    expect(loadLibrary(st).map((w) => w.prepSeconds)).toEqual([10, 10, 10]);
  });

  it('a fresh install is already on 30s and a later 10s choice is kept', () => {
    const st = memStorage();
    expect(loadLibrary(st).map((w) => w.prepSeconds)).toEqual([30, 30, 30]);
    saveLibrary(loadLibrary(st).map((w) => withPrep(w, 10)), st);
    expect(loadLibrary(st).map((w) => w.prepSeconds)).toEqual([10, 10, 10]);
  });
});

describe('no weight tracking', () => {
  it('the starter workouts carry no weight flags', () => {
    for (const w of seedWorkouts()) expect(w.steps.some((x) => 'weighted' in x)).toBe(false);
  });

  it('a workout saved when weights were tracked still loads', () => {
    const old = seedWorkouts()[0];
    (old.steps[0] as unknown as Record<string, unknown>).weighted = true;
    const st = memStorage({ [LIBRARY_KEY]: JSON.stringify([old]) });
    expect(loadLibrary(st)).toHaveLength(1);
    expect(listCorrupt(st)).toHaveLength(0);
  });
});

describe('Full Body Blast', () => {
  it('is an open-ended flow of six dumbbell exercises, all on one page, with a 90 second rest', () => {
    const w = fullBodyBlast();
    expect(w).toMatchObject({ name: 'Full Body Blast', mode: 'flow', prepSeconds: 30, rounds: null, restBetweenRounds: 90 });
    expect(w.steps.every((x) => x.kind === 'tap' && x.role === 'work')).toBe(true);
    expect(w.steps.map((x) => [x.label, x.reps])).toEqual([
      ['Bench Press', 10],
      ['One-Arm Rows, each arm', 10],
      ['Goblet Squats', 12],
      ['Romanian Deadlifts', 12],
      ['Bicep Curls', 12],
      ['Thrusters', 10],
    ]);
    expect(validateWorkout(w)).toEqual([]);
  });

  it('is added once to the library you already have, and stays gone if you delete it', () => {
    const st = memStorage();
    saveLibrary(seedWorkouts(), st);
    addNewStarters(st);
    expect(loadLibrary(st).map((w) => w.name)).toEqual([...seedWorkouts().map((w) => w.name), 'Full Body Blast']);
    saveLibrary(loadLibrary(st).slice(0, 3), st);
    addNewStarters(st);
    expect(loadLibrary(st)).toHaveLength(3);
  });

  it('is not added twice, and an empty library stays empty', () => {
    const st = memStorage();
    saveLibrary([...seedWorkouts(), { ...fullBodyBlast(), id: 'mine' }], st);
    addNewStarters(st);
    expect(loadLibrary(st).filter((w) => w.name === 'Full Body Blast')).toHaveLength(1);
    const empty = memStorage();
    saveLibrary([], empty);
    addNewStarters(empty);
    expect(loadLibrary(empty)).toEqual([]);
  });

  it('a fresh install gets it too', () => {
    const st = memStorage();
    addNewStarters(st);
    expect(loadLibrary(st).map((w) => w.name)).toContain('Full Body Blast');
  });

  it('does not throw when storage is unavailable', () => {
    expect(() => addNewStarters(throwingStorage())).not.toThrow();
  });

  describe('remaking an old copy', () => {
    const OLD: [string, number][] = [
      ['KB Clean & Press 14kg, each arm', 5],
      ['KB Swings 20kg', 20],
      ['Goblet Squats 20kg', 12],
      ['Bench Press', 10],
      ['One-Arm Rows, each arm', 10],
      ['Dumbbell RDL', 12],
      ['Bicep Curls', 12],
      ['Thrusters', 10],
    ];
    const oldBlast = (id: string, over: Partial<Workout> = {}): Workout => ({
      ...fullBodyBlast(),
      id,
      restBetweenRounds: 150,
      steps: OLD.map(([label, reps], i) => ({ id: `o${i}`, label, kind: 'tap', role: 'work', reps })),
      ...over,
    });
    const flagged = () => memStorage({ [MIGRATIONS_KEY]: '["prep-30","blast-1","blast-2","blast-3"]' }); // earlier checks already ran
    const current = (w: Workout) => w.steps.map((x) => x.label).join('|') === fullBodyBlast().steps.map((x) => x.label).join('|');

    it('replaces the old one in place, keeping its id and position', () => {
      const st = flagged();
      saveLibrary([...seedWorkouts(), oldBlast('mine')], st);
      addNewStarters(st);
      const ws = loadLibrary(st);
      expect(ws).toHaveLength(4);
      expect(ws[3]).toMatchObject({ id: 'mine', name: 'Full Body Blast', rounds: null, restBetweenRounds: 90 });
      expect(current(ws[3])).toBe(true);
      addNewStarters(st); // only once
      expect(loadLibrary(st)).toEqual(ws);
    });

    it('replaces it whatever you changed: rounds, rest, reps or exercises', () => {
      const st = flagged();
      const mine = oldBlast('mine', { rounds: 3, restBetweenRounds: 120 });
      mine.steps = mine.steps.map((x) => (x.label === 'Thrusters' ? { ...x, label: 'Burpees', reps: 8 } : x));
      saveLibrary([...seedWorkouts(), mine], st);
      addNewStarters(st);
      const ws = loadLibrary(st);
      expect(ws).toHaveLength(4);
      expect(ws[3]).toMatchObject({ id: 'mine', rounds: null, restBetweenRounds: 90 });
      expect(current(ws[3])).toBe(true);
    });

    it('leaves a copy that is already the new version alone, reps and all', () => {
      const st = flagged();
      const mine = { ...fullBodyBlast(), id: 'mine', rounds: 5, restBetweenRounds: 75 };
      saveLibrary([...seedWorkouts(), mine], st);
      addNewStarters(st);
      expect(loadLibrary(st)[3]).toMatchObject({ id: 'mine', rounds: 5, restBetweenRounds: 75 });
    });

    it('adds it if it has gone missing, once, and not to an empty library', () => {
      const st = flagged();
      saveLibrary(seedWorkouts(), st);
      addNewStarters(st);
      expect(loadLibrary(st).map((w) => w.name)).toContain('Full Body Blast');
      const empty = flagged();
      saveLibrary([], empty);
      addNewStarters(empty);
      expect(loadLibrary(empty)).toEqual([]);
    });

    it('does nothing more to a fresh install, which already has the new one', () => {
      const st = memStorage();
      addNewStarters(st);
      const once = loadLibrary(st);
      expect(once.filter((w) => w.name === 'Full Body Blast')).toHaveLength(1);
      addNewStarters(st);
      expect(loadLibrary(st)).toEqual(once);
    });
  });
});

describe('advanced timing options storage', () => {
  it.each([
    ['waitBetweenRounds', 'yes'],
    ['roundTimes', 'nope'],
    ['roundTimes', [{ work: 'long' }]],
    ['roundTimes', [5]],
  ])('a bad %s value makes the workout unreadable', (key, value) => {
    const bad = { ...seedWorkouts()[0], [key]: value };
    const st = memStorage({ [LIBRARY_KEY]: JSON.stringify([bad]) });
    expect(loadLibrary(st)).toHaveLength(3);
    expect(listCorrupt(st)).toHaveLength(1);
  });

  it('good values are kept', () => {
    const good = { ...seedWorkouts()[0], waitBetweenRounds: true, roundTimes: [{ work: 40, rest: 20 }, {}], advance: 'step' as const };
    const st = memStorage({ [LIBRARY_KEY]: JSON.stringify([good]), [MIGRATIONS_KEY]: '["prep-30","weights-1"]' });
    expect(loadLibrary(st)[0]).toMatchObject({ waitBetweenRounds: true, roundTimes: [{ work: 40, rest: 20 }, {}], advance: 'step' });
  });
});

describe('restBetweenSteps storage', () => {
  it('a workout with a non-numeric restBetweenSteps is treated as unreadable', () => {
    const bad = { ...seedWorkouts()[0], restBetweenSteps: 'lots' };
    const st = memStorage({ [LIBRARY_KEY]: JSON.stringify([bad]) });
    expect(loadLibrary(st)).toHaveLength(3); // seeds: nothing readable
    expect(listCorrupt(st)).toHaveLength(1);
  });
});

describe('loadLibrary / saveLibrary', () => {
  it('seeds on first launch and keeps the same seeds on the next load', () => {
    const st = memStorage();
    const first = loadLibrary(st);
    expect(first).toHaveLength(3);
    expect(loadLibrary(st).map((w) => w.id)).toEqual(first.map((w) => w.id));
  });

  it('returns what was saved', () => {
    const st = memStorage();
    const ws = seedWorkouts().slice(0, 1);
    saveLibrary(ws, st);
    expect(loadLibrary(st)).toEqual(ws);
  });

  it('an empty saved library stays empty (not re-seeded)', () => {
    const st = memStorage();
    saveLibrary([], st);
    expect(loadLibrary(st)).toEqual([]);
  });

  it('corrupt JSON returns the seeds and keeps a copy of the raw data', () => {
    const st = memStorage({ [LIBRARY_KEY]: '{not json' });
    expect(loadLibrary(st)).toHaveLength(3);
    expect(listCorrupt(st).map((e) => e.raw)).toEqual(['{not json']);
  });

  it('an array where nothing is readable returns the seeds and keeps the raw data', () => {
    const raw = JSON.stringify([{ id: 'x', name: 'No steps' }]);
    const st = memStorage({ [LIBRARY_KEY]: raw });
    expect(loadLibrary(st)).toHaveLength(3);
    expect(listCorrupt(st).map((e) => e.raw)).toEqual([raw]);
  });

  it('keeps the readable workouts when only some are damaged, and sets the damaged data aside', () => {
    const good = seedWorkouts()[0];
    const raw = JSON.stringify([good, { id: 'broken' }, seedWorkouts()[1]]);
    const st = memStorage({ [LIBRARY_KEY]: raw });
    const ws = loadLibrary(st);
    expect(ws.map((w) => w.name)).toEqual(['Full Body A', 'Full Body B']);
    expect(listCorrupt(st).map((e) => e.raw)).toEqual([raw]);
    expect(loadLibrary(st)).toEqual(ws); // and it is stable on the next load
    expect(listCorrupt(st)).toHaveLength(1);
  });

  it('a second corruption does not overwrite the first copy', () => {
    const st = memStorage({ [LIBRARY_KEY]: '{first' });
    loadLibrary(st);
    st.setItem(LIBRARY_KEY, '{second');
    loadLibrary(st);
    expect(listCorrupt(st).map((e) => e.raw)).toEqual(['{first', '{second']);
  });

  it('keeps at most the 5 most recent unreadable copies', () => {
    const st = memStorage();
    for (let i = 1; i <= 7; i++) {
      st.setItem(LIBRARY_KEY, `{bad${i}`);
      loadLibrary(st);
    }
    expect(listCorrupt(st).map((e) => e.raw)).toEqual(['{bad3', '{bad4', '{bad5', '{bad6', '{bad7']);
  });

  it('clearCorrupt removes the saved copies', () => {
    const st = memStorage({ [LIBRARY_KEY]: '{bad' });
    loadLibrary(st);
    clearCorrupt(st);
    expect(listCorrupt(st)).toEqual([]);
  });

  it('does not throw when storage itself is unavailable', () => {
    expect(loadLibrary(throwingStorage())).toHaveLength(3);
    expect(() => saveLibrary(seedWorkouts(), throwingStorage())).not.toThrow();
  });
});

describe('export / import', () => {
  const session = (id: string): Session => ({
    id,
    workoutId: 'w',
    workoutName: 'W',
    mode: 'interval',
    startedAt: 1,
    durationSec: 60,
    roundsDone: 1,
    laps: 0,
    completed: true,
  });

  it('round trips', () => {
    const ws = seedWorkouts();
    const out = parseImport(exportLibrary(ws));
    expect(out).toEqual({ ok: true, workouts: ws, history: [] });
  });

  it('round trips the session history too', () => {
    const ws = seedWorkouts();
    const hist = [session('a'), { ...session('b'), note: 'good' }];
    expect(parseImport(exportLibrary(ws, hist))).toEqual({ ok: true, workouts: ws, history: hist });
  });

  it('still accepts an older backup that has no history', () => {
    const old = JSON.stringify({ app: 'workout-timer', version: 1, workouts: seedWorkouts() });
    const out = parseImport(old);
    expect(out.ok).toBe(true);
    if (out.ok) expect(out.history).toEqual([]);
  });

  it('rejects a backup whose history is malformed', () => {
    const bad = JSON.stringify({ app: 'workout-timer', version: 2, workouts: [], history: [{ id: 'x' }] });
    const out = parseImport(bad);
    expect(out.ok).toBe(false);
    if (!out.ok) expect(out.error).toMatch(/history/i);
  });

  it.each([
    ['non-JSON', 'hello'],
    ['a wrong app field', JSON.stringify({ app: 'other', version: 1, workouts: [] })],
    ['workouts that are not an array', JSON.stringify({ app: 'workout-timer', version: 1, workouts: 5 })],
    ['a wrong-shape workout', JSON.stringify({ app: 'workout-timer', version: 1, workouts: [{ id: 'a' }] })],
  ])('rejects %s', (_label, text) => {
    const out = parseImport(text);
    expect(out.ok).toBe(false);
    if (!out.ok) expect(out.error.length).toBeGreaterThan(0);
  });

  it('rejects workouts that fail validation, naming the workout', () => {
    const bad = seedWorkouts()[0];
    bad.steps = [];
    const out = parseImport(exportLibrary([bad]));
    expect(out.ok).toBe(false);
    if (!out.ok) expect(out.error).toContain('Full Body A');
  });

  it('a failed import does not touch stored data', () => {
    const st = memStorage();
    saveLibrary(seedWorkouts(), st);
    const before = st.getItem(LIBRARY_KEY);
    parseImport('hello');
    expect(st.getItem(LIBRARY_KEY)).toBe(before);
  });

  it('mergeImport skips a workout you already have, even under a different id', () => {
    const existing = seedWorkouts();
    const same = { ...existing[0], id: 'other-id', steps: existing[0].steps.map((x) => ({ ...x, id: x.id + '-x' })) };
    expect(mergeImport(existing, [same])).toEqual(existing);
    const renamed = { ...same, name: 'Full Body A (new)' };
    expect(mergeImport(existing, [renamed, { ...renamed, id: 'again' }])).toHaveLength(4); // and not twice within one import
  });

  it('mergeImport keeps everything and re-ids colliding workouts', () => {
    const existing = seedWorkouts();
    const incoming = [{ ...existing[0], name: 'Same id, different content' }, { ...seedWorkouts()[1], id: 'brand-new', name: 'Brand new' }];
    const merged = mergeImport(existing, incoming);
    expect(merged).toHaveLength(5);
    expect(merged.slice(0, 3)).toEqual(existing);
    expect(new Set(merged.map((w) => w.id)).size).toBe(5);
    expect(merged[4].id).toBe('brand-new');
  });
});
