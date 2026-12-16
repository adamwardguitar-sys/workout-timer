import { niceScale } from './niceScale';

describe('niceScale', () => {
  it('gives round ticks that cover the data', () => {
    expect(niceScale(12, 16)).toEqual({ min: 12, max: 16, ticks: [12, 14, 16] });
  });
  it('handles a flat line without dividing by zero', () => {
    const s = niceScale(16, 16);
    expect(s.min).toBeLessThan(16);
    expect(s.max).toBeGreaterThan(16);
    expect(s.ticks.length).toBeGreaterThanOrEqual(2);
    expect(s.ticks.length).toBeLessThanOrEqual(5);
    expect(s.ticks.every(Number.isFinite)).toBe(true);
  });
  it('covers decimals', () => {
    const s = niceScale(20, 22.5);
    expect(s.min).toBeLessThanOrEqual(20);
    expect(s.max).toBeGreaterThanOrEqual(22.5);
  });
});
