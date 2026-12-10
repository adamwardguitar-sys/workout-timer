import { activityGrid, activityMix, exerciseProgress, groupByDay, lastWeights, records, shiftWeek, thisWeek, weekStartKey, weekSummary, weeklyTotals, workoutStats } from './stats';
import type { Session } from './history';

// Local-time dates so the tests do not depend on the machine's timezone.
const at = (m: number, d: number, h = 9) => new Date(2026, m - 1, d, h, 0).getTime();
const NOW = at(11, 20, 12); // Friday 20 Nov 2026; that week started Monday 16 Nov

const sess = (id: string, startedAt: number, durationSec = 600, workoutId = 'w1'): Session => ({
  id,
  workoutId,
  workoutName: workoutId === 'w1' ? 'Full Body A' : 'Kettle',
  mode: 'interval',
  startedAt,
  durationSec,
  roundsDone: 1,
  laps: 0,
  completed: true,
});

describe('thisWeek', () => {
  it('counts sessions and minutes since Monday only', () => {
    const list = [sess('a', at(11, 16), 600), sess('b', at(11, 18), 1200), sess('c', at(11, 15), 999)];
    expect(thisWeek(list, NOW)).toEqual({ sessions: 2, seconds: 1800 });
  });
  it('is zero with no sessions', () => {
    expect(thisWeek([], NOW)).toEqual({ sessions: 0, seconds: 0 });
  });
});

describe('activityGrid', () => {
  it('is 4 Monday-to-Sunday weeks ending with the current week, with future days flagged', () => {
    const grid = activityGrid([sess('a', at(11, 20), 600), sess('b', at(11, 20, 18), 300)], NOW, 4);
    expect(grid).toHaveLength(28);
    expect(grid[0].date).toBe('2026-10-26');
    expect(grid[27].date).toBe('2026-11-22');
    const fri = grid.find((c) => c.date === '2026-11-20')!;
    expect(fri).toMatchObject({ count: 2, seconds: 900, future: false });
    expect(grid.find((c) => c.date === '2026-11-21')!.future).toBe(true);
    expect(grid.find((c) => c.date === '2026-11-19')).toMatchObject({ count: 0, future: false });
  });
});

describe('activityGrid runs', () => {
  it('counts how many of a day\'s sessions were runs logged by hand', () => {
    const run = (id: string, t: number): Session => ({ ...sess(id, t, 0), manual: true, workoutId: 'run', workoutName: 'Run' });
    const grid = activityGrid([sess('w', at(11, 20), 600), run('r1', at(11, 20, 18)), run('r2', at(11, 19)), sess('w2', at(11, 18))], NOW, 4);
    const cell = (d: string) => grid.find((c) => c.date === d)!;
    expect(cell('2026-11-20')).toMatchObject({ count: 2, runs: 1 });
    expect(cell('2026-11-19')).toMatchObject({ count: 1, runs: 1 });
    expect(cell('2026-11-18')).toMatchObject({ count: 1, runs: 0 });
    expect(cell('2026-11-17')).toMatchObject({ count: 0, runs: 0 });
  });
});

describe('activityGrid activities', () => {
  it('counts hand-logged activities apart from runs', () => {
    const act = (id: string, t: number): Session => ({ ...sess(id, t, 0), manual: true, workoutId: 'activity:surfing', workoutName: 'Surfing' });
    const run = (id: string, t: number): Session => ({ ...sess(id, t, 0), manual: true, workoutId: 'run', workoutName: 'Run' });
    const grid = activityGrid([act('a', at(11, 20)), run('r', at(11, 20, 18)), act('a2', at(11, 19))], NOW, 4);
    const cell = (d: string) => grid.find((c) => c.date === d)!;
    expect(cell('2026-11-20')).toMatchObject({ count: 2, runs: 1, activities: 1 });
    expect(cell('2026-11-19')).toMatchObject({ count: 1, runs: 0, activities: 1 });
    expect(cell('2026-11-18')).toMatchObject({ runs: 0, activities: 0 });
  });
});

