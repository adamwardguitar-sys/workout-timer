import { ACTIVITY_TYPES, activityIcon, categoryOf, dayIcon, hasDistance, recentActivityNames } from './activities';
import { makeActivity, makeManualRun, type Session } from '../store/history';

describe('activity types', () => {
  it('starts with Run and knows which ones have a distance', () => {
    expect(ACTIVITY_TYPES[0].name).toBe('Run');
    expect(hasDistance('Run')).toBe(true);
    expect(hasDistance('running')).toBe(true);
    expect(hasDistance('Cycling')).toBe(true);
    expect(hasDistance('surfing')).toBe(false);
    expect(hasDistance('Underwater basket weaving')).toBe(false);
  });

  it('lists the names you made up, most recently used first, without the built-in ones', () => {
    const list = [
      makeActivity('Rowing', 1000),
      makeActivity('Surfing', 3000),
      makeActivity('Padel', 2000),
      makeActivity('padel', 4000),
      makeManualRun(5000),
    ];
    expect(recentActivityNames(list)).toEqual(['padel', 'Rowing']);
  });
});

describe('weights', () => {
  it('is one of the one-tap activities, without a distance', () => {
    expect(ACTIVITY_TYPES.map((t) => t.name)).toContain('Weights');
    expect(hasDistance('Weights')).toBe(false);
  });

  it('logging kettlebells or weights by hand makes the same Weights activity', () => {
    for (const name of ['Weights', 'weight', 'Kettlebells', 'kettlebell']) {
      const s = makeActivity(name, 1000);
      expect(s).toMatchObject({ workoutId: 'activity:weights', workoutName: 'Weights' });
    }
  });

  it('is not offered again as a name you typed yourself', () => {
    const old: Session = { ...makeActivity('Rowing', 1), workoutId: 'activity:kettlebells', workoutName: 'Kettlebells' };
    expect(recentActivityNames([old, makeActivity('Weights', 2)])).toEqual([]);
  });

  it('puts every timer workout, and hand-logged weights, in one Weights category', () => {
    const timer: Session = {
      id: 't', workoutId: 'w1', workoutName: 'Full Body A', mode: 'interval', startedAt: 1,
      durationSec: 600, roundsDone: 1, laps: 0, completed: true,
    };
    const legacy: Session = { ...makeActivity('Kettlebells', 1), workoutId: 'activity:kettlebells', workoutName: 'Kettlebells' };
    for (const s of [timer, legacy, makeActivity('Weights', 1)]) {
      expect(categoryOf(s)).toEqual({ key: 'weights', name: 'Weights', icon: 'kettlebell' });
    }
    expect(categoryOf(makeManualRun(1))).toEqual({ key: 'run', name: 'Run', icon: 'run' });
    expect(categoryOf(makeActivity('Surfing', 1))).toEqual({ key: 'activity:surfing', name: 'Surfing', icon: 'surf' });
  });
});

describe('activityIcon', () => {
  it('has an icon for each type, whatever the capitalisation', () => {
    expect(ACTIVITY_TYPES.map((t) => activityIcon(t.name))).toEqual([
      'run', 'kettlebell', 'walk', 'bike', 'swim', 'hike', 'surf', 'yoga', 'sport',
    ]);
    expect(activityIcon('running')).toBe('run');
    expect(activityIcon('SURFING')).toBe('surf');
    expect(activityIcon('Padel')).toBe('bolt');
  });
});

describe('dayIcon', () => {
  it('is nothing for an empty day, the icon for one kind of thing, and a multiple icon for several', () => {
    expect(dayIcon([])).toBeUndefined();
    expect(dayIcon(['surf'])).toBe('surf');
    expect(dayIcon(['hike', 'surf'])).toBe('multi');
  });
});
