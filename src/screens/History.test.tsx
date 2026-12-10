import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { History } from './History';
import { loadHistory, makeActivity, makeManualRun, saveHistory, type Session } from '../store/history';
import { saveSettings, DEFAULT_SETTINGS } from '../store/settings';

const at = (m: number, d: number, h = 9) => new Date(2026, m - 1, d, h, 0).getTime();
const NOW = at(11, 20, 12); // Friday 20 Nov 2026

const sess = (id: string, startedAt: number, over: Partial<Session> = {}): Session => ({
  id,
  workoutId: 'w1',
  workoutName: 'Full Body A',
  mode: 'interval',
  startedAt,
  durationSec: 600,
  roundsDone: 1,
  laps: 0,
  completed: true,
  ...over,
});

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

const setup = (list: Session[] = []) => {
  saveHistory(list);
  render(<History now={NOW} />);
  return { user: userEvent.setup() };
};

describe('History empty', () => {
  it('shows an empty week card and no instruction text', () => {
    setup();
    expect(screen.getByRole('heading', { name: 'History' })).toBeInTheDocument();
    expect(screen.queryByText(/No sessions yet/)).not.toBeInTheDocument();
    expect(screen.queryByText(/show up here/)).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'This week' })).toBeInTheDocument();
    expect(screen.getByTestId('stat-sessions')).toHaveTextContent('0');
    expect(screen.getByRole('button', { name: 'Previous week' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next week' })).toBeDisabled();
    expect(screen.queryByRole('heading', { name: 'Last 12 weeks' })).not.toBeInTheDocument();
  });

  it('you can still log something on a day', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Thu 19 Nov: no sessions' }));
    await user.click(screen.getByRole('button', { name: 'Run' }));
    expect(loadHistory()).toHaveLength(1);
  });
});