describe('workoutStats', () => {
  it('gives count and last time per workout', () => {
    const list = [sess('a', at(11, 10), 600, 'w1'), sess('b', at(11, 18), 600, 'w1'), sess('c', at(11, 12), 600, 'w2')];
    const m = workoutStats(list);
    expect(m.get('w1')).toEqual({ count: 2, lastAt: at(11, 18) });
    expect(m.get('w2')).toEqual({ count: 1, lastAt: at(11, 12) });
    expect(m.get('nope')).toBeUndefined();
  });
});

describe('groupByDay', () => {
  it('groups newest day first, newest session first within a day', () => {
    const list = [sess('a', at(11, 18, 8)), sess('b', at(11, 20, 7)), sess('c', at(11, 20, 19))];
    const groups = groupByDay(list);
    expect(groups.map((g) => g.date)).toEqual(['2026-11-20', '2026-11-18']);
    expect(groups[0].sessions.map((s) => s.id)).toEqual(['c', 'b']);
  });
});

describe('weights', () => {
  const w = (id: string, startedAt: number, weights: { exercise: string; value: number }[], unit: 'kg' | 'lb' = 'kg'): Session => ({
    ...sess(id, startedAt),
    weights,
    unit,
  });
  const list = [
    w('a', at(11, 2), [{ exercise: 'Goblet Squat', value: 12 }, { exercise: 'Flat Bench', value: 20 }]),
    w('b', at(11, 9), [{ exercise: 'goblet squat', value: 16 }]),
    w('c', at(11, 16), [{ exercise: 'Goblet Squat', value: 16 }, { exercise: 'Flat Bench', value: 20 }]),
    sess('no-weights', at(11, 18)),
  ];

  it('lastWeights gives the most recent weight per exercise, ignoring case', () => {
    const m = lastWeights(list);
    expect(m.get('goblet squat')).toMatchObject({ value: 16, unit: 'kg', at: at(11, 16) });
    expect(m.get('flat bench')).toMatchObject({ value: 20 });
    expect(m.get('chin ups')).toBeUndefined();
  });

  it('exerciseProgress shows the latest weight and the last different one, most recent exercise first', () => {
    const p = exerciseProgress(list);
    expect(p.map((x) => x.exercise)).toEqual(['Goblet Squat', 'Flat Bench']);
    expect(p[0].latest).toMatchObject({ value: 16, at: at(11, 16) });
    expect(p[0].previous).toMatchObject({ value: 12, at: at(11, 2) });
    expect(p[1].previous).toBeUndefined(); // 20 both times
  });

  it('exerciseProgress includes every logged point, oldest first, in the latest unit', () => {
    const p = exerciseProgress(list);
    expect(p[0].points.map((x) => x.value)).toEqual([12, 16, 16]);
    expect(p[0].points.map((x) => x.at)).toEqual([at(11, 2), at(11, 9), at(11, 16)]);
    const mixed = [w('a', at(11, 2), [{ exercise: 'Row', value: 40 }], 'lb'), w('b', at(11, 9), [{ exercise: 'Row', value: 20 }], 'kg'), w('c', at(11, 16), [{ exercise: 'Row', value: 22 }], 'kg')];
    expect(exerciseProgress(mixed)[0].points.map((x) => x.value)).toEqual([20, 22]);
  });

  it('does not compare weights across different units', () => {
    const mixed = [w('a', at(11, 2), [{ exercise: 'Row', value: 40 }], 'lb'), w('b', at(11, 9), [{ exercise: 'Row', value: 20 }], 'kg')];
    expect(exerciseProgress(mixed)[0].previous).toBeUndefined();
  });
});

const run = (id: string, t: number, durationSec: number, distanceKm?: number): Session => ({
  ...sess(id, t, durationSec),
  manual: true,
  workoutId: 'run',
  workoutName: 'Run',
  ...(distanceKm ? { distanceKm } : {}),
});
const surf = (id: string, t: number, durationSec = 3600): Session => ({
  ...sess(id, t, durationSec),
  manual: true,
  workoutId: 'activity:surfing',
  workoutName: 'Surfing',
});

