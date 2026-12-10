import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WeeklyChart } from './WeeklyChart';
import type { WeekTotal } from '../store/stats';

const weeks = (n: number, over: Partial<Record<number, Partial<WeekTotal>>> = {}): WeekTotal[] =>
  Array.from({ length: n }, (_, i) => {
    const d = new Date(2026, 8, 7 + i * 7); // Mondays from 7 Sep 2026
    const start = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return { start, sessions: 0, seconds: 0, runKm: 0, ...over[i] };
  });

const data = weeks(12, {
  11: { sessions: 3, seconds: 5400, runKm: 10 },
  10: { sessions: 1, seconds: 1500, runKm: 5 },
});

describe('WeeklyChart picking a week', () => {
  it('bars become buttons that report their week, and the chosen week is marked', () => {
    const onSelect = vi.fn();
    render(<WeeklyChart weeks={data} onSelect={onSelect} selected="2026-11-16" />);
    expect(screen.queryAllByRole('img')).toHaveLength(0);
    const bars = screen.getAllByRole('button', { name: /^Week of/ });
    expect(bars).toHaveLength(12);
    fireEvent.click(screen.getByRole('button', { name: /^Week of 23 Nov/ }));
    expect(onSelect).toHaveBeenCalledWith('2026-11-23');
    expect(screen.getByRole('button', { name: /^Week of 16 Nov/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /^Week of 23 Nov/ })).toHaveAttribute('aria-pressed', 'false');
  });
});

describe('WeeklyChart', () => {
  it('draws one labelled bar per week', () => {
    render(<WeeklyChart weeks={data} />);
    expect(screen.getAllByRole('img')).toHaveLength(12);
    expect(screen.getByRole('img', { name: 'Week of 16 Nov: 1 session, 25 min, 5 km run' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Week of 23 Nov: 3 sessions, 1 h 30 min, 10 km run' })).toBeInTheDocument();
  });

  it('switches between time, sessions and run km', async () => {
    const user = userEvent.setup();
    render(<WeeklyChart weeks={data} />);
    expect(screen.getByRole('button', { name: 'Time' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Sessions' }));
    expect(screen.getByRole('button', { name: 'Sessions' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Run km' }));
    expect(screen.getByRole('button', { name: 'Run km' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('has no Run km choice when nobody ran', () => {
    render(<WeeklyChart weeks={weeks(12, { 11: { sessions: 1, seconds: 600 } })} />);
    expect(screen.queryByRole('button', { name: 'Run km' })).not.toBeInTheDocument();
  });

  it('shows the value, then the week, in a tooltip on focus and hover', async () => {
    render(<WeeklyChart weeks={data} />);
    const bar = screen.getByRole('img', { name: /^Week of 23 Nov/ });
    fireEvent.focus(bar);
    const tip = screen.getByTestId('chart-tip');
    expect(tip.textContent).toMatch(/^1 h 30 min/);
    expect(tip.textContent).toMatch(/Week of 23 Nov/);
    fireEvent.blur(bar);
    expect(screen.queryByTestId('chart-tip')).not.toBeInTheDocument();
    fireEvent.mouseEnter(screen.getByRole('img', { name: /^Week of 16 Nov/ }));
    expect(screen.getByTestId('chart-tip').textContent).toMatch(/^25 min/);
  });

  it('offers the numbers as a table', () => {
    render(<WeeklyChart weeks={data} />);
    const table = screen.getByRole('table', { hidden: true });
    expect(within(table).getAllByRole('row', { hidden: true })).toHaveLength(13);
    expect(table.textContent).toMatch(/23 Nov/);
  });

  it('copes with every week being empty', () => {
    render(<WeeklyChart weeks={weeks(12)} />);
    expect(screen.getAllByRole('img')).toHaveLength(12);
  });
});