describe('History with sessions', () => {
  const list = [
    sess('a', at(11, 20, 8), { durationSec: 900 }),
    sess('b', at(11, 19, 8), { durationSec: 600 }),
    sess('c', at(11, 18, 8), { durationSec: 1200, completed: false, workoutName: 'Kettle', }),
    sess('d', at(11, 10, 8)),
  ];

  it('shows the week at a glance: sessions, active time and km run (no streak to chase)', () => {
    setup(list);
    expect(screen.getByTestId('stat-sessions')).toHaveTextContent('3');
    expect(screen.getByTestId('stat-time')).toHaveTextContent('45 min');
    expect(screen.getByTestId('stat-km')).toHaveTextContent('0');
    expect(screen.queryByTestId('tile-streak')).not.toBeInTheDocument();
  });

  it('draws the week as seven tappable days with an accessible label each', () => {
    setup(list);
    const week = screen.getByLabelText('This week days');
    expect(within(week).getAllByRole('button')).toHaveLength(7);
    expect(within(week).getByRole('button', { name: 'Fri 20 Nov: 1 session, 15 min' })).toBeEnabled();
    expect(within(week).getByRole('button', { name: 'Thu 19 Nov: 1 session, 10 min' })).toBeEnabled();
    expect(within(week).getByRole('button', { name: 'Mon 16 Nov: no sessions' })).toBeEnabled();
    expect(within(week).getByRole('button', { name: 'Sat 21 Nov: upcoming' })).toBeDisabled();
  });

  it('lists sessions by day, newest first, marking early finishes', () => {
    setup(list);
    expect(screen.getByText('Today · Fri 20 Nov')).toBeInTheDocument();
    expect(screen.getByText('Yesterday · Thu 19 Nov')).toBeInTheDocument();
    const items = screen.getAllByRole('article');
    expect(items).toHaveLength(3);
    expect(within(items[2]).getByText('Kettle')).toBeInTheDocument();
    expect(within(items[2]).getByText('Ended early')).toBeInTheDocument();
    expect(within(items[0]).queryByText('Ended early')).not.toBeInTheDocument();
  });

  it('has no way to add a note, and does not show old ones', () => {
    setup([sess('n', at(11, 20, 8), { note: 'old note' })]);
    expect(screen.queryByRole('button', { name: /note/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Note')).not.toBeInTheDocument();
    expect(screen.queryByText('old note')).not.toBeInTheDocument();
  });

  it('deletes a session after confirming', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    const { user } = setup(list);
    const del = () => within(screen.getAllByRole('article')[0]).getByRole('button', { name: 'Delete session' });
    await user.click(del());
    expect(screen.getAllByRole('article')).toHaveLength(3);
    await user.click(del());
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(screen.getAllByRole('article')).toHaveLength(2);
    expect(loadHistory().map((s) => s.id)).not.toContain('a');
  });

  it('the week card compares with last week', () => {
    setup(list);
    expect(screen.getByTestId('stat-sessions')).toHaveTextContent('Last week 1');
    expect(screen.getByTestId('stat-time')).toHaveTextContent('Last week 10 min');
  });
});

describe('History week navigation', () => {
  const list = [
    sess('a', at(11, 20, 8), { durationSec: 900 }),
    sess('b', at(11, 19, 8), { durationSec: 600 }),
    sess('d', at(11, 10, 8), { workoutName: 'Kettle' }),
  ];

  it('steps back to last week and forward again, listing only that week', async () => {
    const { user } = setup(list);
    expect(screen.getAllByRole('article')).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Previous week' }));
    expect(screen.getByRole('heading', { name: 'Last week' })).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(screen.getByText('Kettle')).toBeInTheDocument();
    expect(screen.getByTestId('stat-sessions')).toHaveTextContent('1');
    expect(screen.getByRole('button', { name: 'Previous week' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Next week' }));
    expect(screen.getByRole('heading', { name: 'This week' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next week' })).toBeDisabled();
  });

  it('older weeks are named by their Monday and show the dates they cover', async () => {
    const { user } = setup([sess('old', at(10, 28, 8))]);
    for (let i = 0; i < 3; i++) await user.click(screen.getByRole('button', { name: 'Previous week' }));
    expect(screen.getByRole('heading', { name: 'Week of 26 Oct' })).toBeInTheDocument();
    expect(screen.getByText('26 Oct – 1 Nov')).toBeInTheDocument();
  });

  it('picking a bar in the 12-week chart jumps to that week', async () => {
    const { user } = setup(list);
    await user.click(screen.getByRole('button', { name: /^Week of 9 Nov/ }));
    expect(screen.getByRole('heading', { name: 'Last week' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Week of 9 Nov/ })).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('History day squares carry an icon', () => {
  it('shows what you did, or a multiple icon when it was more than one thing', () => {
    setup([
      sess('a', at(11, 16, 8)),
      { ...makeActivity('Surfing', at(11, 17, 8)), durationSec: 1800 },
      { ...makeActivity('Hiking', at(11, 18, 8)), durationSec: 1800 },
      { ...makeActivity('Surfing', at(11, 18, 12)), durationSec: 1800 },
    ]);
    const icon = (name: RegExp) => screen.getByRole('button', { name }).querySelector('svg')?.getAttribute('data-icon');
    expect(icon(/^Mon 16 Nov/)).toBe('kettlebell');
    expect(icon(/^Tue 17 Nov/)).toBe('surf');
    expect(icon(/^Wed 18 Nov: 2 sessions/)).toBe('multi');
    expect(screen.getByRole('button', { name: /^Thu 19 Nov: no sessions/ }).querySelector('svg')).toBeNull();
  });
});

describe('History log a day', () => {
  it('tapping a day opens the sheet for it, and what you pick shows up straight away', async () => {
    const { user } = setup([sess('a', at(11, 20, 8))]);
    await user.click(screen.getByRole('button', { name: 'Wed 18 Nov: no sessions' }));
    expect(screen.getByRole('dialog', { name: /Wed 18 Nov/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Surfing' }));
    expect(screen.getAllByRole('article')).toHaveLength(2);
    expect(within(screen.getAllByRole('article')[1]).getByText('Surfing')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Wed 18 Nov: 1 session/ })).toHaveAttribute('data-kind', 'activity');
    await user.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('a day that already has sessions can take another; a run counts towards km run this week', async () => {
    const { user } = setup([sess('a', at(11, 19, 8))]);
    await user.click(screen.getByRole('button', { name: /^Thu 19 Nov: 1 session/ }));
    await user.click(screen.getByRole('button', { name: 'Run' }));
    await user.type(screen.getByLabelText('Kilometres'), '6.5');
    await user.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.getByRole('button', { name: /^Thu 19 Nov: 2 sessions/ })).toHaveAttribute('data-kind', 'mixed');
    expect(screen.getByTestId('stat-km')).toHaveTextContent('6.5');
  });

  it('upcoming days cannot be logged', () => {
    setup();
    expect(screen.getByRole('button', { name: 'Sat 21 Nov: upcoming' })).toBeDisabled();
  });

  it('days to come inside a multi-day entry are skipped', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Thu 19 Nov: no sessions' }));
    await user.click(screen.getByRole('button', { name: 'Surfing' }));
    const days = screen.getByLabelText('Days');
    await user.clear(days);
    await user.type(days, '7');
    expect(loadHistory().map((x) => new Date(x.startedAt).getDate()).sort()).toEqual([19, 20]);
  });
});

describe('History session rows keep their actions behind More', () => {
  it('a row shows its details and a More button; the actions open from it', async () => {
    const { user } = setup([sess('a', at(11, 20, 8))]);
    const card = screen.getAllByRole('article')[0];
    const more = within(card).getByRole('button', { name: 'More options for Full Body A session' });
    const actions = card.querySelector('.session-actions')!;
    expect(more).toHaveAttribute('aria-expanded', 'false');
    expect(actions.classList.contains('open')).toBe(false);
    await user.click(more);
    expect(more).toHaveAttribute('aria-expanded', 'true');
    expect(actions.classList.contains('open')).toBe(true);
  });
});

describe('History sessions fold at the bottom', () => {
  const list = [sess('a', at(11, 20, 8)), sess('b', at(11, 19, 8))];

  it('the week\'s sessions sit in a folded section after the analytics and open from a button', async () => {
    const { user } = setup(list);
    const toggle = within(screen.getByLabelText('Sessions list')).getByRole('button', { name: /Sessions/ });
    const fold = toggle.closest('.fold')!;
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(fold.classList.contains('open')).toBe(false);
    expect(toggle).toHaveTextContent('2');
    const records = screen.getByRole('heading', { name: 'Records' });
    expect(records.compareDocumentPosition(toggle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(fold as HTMLElement).getAllByRole('article')).toHaveLength(2);
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(fold.classList.contains('open')).toBe(true);
    await user.click(toggle);
    expect(fold.classList.contains('open')).toBe(false);
  });

  it('has no Sessions fold when the week has no sessions', () => {
    setup();
    expect(screen.queryByLabelText('Sessions list')).not.toBeInTheDocument();
  });
});

describe('History weights', () => {
  const tracked = ['Goblet Squat', 'Bicep Curls'];
  const wlist = [
    sess('old', at(11, 2, 8), { tracked, weights: [{ exercise: 'Goblet Squat', value: 12 }], unit: 'kg' }),
    sess('mid', at(11, 16, 8), { tracked, weights: [{ exercise: 'Goblet Squat', value: 16 }, { exercise: 'Bicep Curls', value: 8 }], unit: 'kg' }),
    sess('new', at(11, 19, 8), { tracked }),
    sess('plain', at(11, 18, 8)),
  ];

  it('shows the weights on a session and offers to add or edit them only where exercises are tracked', () => {
    setup(wlist);
    const items = screen.getAllByRole('article');
    const byName = (id: string) => items[wlist.map((x) => x.id).sort((a, b) => 0).indexOf(id)];
    void byName;
    expect(screen.getByText('Goblet Squat 16 kg · Bicep Curls 8 kg')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Edit weights' })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: 'Add weights' })).toHaveLength(1);
  });

  it('adds weights to a session', async () => {
    const { user } = setup(wlist);
    await user.click(screen.getByRole('button', { name: 'Add weights' }));
    await user.type(screen.getByLabelText('Weight for Goblet Squat'), '18');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(loadHistory().find((x) => x.id === 'new')?.weights).toEqual([{ exercise: 'Goblet Squat', value: 18 }]);
    expect(loadHistory().find((x) => x.id === 'new')?.unit).toBe('kg');
  });

  it('uses the unit from settings when saving', async () => {
    saveSettings({ ...DEFAULT_SETTINGS, weightUnit: 'lb' });
    const { user } = setup(wlist);
    await user.click(screen.getByRole('button', { name: 'Add weights' }));
    await user.type(screen.getByLabelText('Weight for Goblet Squat'), '40');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(loadHistory().find((x) => x.id === 'new')?.unit).toBe('lb');
  });

  it('lists each exercise with its latest weight and how it changed', () => {
    setup(wlist);
    const section = screen.getByRole('region', { name: 'Exercise weights' });
    expect(within(section).getByText('Goblet Squat')).toBeInTheDocument();
    expect(within(section).getByText('16 kg')).toBeInTheDocument();
    expect(within(section).getByText(/up from 12 kg/)).toBeInTheDocument();
    expect(within(section).getByText('Bicep Curls')).toBeInTheDocument();
    expect(within(section).getByText(/first logged/)).toBeInTheDocument();
  });

  it('has no weights section when nothing was logged', () => {
    setup([sess('a', at(11, 19))]);
    expect(screen.queryByRole('region', { name: 'Exercise weights' })).not.toBeInTheDocument();
  });

  it('tapping an exercise with more than one logged weight shows its chart, and tapping again hides it', async () => {
    const { user } = setup(wlist);
    const row = screen.getByRole('button', { name: /Goblet Squat/ });
    expect(row).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('group', { name: /Goblet Squat weight over time/ })).not.toBeInTheDocument();
    await user.click(row);
    expect(row).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('group', { name: /Goblet Squat weight over time: 12 kg on 2 Nov to 16 kg on 16 Nov, 2 sessions/ })).toBeInTheDocument();
    await user.click(row);
    expect(screen.queryByRole('group', { name: /Goblet Squat weight over time/ })).not.toBeInTheDocument();
  });

  it('an exercise logged only once has nothing to chart yet', () => {
    setup(wlist);
    expect(screen.queryByRole('button', { name: /Bicep Curls/ })).not.toBeInTheDocument();
  });

  it('only one chart is open at a time', async () => {
    const many = [
      sess('a', at(11, 2, 8), { tracked: ['X', 'Y'], weights: [{ exercise: 'X', value: 1 }, { exercise: 'Y', value: 5 }], unit: 'kg' }),
      sess('b', at(11, 9, 8), { tracked: ['X', 'Y'], weights: [{ exercise: 'X', value: 2 }, { exercise: 'Y', value: 6 }], unit: 'kg' }),
    ];
    const { user } = setup(many);
    await user.click(screen.getByRole('button', { name: /^X/ }));
    await user.click(screen.getByRole('button', { name: /^Y/ }));
    expect(screen.queryByRole('group', { name: /^X weight/ })).not.toBeInTheDocument();
    expect(screen.getByRole('group', { name: /^Y weight/ })).toBeInTheDocument();
  });
});

describe('History expandable rows use an icon, not words', () => {
  it('an exercise row with a chart has a chevron and no "Show trend" text', async () => {
    const tracked = ['Goblet Squat'];
    saveHistory([
      sess('a', at(11, 2, 8), { tracked, weights: [{ exercise: 'Goblet Squat', value: 12 }], unit: 'kg' }),
      sess('b', at(11, 9, 8), { tracked, weights: [{ exercise: 'Goblet Squat', value: 16 }], unit: 'kg' }),
    ]);
    render(<History now={NOW} />);
    const row = screen.getByRole('button', { name: /Goblet Squat/ });
    expect(row.querySelector('svg')).not.toBeNull();
    expect(row.textContent).not.toMatch(/trend/i);
  });
});

describe('History week days show every logged day', () => {
  it('a day with only a run that has no time yet is still lit', () => {
    saveHistory([{ ...makeManualRun(at(11, 20, 7)), id: 'r1' }]);
    render(<History now={NOW} />);
    const cell = screen.getByRole('button', { name: /^Fri 20 Nov: 1 session/ });
    expect(cell).toHaveAttribute('data-level', '1');
    expect(screen.getByRole('button', { name: 'Thu 19 Nov: no sessions' })).toHaveAttribute('data-level', '0');
  });
});

describe('History marks runs in orange', () => {
  it('days are tagged run, workout, activity or mixed', () => {
    saveHistory([
      { ...makeManualRun(at(11, 20, 7)), id: 'r1' }, // today: run only
      sess('w', at(11, 19, 8)), // yesterday: workout only
      sess('w2', at(11, 18, 8)), // two days ago: workout + run
      { ...makeManualRun(at(11, 18, 18)), id: 'r2' },
    ]);
    render(<History now={NOW} />);
    const kind = (name: RegExp) => screen.getByRole('button', { name }).getAttribute('data-kind');
    expect(kind(/^Fri 20 Nov/)).toBe('run');
    expect(kind(/^Thu 19 Nov/)).toBe('workout');
    expect(kind(/^Wed 18 Nov/)).toBe('mixed');
    expect(screen.getByRole('button', { name: 'Tue 17 Nov: no sessions' }).getAttribute('data-kind')).toBeNull();
  });

  it('a logged run card shows the running icon', () => {
    saveHistory([{ ...makeManualRun(at(11, 20, 7)), id: 'r1' }, sess('w', at(11, 19, 8))]);
    render(<History now={NOW} />);
    const [runCard, workoutCard] = screen.getAllByRole('article');
    expect(runCard.querySelector('.run-mark svg')).not.toBeNull();
    expect(workoutCard.querySelector('.run-mark')).toBeNull();
  });
});

describe('History manual runs', () => {
  const runAt = (id: string, startedAt: number) => ({ ...makeManualRun(startedAt), id });

  it('shows a logged run as Run, with no rounds or time until you add one', () => {
    saveHistory([runAt('r1', at(11, 20, 7))]);
    render(<History now={NOW} />);
    const card = screen.getAllByRole('article')[0];
    expect(within(card).getByText('Run')).toBeInTheDocument();
    expect(card.textContent).not.toMatch(/round/);
    expect(card.textContent).not.toMatch(/0s/);
    expect(within(card).getByRole('button', { name: 'Add details' })).toBeInTheDocument();
    expect(within(card).queryByRole('button', { name: 'Add weights' })).not.toBeInTheDocument();
  });

  it('counts towards the week', () => {
    saveHistory([runAt('r1', at(11, 20, 7)), runAt('r2', at(11, 18, 7))]);
    render(<History now={NOW} />);
    expect(screen.getByTestId('stat-sessions')).toHaveTextContent('2');
  });

  it('adds how long it took, in minutes, and shows it', async () => {
    saveHistory([runAt('r1', at(11, 20, 7))]);
    const user = userEvent.setup();
    render(<History now={NOW} />);
    const card = () => screen.getAllByRole('article')[0];
    await user.click(within(card()).getByRole('button', { name: 'Add details' }));
    await user.type(within(card()).getByLabelText('Minutes'), '32');
    await user.click(within(card()).getByRole('button', { name: 'Save' }));
    expect(loadHistory()[0].durationSec).toBe(32 * 60);
    expect(card().textContent).toMatch(/32 min/);
    expect(within(card()).getByRole('button', { name: 'Edit details' })).toBeInTheDocument();
    expect(screen.getByTestId('stat-time')).toHaveTextContent('32 min');
  });

  it('adds the distance with the time, and shows distance and pace', async () => {
    saveHistory([runAt('r1', at(11, 20, 7))]);
    const user = userEvent.setup();
    render(<History now={NOW} />);
    const card = () => screen.getAllByRole('article')[0];
    await user.click(within(card()).getByRole('button', { name: 'Add details' }));
    await user.type(within(card()).getByLabelText('Minutes'), '25');
    await user.type(within(card()).getByLabelText('Kilometres'), '5');
    await user.click(within(card()).getByRole('button', { name: 'Save' }));
    expect(loadHistory()[0]).toMatchObject({ durationSec: 1500, distanceKm: 5 });
    expect(card().textContent).toMatch(/5 km/);
    expect(card().textContent).toMatch(/5:00 \/km/);
  });

  it('shows the distance of a run with no time and no pace', () => {
    saveHistory([{ ...runAt('r1', at(11, 20, 7)), distanceKm: 3.5 }]);
    render(<History now={NOW} />);
    const card = screen.getAllByRole('article')[0];
    expect(card.textContent).toMatch(/3\.5 km/);
    expect(card.textContent).not.toMatch(/\/km/);
  });

  it('cancelling the time edit changes nothing', async () => {
    saveHistory([runAt('r1', at(11, 20, 7))]);
    const user = userEvent.setup();
    render(<History now={NOW} />);
    const card = () => screen.getAllByRole('article')[0];
    await user.click(within(card()).getByRole('button', { name: 'Add details' }));
    await user.type(within(card()).getByLabelText('Minutes'), '5');
    await user.click(within(card()).getByRole('button', { name: 'Cancel' }));
    expect(loadHistory()[0].durationSec).toBe(0);
  });

  it('a timed workout session has no details button', () => {
    saveHistory([sess('a', at(11, 20, 8))]);
    render(<History now={NOW} />);
    expect(screen.queryByRole('button', { name: /details$/ })).not.toBeInTheDocument();
  });
});

describe('History analytics', () => {
  const runKm = (id: string, t: number, minutes: number, km: number) => ({
    ...makeManualRun(t),
    id,
    durationSec: minutes * 60,
    distanceKm: km,
  });

  it('shows nothing extra until there is a session', () => {
    setup([]);
    expect(screen.queryByRole('heading', { name: 'Last 12 weeks' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Records' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'What you do' })).not.toBeInTheDocument();
  });

  it('draws the weekly chart for the last 12 weeks', () => {
    setup([sess('a', at(11, 19, 8)), runKm('r', at(11, 12, 7), 25, 5)]);
    expect(screen.getByRole('heading', { name: 'Last 12 weeks' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Week of 16 Nov: 1 session/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Week of 9 Nov: 1 session, 25 min, 5 km run/ })).toBeInTheDocument();
  });

  it('ranks what you do and shows time and distance', () => {
    setup([
      sess('a', at(11, 19, 8)),
      sess('b', at(11, 18, 8)),
      runKm('r', at(11, 12, 7), 25, 5),
      { ...makeActivity('Surfing', at(11, 10, 12)), durationSec: 5400 },
    ]);
    const mix = within(screen.getByRole('list', { name: 'What you do' }));
    const rows = mix.getAllByRole('listitem');
    expect(rows.map((r) => r.querySelector('.mix-name')?.textContent)).toEqual(['Weights', 'Surfing', 'Run']);
    expect(rows.every((r) => r.querySelector('.mix-name svg'))).toBe(true);
    expect(rows[2].textContent).toMatch(/5 km/);
    expect(rows[1].textContent).toMatch(/1 h 30 min/);
  });

  it('shows records for runs, pace and the busiest week', () => {
    setup([
      runKm('r1', at(11, 2, 7), 25, 5),
      runKm('r2', at(11, 9, 7), 50, 8),
      sess('a', at(11, 16, 8)),
      sess('b', at(11, 17, 8)),
      sess('c', at(11, 18, 8)),
    ]);
    const rec = within(screen.getByRole('list', { name: 'Records' }));
    const text = (label: string) => rec.getByText(label).closest('li')!.textContent;
    expect(text('Longest run')).toMatch(/8 km/);
    expect(text('Best pace')).toMatch(/5:00 \/km/);
    expect(text('Busiest week')).toMatch(/3 sessions/);
    expect(text('Run distance')).toMatch(/13 km/);
  });

  it('highlights the records as tiles with an icon, and shows the totals as a compact strip', () => {
    setup([runKm('r1', at(11, 2, 7), 25, 5), sess('a', at(11, 16, 8))]);
    const rec = screen.getByRole('list', { name: 'Records' });
    const tile = (label: string) => within(rec).getByText(label).closest('li')!;
    expect(tile('Longest run').classList.contains('tile')).toBe(true);
    expect(tile('Longest run').querySelector('svg')).not.toBeNull();
    expect(tile('Longest run').getAttribute('data-kind')).toBe('run');
    expect(tile('Longest session').getAttribute('data-kind')).toBe('workout');
    for (const label of ['Run distance', 'Sessions', 'Total time']) {
      expect(tile(label).classList.contains('total')).toBe(true);
      expect(tile(label).querySelector('svg')).toBeNull();
    }
  });

  it('leaves out run records when there are no runs', () => {
    setup([sess('a', at(11, 19, 8))]);
    const rec = within(screen.getByRole('list', { name: 'Records' }));
    expect(rec.queryByText('Longest run')).not.toBeInTheDocument();
    expect(rec.queryByText('Run distance')).not.toBeInTheDocument();
    expect(rec.getByText('Longest session')).toBeInTheDocument();
  });
});
