import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LogSheet } from './LogSheet';
import { useHistory } from '../hooks/useHistory';
import { loadHistory, makeActivity, saveHistory } from '../store/history';

const at = (m: number, d: number, h = 9) => new Date(2026, m - 1, d, h, 0).getTime();
const NOW = at(11, 20, 15);

function Harness({ day = '2026-11-11', onClose = () => {} }: { day?: string; onClose?: () => void }) {
  const history = useHistory();
  return <LogSheet day={day} now={NOW} history={history} onClose={onClose} />;
}

beforeEach(() => localStorage.clear());

const chip = (name: string) => screen.getByRole('button', { name });

describe('LogSheet', () => {
  it('names the day and offers the activities, with nothing to fill in yet', () => {
    render(<Harness />);
    expect(screen.getByRole('dialog', { name: /Wed 11 Nov/ })).toBeInTheDocument();
    for (const n of ['Run', 'Weights', 'Walk', 'Cycling', 'Swimming', 'Hiking', 'Surfing', 'Yoga', 'Sport', 'Other']) {
      expect(chip(n)).toBeInTheDocument();
    }
    expect(screen.queryByLabelText('Minutes')).not.toBeInTheDocument();
    expect(loadHistory()).toEqual([]);
  });

  it('one tap logs the activity on that day, at midday', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(chip('Run'));
    const [r] = loadHistory();
    expect(loadHistory()).toHaveLength(1);
    expect(r).toMatchObject({ workoutId: 'run', workoutName: 'Run', manual: true, completed: true });
    expect(new Date(r.startedAt).getDate()).toBe(11);
    expect(new Date(r.startedAt).getHours()).toBe(12);
    expect(chip('Run')).toHaveAttribute('aria-pressed', 'true');
  });

  it('has an icon on every chip, and Weights logs as the one Weights activity', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    for (const n of ['Run', 'Weights', 'Walk', 'Cycling', 'Swimming', 'Hiking', 'Surfing', 'Yoga', 'Sport']) {
      expect(chip(n).querySelector('svg')).not.toBeNull();
    }
    await user.click(chip('Weights'));
    expect(loadHistory()[0]).toMatchObject({ workoutId: 'activity:weights', workoutName: 'Weights', manual: true });
  });

  it('shows km only for activities measured in distance', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(chip('Run'));
    expect(screen.getByLabelText('Kilometres')).toBeInTheDocument();
    await user.click(chip('Surfing'));
    expect(screen.queryByLabelText('Kilometres')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Minutes')).toBeInTheDocument();
  });

  it('minutes and km are saved as you type, onto the same entry', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(chip('Run'));
    await user.type(screen.getByLabelText('Minutes'), '30');
    await user.type(screen.getByLabelText('Kilometres'), '5.5');
    expect(loadHistory()).toHaveLength(1);
    expect(loadHistory()[0]).toMatchObject({ durationSec: 1800, distanceKm: 5.5 });
  });

  it('switching activity replaces the entry and keeps the time', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(chip('Run'));
    await user.type(screen.getByLabelText('Minutes'), '45');
    await user.click(chip('Surfing'));
    expect(loadHistory()).toHaveLength(1);
    expect(loadHistory()[0]).toMatchObject({ workoutName: 'Surfing', durationSec: 2700 });
    expect(loadHistory()[0].distanceKm).toBeUndefined();
  });

  it('Days logs the same activity on consecutive days from that day, and can go back to one', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(chip('Surfing'));
    const days = screen.getByLabelText('Days');
    await user.clear(days);
    await user.type(days, '5');
    expect(loadHistory().map((s) => new Date(s.startedAt).getDate()).sort((a, b) => a - b)).toEqual([11, 12, 13, 14, 15]);
    await user.clear(days);
    await user.type(days, '1');
    expect(loadHistory()).toHaveLength(1);
  });

  it('Undo takes it back out and shows the activities again', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(chip('Yoga'));
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(loadHistory()).toEqual([]);
    expect(screen.queryByLabelText('Minutes')).not.toBeInTheDocument();
    expect(chip('Yoga')).toHaveAttribute('aria-pressed', 'false');
  });

  it('Done closes and keeps the entry; closing with the icon does too', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);
    await user.click(chip('Walk'));
    await user.click(screen.getByRole('button', { name: 'Done' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(loadHistory()).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('Other takes any name, and remembers it as a button next time', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Harness />);
    await user.click(chip('Other'));
    const add = screen.getByRole('button', { name: 'Add' });
    expect(add).toBeDisabled();
    await user.type(screen.getByLabelText('Activity name'), 'Padel');
    await user.click(add);
    expect(loadHistory()[0]).toMatchObject({ workoutName: 'Padel', manual: true });
    unmount();
    render(<Harness day="2026-11-12" />);
    expect(chip('Padel')).toBeInTheDocument();
  });

  it('on today it is stamped with the current time, not a future midday', async () => {
    const user = userEvent.setup();
    render(<Harness day="2026-11-20" />);
    await user.click(chip('Run'));
    expect(loadHistory()[0].startedAt).toBe(NOW > at(11, 20, 12) ? at(11, 20, 12) : NOW);
  });

  it('reuses names from earlier custom activities as buttons', () => {
    saveHistory([makeActivity('Rowing', at(11, 3, 12))]);
    render(<Harness />);
    expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Rowing' })).toBeInTheDocument();
  });
});

describe('LogSheet backdrop', () => {
  it('tapping outside the sheet closes it', () => {
    const onClose = vi.fn();
    const { container } = render(<Harness onClose={onClose} />);
    fireEvent.click(container.querySelector('.sheet-backdrop')!);
    expect(onClose).toHaveBeenCalled();
  });
});
