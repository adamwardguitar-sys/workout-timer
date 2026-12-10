import { ACTIVITY_TYPES, hasDistance, recentActivityNames } from './activities';
import { makeActivity, makeManualRun } from '../store/history';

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
