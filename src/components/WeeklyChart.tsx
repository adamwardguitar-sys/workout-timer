import { useState } from 'react';
import { formatDistance, formatDuration, shortDate } from '../model/format';
import type { WeekTotal } from '../store/stats';
import { niceScale } from './WeightChart';

type Metric = 'time' | 'sessions' | 'km';

const W = 320;
const H = 160;
const PAD = { l: 56, r: 8, t: 28, b: 26 };
const PLOT_W = W - PAD.l - PAD.r;
const PLOT_H = H - PAD.t - PAD.b;
const MAX_BAR = 24;
const RADIUS = 4;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const startMs = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
};

function describe(w: WeekTotal): string {
  const parts = [plural(w.sessions, 'session')];
  if (w.seconds > 0) parts.push(formatDuration(w.seconds));
  if (w.runKm > 0) parts.push(`${formatDistance(w.runKm)} run`);
  return parts.join(', ');
}

interface Props {
  weeks: WeekTotal[];
  /** Makes each week a button; called with the Monday of the week. */
  onSelect?: (start: string) => void;
  /** The week to mark as chosen. */
  selected?: string;
}

/**
 * Weekly totals as bars: one series, one hue, hairline grid, only the latest bar labelled, a tooltip
 * on hover and focus (value first), and a table of every week for anyone who prefers numbers.
 */
export function WeeklyChart({ weeks, onSelect, selected }: Props) {
  const [metric, setMetric] = useState<Metric>('time');
  const [active, setActive] = useState<number | null>(null);
  const hasKm = weeks.some((w) => w.runKm > 0);
  const shown: Metric = metric === 'km' && !hasKm ? 'time' : metric;

  const raw = weeks.map((w) => (shown === 'time' ? w.seconds / 60 : shown === 'sessions' ? w.sessions : w.runKm));
  const hours = shown === 'time' && Math.max(0, ...raw) >= 180;
  const values = hours ? raw.map((v) => v / 60) : raw;
  const unit = shown === 'time' ? (hours ? 'h' : 'min') : shown === 'sessions' ? '' : 'km';
  const scale = niceScale(0, Math.max(0, ...values), 3);
  const top = Math.max(scale.max, 1e-9);
  const n = weeks.length;
  const slot = PLOT_W / Math.max(n, 1);
  const barW = Math.min(MAX_BAR, slot * 0.62);
  const base = PAD.t + PLOT_H;
  const yOf = (v: number) => base - (v / top) * PLOT_H;
  const xOf = (i: number) => PAD.l + slot * i + (slot - barW) / 2;

  const valueText = (w: WeekTotal) =>
    shown === 'time' ? formatDuration(w.seconds) : shown === 'sessions' ? plural(w.sessions, 'session') : formatDistance(w.runKm);

  const tip = active !== null ? weeks[active] : null;
  const tipPct = active !== null ? ((xOf(active) + barW / 2) / W) * 100 : 0;
  const tipShift = tipPct < 35 ? '0%' : tipPct > 65 ? '-100%' : '-50%';
  const lastIdx = n - 1;

  const choices: { id: Metric; label: string }[] = [
    { id: 'time', label: 'Time' },
    { id: 'sessions', label: 'Sessions' },
    ...(hasKm ? [{ id: 'km' as Metric, label: 'Run km' }] : []),
  ];

  return (
    <figure className={`chart weekly${selected ? " picking" : ""}`}>
      <div className="segmented" role="group" aria-label="Measure">
        {choices.map((c) => (
          <button key={c.id} className="seg" aria-pressed={shown === c.id} onClick={() => setMetric(c.id)}>
            {c.label}
          </button>
        ))}
      </div>
      <div className="chart-frame">
        <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`Weekly ${shown}, last ${n} weeks`} onMouseLeave={() => setActive(null)}>
          {scale.ticks.map((t) => (
            <g key={t}>
              <line className="grid" x1={PAD.l} x2={W - PAD.r} y1={yOf(t)} y2={yOf(t)} />
              <text className="y-label" x={PAD.l - 6} y={yOf(t) + 3.5} textAnchor="end">
                {t > 0 && t === scale.max && unit ? `${t} ${unit}` : t}
              </text>
            </g>
          ))}
          {weeks.map((w, i) => {
            const v = values[i];
            const h = (v / top) * PLOT_H;
            const r = Math.min(RADIUS, h / 2, barW / 2);
            const x = xOf(i);
            const y = base - h;
            return (
              <g key={w.start}>
                {h > 0 && (
                  <path
                    className={`bar${active === i ? ' active' : ''}${selected === w.start ? ' selected' : ''}`}
                    d={`M${x} ${base} V${y + r} Q${x} ${y} ${x + r} ${y} H${x + barW - r} Q${x + barW} ${y} ${x + barW} ${y + r} V${base} Z`}
                  />
                )}
                <rect
                  className="hit"
                  x={PAD.l + slot * i}
                  y={PAD.t}
                  width={slot}
                  height={PLOT_H}
                  tabIndex={0}
                  role={onSelect ? 'button' : 'img'}
                  aria-pressed={onSelect ? selected === w.start : undefined}
                  aria-label={`Week of ${shortDate(startMs(w.start))}: ${describe(w)}`}
                  onClick={onSelect ? () => onSelect(w.start) : undefined}
                  onKeyDown={
                    onSelect
                      ? (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onSelect(w.start);
                          }
                        }
                      : undefined
                  }
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  onMouseEnter={() => setActive(i)}
                />
              </g>
            );
          })}
          {values[lastIdx] > 0 && (
            <text className="end-label" x={xOf(lastIdx) + barW / 2} y={yOf(values[lastIdx]) - 6} textAnchor="end">
              {unit === 'min' ? Math.round(values[lastIdx]) : Math.round(values[lastIdx] * 10) / 10}
              {unit && ` ${unit}`}
            </text>
          )}
          <text className="x-label" x={PAD.l} y={H - 6} textAnchor="start">
            {shortDate(startMs(weeks[0].start))}
          </text>
          <text className="x-label" x={W - PAD.r} y={H - 6} textAnchor="end">
            {shortDate(startMs(weeks[lastIdx].start))}
          </text>
        </svg>
        {tip && (
          <div className="chart-tip" data-testid="chart-tip" style={{ left: `${tipPct}%`, transform: `translate(${tipShift}, -4px)` }}>
            <strong>{valueText(tip)}</strong>
            <span className="muted">Week of {shortDate(startMs(tip.start))}</span>
          </div>
        )}
      </div>
      <details className="data-view">
        <summary>Show data</summary>
        <table>
          <thead>
            <tr>
              <th>Week of</th>
              <th>Sessions</th>
              <th>Time</th>
              {hasKm && <th>Run km</th>}
            </tr>
          </thead>
          <tbody>
            {weeks.map((w) => (
              <tr key={w.start}>
                <td>{shortDate(startMs(w.start))}</td>
                <td>{w.sessions}</td>
                <td>{formatDuration(w.seconds)}</td>
                {hasKm && <td>{w.runKm > 0 ? formatDistance(w.runKm) : '–'}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