describe('weeklyTotals', () => {
  it('gives one entry per week, oldest first, ending with the current week', () => {
    const w = weeklyTotals([], NOW, 12);
    expect(w).toHaveLength(12);
    expect(w[11].start).toBe('2026-11-16');
    expect(w[10].start).toBe('2026-11-09');
    expect(w[0].start).toBe('2026-08-31');
    expect(w.every((x) => x.sessions === 0 && x.seconds === 0 && x.runKm === 0)).toBe(true);
  });

  it('adds up sessions, active seconds and kilometres per week (Monday to Sunday)', () => {
    const w = weeklyTotals(
      [
        sess('a', at(11, 16), 600),
        run('r', at(11, 20, 8), 1500, 5),
        surf('s', at(11, 15), 3600), // previous Sunday
        run('old', at(1, 5), 600, 2), // outside the window
      ],
      NOW,
      12,
    );
    expect(w[11]).toMatchObject({ sessions: 2, seconds: 2100, runKm: 5 });
    expect(w[10]).toMatchObject({ sessions: 1, seconds: 3600, runKm: 0 });
  });

  it('ignores sessions that are still to come', () => {
    expect(weeklyTotals([sess('f', at(11, 25))], NOW, 4)[3].sessions).toBe(0);
  });
});

describe('activityMix', () => {
  it('groups by what was done and ranks by how often', () => {
    const mix = activityMix([
      sess('a', at(11, 1)),
      sess('b', at(11, 2)),
      sess('c', at(11, 3)),
      run('r1', at(11, 4), 1500, 5),
      run('r2', at(11, 5), 1800, 6),
      surf('s', at(11, 6), 5400),
    ]);
    expect(mix.map((m) => [m.name, m.count])).toEqual([
      ['Weights', 3],
      ['Run', 2],
      ['Surfing', 1],
    ]);
    expect(mix[1]).toMatchObject({ kind: 'run', seconds: 3300, km: 11 });
    expect(mix[2].kind).toBe('activity');
    expect(mix[0].kind).toBe('workout');
  });

  it('breaks ties by time, and is empty with no sessions', () => {
    const mix = activityMix([surf('s', at(11, 6), 5400), run('r', at(11, 4), 600)]);
    expect(mix.map((m) => m.name)).toEqual(['Surfing', 'Run']);
    expect(activityMix([])).toEqual([]);
  });
});

describe('day cells know what was done', () => {
  it('lists each distinct kind of thing once, in the order done', () => {
    const grid = activityGrid(
      [
        sess('a', at(11, 17, 8)),
        sess('b', at(11, 17, 9), 600, 'w2'), // two timer workouts: still one Weights
        { ...surf('h', at(11, 18, 8), 600), workoutId: 'activity:hiking', workoutName: 'Hiking' },
        surf('s', at(11, 18, 12), 600),
        run('r', at(11, 19, 8), 600),
      ],
      NOW,
      1,
    );
    const icons = (d: string) => grid.find((c) => c.date === d)!.icons;
    expect(icons('2026-11-16')).toEqual([]);
    expect(icons('2026-11-17')).toEqual(['kettlebell']);
    expect(icons('2026-11-18')).toEqual(['hike', 'surf']);
    expect(icons('2026-11-19')).toEqual(['run']);
  });
});

describe('activityMix weights', () => {
  it('folds timer workouts and hand-logged weights into one Weights row', () => {
    const mix = activityMix([
      sess('a', at(11, 1)),
      sess('b', at(11, 2), 600, 'w2'),
      { ...surf('k', at(11, 3), 1800), workoutId: 'activity:kettlebells', workoutName: 'Kettlebells' },
      { ...surf('w', at(11, 4), 1200), workoutId: 'activity:weights', workoutName: 'Weights' },
      surf('s', at(11, 5), 5400),
    ]);
    expect(mix.map((m) => [m.name, m.count, m.seconds, m.kind, m.icon])).toEqual([
      ['Weights', 4, 4200, 'workout', 'kettlebell'],
      ['Surfing', 1, 5400, 'activity', 'surf'],
    ]);
  });
});

