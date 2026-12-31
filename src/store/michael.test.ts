import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { memStorage } from '../test/memStorage';
import { makeManualRun, saveHistory, type Session } from './history';
import { connectMichael, loadMichael, sendToMichael } from './michael';

const KEY = 'k'.repeat(43);
const workout = (i: number): Session => ({
  id: `s${i}`,
  workoutId: 'w',
  workoutName: 'Blast',
  mode: 'custom',
  startedAt: Date.UTC(2026, 0, 1 + i, 9),
  durationSec: 600,
  roundsDone: 3,
  laps: 0,
  completed: true,
});

describe('sending to Michael', () => {
  const fetch = vi.fn(async () => new Response('{"ok":true}'));
  const bodies = () => fetch.mock.calls.map((c) => JSON.parse((c as unknown as [string, { body: string }])[1].body).sessions);
  beforeEach(() => {
    vi.stubGlobal('localStorage', memStorage());
    vi.stubGlobal('fetch', fetch);
    fetch.mockClear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('does nothing until connected', async () => {
    saveHistory([workout(1)]);
    await sendToMichael();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('sends the history in batches, once, without activities', async () => {
    const walk: Session = { ...workout(99), manual: true, workoutId: 'activity:walk', workoutName: 'Walk' };
    saveHistory([...Array.from({ length: 22 }, (_, i) => workout(i)), makeManualRun(Date.UTC(2026, 1, 1)), walk]);
    expect(connectMichael('michael.example/', KEY)).toBeNull();
    expect(await sendToMichael()).toEqual({ ok: true, sent: 23 });
    expect(bodies().map((b) => b.length)).toEqual([20, 3]);
    expect(bodies()[1][2]).toEqual({ at: '2026-02-01T00:00:00.000Z', kind: 'run' });
    expect(bodies()[0][0]).toEqual({ at: '2026-01-01T09:00:00.000Z', kind: 'kettlebell', seconds: 600, rounds: 3 });
    expect((fetch.mock.calls[0] as unknown as [string])[0]).toBe('https://michael.example/workout');
    expect(await sendToMichael()).toEqual({ ok: true, sent: 0 });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('sends a session again after its distance is added', async () => {
    const run = makeManualRun(Date.UTC(2026, 1, 1));
    saveHistory([run]);
    connectMichael('michael.example', KEY);
    await sendToMichael();
    saveHistory([{ ...run, distanceKm: 5 }]);
    expect(await sendToMichael()).toEqual({ ok: true, sent: 1 });
    expect(bodies()[1][0].km).toBe(5);
    expect(loadMichael()?.sent).toHaveLength(1);
  });

  it('counts surfing, but not a false start', async () => {
    const surf: Session = { ...workout(1), manual: true, workoutId: 'activity:surfing', workoutName: 'Surfing' };
    saveHistory([surf, { ...workout(2), completed: false, durationSec: 38 }]);
    connectMichael('michael.example', KEY);
    expect(await sendToMichael()).toEqual({ ok: true, sent: 1 });
  });

  it('keeps what was not saved for next time', async () => {
    saveHistory([workout(1)]);
    connectMichael('https://michael.example', KEY);
    fetch.mockResolvedValueOnce(new Response('', { status: 401 }));
    expect((await sendToMichael()).ok).toBe(false);
    expect(loadMichael()?.sent).toEqual([]);
    expect(await sendToMichael()).toEqual({ ok: true, sent: 1 });
  });

  it('refuses a plain http address and a cut-off key', () => {
    expect(connectMichael('http://michael.example', KEY)).toBeTruthy();
    expect(connectMichael('michael.example', 'short')).toBeTruthy();
    expect(loadMichael()).toBeNull();
  });
});