describe('records', () => {
  it('is empty when there is nothing to show', () => {
    expect(records([])).toEqual({ totalRunKm: 0, totalSeconds: 0, totalSessions: 0 });
  });

  it('finds the longest run, best pace, longest session and busiest week', () => {
    const r = records([
      run('r1', at(11, 2), 1500, 5), // 5:00 /km
      run('r2', at(11, 9), 3000, 8), // 6:15 /km
      run('r3', at(11, 10), 300, 0.5), // too short to count for pace
      surf('s', at(11, 3), 7200),
      sess('a', at(11, 16)),
      sess('b', at(11, 17)),
      sess('c', at(11, 18)),
    ]);
    expect(r.longestRun).toMatchObject({ km: 8, at: at(11, 9) });
    expect(r.bestPace).toMatchObject({ secPerKm: 300, km: 5, at: at(11, 2) });
    expect(r.longestSession).toMatchObject({ seconds: 7200, name: 'Surfing', at: at(11, 3) });
    expect(r.busiestWeek).toEqual({ start: '2026-11-16', sessions: 3 });
    expect(r.totalRunKm).toBe(13.5);
    expect(r.totalSessions).toBe(7);
    expect(r.totalSeconds).toBe(1500 + 3000 + 300 + 7200 + 1800);
  });

  it('leaves out records that have no data', () => {
    const r = records([sess('a', at(11, 16))]);
    expect(r.longestRun).toBeUndefined();
    expect(r.bestPace).toBeUndefined();
    expect(r.longestSession).toMatchObject({ seconds: 600 });
  });
});

describe('week helpers', () => {
  it('weekStartKey gives the Monday of any day, and shiftWeek moves by whole weeks', () => {
    expect(weekStartKey(at(11, 20))).toBe('2026-11-16');
    expect(weekStartKey(at(11, 22, 23))).toBe('2026-11-16'); // Sunday night is still that week
    expect(weekStartKey(at(11, 23, 0))).toBe('2026-11-23');
    expect(shiftWeek('2026-11-16', -1)).toBe('2026-11-09');
    expect(shiftWeek('2026-11-16', 2)).toBe('2026-11-30');
    expect(shiftWeek('2026-03-02', -1)).toBe('2026-02-23');
  });
});

describe('weekSummary', () => {
  const list = [
    sess('a', at(11, 16), 600),
    run('r1', at(11, 18, 7), 1500, 5),
    run('r2', at(11, 20, 7), 1800, 6.5),
    surf('s', at(11, 20, 15), 3600),
    surf('old', at(11, 10), 3600),
  ];

  it('totals one week: sessions, active days, time and km run', () => {
    const w = weekSummary(list, '2026-11-16', NOW);
    expect(w).toMatchObject({ start: '2026-11-16', end: '2026-11-22', sessions: 4, activeDays: 3, seconds: 600 + 1500 + 1800 + 3600, runKm: 11.5, runs: 2 });
    expect(w.days).toHaveLength(7);
    expect(w.days[0]).toMatchObject({ date: '2026-11-16', count: 1 });
    expect(w.days[6]).toMatchObject({ date: '2026-11-22', count: 0, future: true });
  });

  it('only counts distance covered on runs as km run', () => {
    const cycle: Session = { ...surf('c', at(11, 17), 3600), distanceKm: 30 };
    expect(weekSummary([cycle], '2026-11-16', NOW).runKm).toBe(0);
  });

  it('a past week has no days still to come, and an empty week is all zeros', () => {
    const w = weekSummary(list, '2026-11-09', NOW);
    expect(w).toMatchObject({ sessions: 1, activeDays: 1, runKm: 0 });
    expect(w.days.some((d) => d.future)).toBe(false);
    expect(weekSummary([], '2026-11-02', NOW)).toMatchObject({ sessions: 0, activeDays: 0, seconds: 0, runKm: 0, runs: 0 });
  });
});
