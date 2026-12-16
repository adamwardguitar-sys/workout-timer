import { useState } from 'react';
import { Icon } from '../components/Icon';
import { NumberField } from '../components/NumberField';
import { LogSheet } from '../components/LogSheet';
import { WeeklyChart } from '../components/WeeklyChart';
import { useHistory } from '../hooks/useHistory';
import { dateLabel, formatDistance, formatDuration, formatPace, relativeDay, shortDate } from '../model/format';
import { categoryOf, dayIcon } from '../model/activities';
import { paceSecPerKm, sessionKind, type Session, type SessionDetails } from '../store/history';
import { activityMix, groupByDay, records, shiftWeek, weekStartKey, weekSummary, weeklyTotals, type DayCell } from '../store/stats';

const WEEKDAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** Shade by minutes; a day with any session is at least level 1, even if no time was logged. */
const level = (seconds: number, count: number) =>
  count === 0 ? 0 : seconds < 600 ? 1 : seconds < 1800 ? 2 : 3;
function cellKind(c: DayCell): 'run' | 'activity' | 'workout' | 'mixed' | undefined {
  if (c.count === 0) return undefined;
  const workouts = c.count - c.runs - c.activities;
  const kinds = [workouts > 0 ? 'workout' : null, c.runs > 0 ? 'run' : null, c.activities > 0 ? 'activity' : null].filter(Boolean);
  return kinds.length > 1 ? 'mixed' : (kinds[0] as 'run' | 'activity' | 'workout');
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

function detail(s: Session): string {
  const parts: string[] = [];
  if (!s.manual || s.durationSec > 0) parts.push(formatDuration(s.durationSec));
  if (s.distanceKm) parts.push(formatDistance(s.distanceKm));
  const pace = paceSecPerKm(s);
  if (pace !== undefined) parts.push(formatPace(pace));
  if (s.laps > 0) parts.push(plural(s.laps, 'round'));
  else if (s.roundsDone > 0) parts.push(plural(s.roundsDone, 'round'));
  parts.push(new Date(s.startedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }));
  return parts.join(' · ');
}

interface CardProps {
  s: Session;
  onDetails: (d: SessionDetails) => void;
  onDelete: () => void;
}

function SessionCard({ s, onDetails, onDelete }: CardProps) {
  const kind = sessionKind(s);
  const [editingTime, setEditingTime] = useState(false);
  const [menu, setMenu] = useState(false);
  const minutesOf = () => (s.durationSec > 0 ? Math.round(s.durationSec / 60) : undefined);
  const [minutes, setMinutes] = useState<number | undefined>(minutesOf);
  const [km, setKm] = useState<number | undefined>(s.distanceKm);

  return (
    <article className="session">
      <div className="session-head">
        <strong className="session-name">
          <span className={`${kind}-mark`}>
            <Icon name={categoryOf(s).icon} size={18} />
          </span>
          {s.workoutName}
        </strong>
        {!s.completed && <span className="badge early">Ended early</span>}
        <button
          className="btn ghost icon more"
          aria-label={`More options for ${s.workoutName} session`}
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
        >
          <Icon name="more" />
        </button>
      </div>
      <div className="muted">{detail(s)}</div>

      {editingTime && (
        <div className="note-edit">
          <div className="minutes-row">
            <NumberField min={0} allowEmpty aria-label="Minutes" value={minutes} onChange={setMinutes} />
            <span className="muted">min</span>
            <NumberField min={0} decimal allowEmpty aria-label="Kilometres" value={km} onChange={setKm} />
            <span className="muted">km</span>
          </div>
          <div className="notice-actions">
            <button
              className="btn primary"
              onClick={() => {
                onDetails({ durationSec: (minutes ?? 0) * 60, distanceKm: km });
                setEditingTime(false);
              }}
            >
              Save
            </button>
            <button
              className="btn ghost"
              onClick={() => {
                setMinutes(minutesOf());
                setKm(s.distanceKm);
                setEditingTime(false);
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {!editingTime && (
        <div className={`session-actions${menu ? ' open' : ''}`}>
          {s.manual && (
            <button
              className="btn ghost small"
              onClick={() => {
                setMenu(false);
                setEditingTime(true);
              }}
            >
              {s.durationSec > 0 || s.distanceKm ? 'Edit details' : 'Add details'}
            </button>
          )}
          <button className="btn ghost small danger" onClick={onDelete}>
            Delete session
          </button>
        </div>
      )}
    </article>
  );
}

const startMs = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
};

function Stat({ id, value, label, last }: { id: string; value: string; label: string; last?: string }) {
  return (
    <div className="stat" data-testid={`stat-${id}`}>
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
      {last && (
        <div className="stat-last">
          <span>Last week</span> <strong>{last}</strong>
        </div>
      )}
    </div>
  );
}

export function History({ now = Date.now() }: { now?: number }) {
  const h = useHistory();
  const thisStart = weekStartKey(now);
  const [weekStart, setWeekStart] = useState(thisStart);
  const [logDay, setLogDay] = useState<string | null>(null);
  const [foldOpen, setFoldOpen] = useState(false);

  const earliest = h.sessions.reduce((min, s) => (s.startedAt < min ? s.startedAt : min), now);
  const earliestStart = weekStartKey(earliest);
  const cur = weekSummary(h.sessions, weekStart, now);
  const prev = weekSummary(h.sessions, shiftWeek(weekStart, -1), now);
  const groups = groupByDay(h.sessions).filter((g) => g.date >= cur.start && g.date <= cur.end);
  const weekly = weeklyTotals(h.sessions, now, 12);
  const mix = activityMix(h.sessions);
  const rec = records(h.sessions);
  const mixMax = Math.max(1, ...mix.map((m) => m.count));
  const title = weekStart === thisStart ? 'This week' : weekStart === shiftWeek(thisStart, -1) ? 'Last week' : `Week of ${shortDate(startMs(weekStart))}`;
  const range = `${shortDate(startMs(cur.start))} – ${shortDate(startMs(cur.end))}`;
  const km = (v: number) => formatDistance(v).replace(' km', '');

  function remove(s: Session) {
    if (window.confirm(`Delete this ${s.workoutName} session from your history?`)) h.remove(s.id);
  }

  return (
    <section className="screen history">
      <header className="screen-head">
        <h1>History</h1>
      </header>

      <section className="week-card" aria-label="Week">
        <div className="week-nav">
          <button className="icon-btn" aria-label="Previous week" disabled={weekStart <= earliestStart} onClick={() => setWeekStart(shiftWeek(weekStart, -1))}>
            <Icon name="back" size={20} />
          </button>
          <div className="week-title">
            <h2>{title}</h2>
            <span className="muted">{range}</span>
          </div>
          <button className="icon-btn flip" aria-label="Next week" disabled={weekStart >= thisStart} onClick={() => setWeekStart(shiftWeek(weekStart, 1))}>
            <Icon name="back" size={20} />
          </button>
        </div>
        <div className="week-letters" aria-hidden>
          {WEEKDAY_LETTERS.map((l, i) => (
            <span key={i}>{l}</span>
          ))}
        </div>
        <div className="grid" aria-label={`${title} days`}>
          {cur.days.map((c) => (
            <button
              key={c.date}
              className={`cell${c.future ? ' future' : ''}`}
              data-level={level(c.seconds, c.count)}
              data-kind={cellKind(c)}
              disabled={c.future}
              onClick={() => setLogDay(c.date)}
              aria-label={`${dateLabel(c.date)}: ${
                c.future ? 'upcoming' : c.count === 0 ? 'no sessions' : `${plural(c.count, 'session')}, ${formatDuration(c.seconds)}`
              }`}
            >
              {dayIcon(c.icons) && <Icon name={dayIcon(c.icons)!} size={18} />}
            </button>
          ))}
        </div>
        <div className="stats">
          <Stat id="sessions" value={String(cur.sessions)} label="Sessions" last={prev.sessions > 0 ? String(prev.sessions) : undefined} />
          <Stat id="time" value={cur.seconds > 0 ? formatDuration(cur.seconds) : '0 min'} label="Active time" last={prev.seconds > 0 ? formatDuration(prev.seconds) : undefined} />
          <Stat id="km" value={km(cur.runKm)} label="Km run" last={prev.runKm > 0 ? km(prev.runKm) : undefined} />
        </div>
      </section>

      {logDay !== null && <LogSheet day={logDay} now={now} history={h} onClose={() => setLogDay(null)} />}

      {h.sessions.length > 0 && (
        <>
          <section aria-label="Trends" className="trends">
            <h2>Last 12 weeks</h2>
            <WeeklyChart weeks={weekly} selected={weekStart} onSelect={setWeekStart} />
          </section>

          <section aria-label="What you do">
            <h2>What you do</h2>
            <ul className="mix-list" aria-label="What you do">
              {mix.map((m) => (
                <li key={m.key} className="mix-row">
                  <div className="mix-top">
                    <strong className="mix-name">
                      <span className={`${m.kind}-mark`}>
                        <Icon name={m.icon} size={18} />
                      </span>
                      {m.name}
                    </strong>
                    <span className="muted">
                      {[plural(m.count, 'session'), m.seconds > 0 ? formatDuration(m.seconds) : null, m.km > 0 ? formatDistance(m.km) : null]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </div>
                  <span className="mix-track" aria-hidden>
                    <span className="mix-fill" style={{ width: `${(m.count / mixMax) * 100}%` }} />
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section aria-label="Records section">
            <h2>Records</h2>
            <ul className="records" aria-label="Records">
              {rec.longestRun && (
                <li className="record tile" data-kind="run">
                  <span className="record-icon">
                    <Icon name="run" size={20} />
                  </span>
                  <div className="record-value">{formatDistance(rec.longestRun.km)}</div>
                  <div className="record-label">Longest run</div>
                  <div className="record-sub">{shortDate(rec.longestRun.at)}</div>
                </li>
              )}
              {rec.bestPace && (
                <li className="record tile" data-kind="run">
                  <span className="record-icon">
                    <Icon name="bolt" size={20} />
                  </span>
                  <div className="record-value">{formatPace(rec.bestPace.secPerKm)}</div>
                  <div className="record-label">Best pace</div>
                  <div className="record-sub">
                    {formatDistance(rec.bestPace.km)} · {shortDate(rec.bestPace.at)}
                  </div>
                </li>
              )}
              {rec.longestSession && (
                <li className="record tile" data-kind="workout">
                  <span className="record-icon">
                    <Icon name="clock" size={20} />
                  </span>
                  <div className="record-value">{formatDuration(rec.longestSession.seconds)}</div>
                  <div className="record-label">Longest session</div>
                  <div className="record-sub">
                    {rec.longestSession.name} · {shortDate(rec.longestSession.at)}
                  </div>
                </li>
              )}
              {rec.busiestWeek && (
                <li className="record tile" data-kind="workout">
                  <span className="record-icon">
                    <Icon name="chart" size={20} />
                  </span>
                  <div className="record-value">{plural(rec.busiestWeek.sessions, 'session')}</div>
                  <div className="record-label">Busiest week</div>
                  <div className="record-sub">Week of {dateLabel(rec.busiestWeek.start)}</div>
                </li>
              )}
              {rec.totalRunKm > 0 && (
                <li className="record total">
                  <div className="record-value">{formatDistance(rec.totalRunKm)}</div>
                  <div className="record-label">Run distance</div>
                </li>
              )}
              <li className="record total">
                <div className="record-value">{rec.totalSessions}</div>
                <div className="record-label">Sessions</div>
              </li>
              {rec.totalSeconds > 0 && (
                <li className="record total">
                  <div className="record-value">{formatDuration(rec.totalSeconds)}</div>
                  <div className="record-label">Total time</div>
                </li>
              )}
            </ul>
          </section>
        </>
      )}

      {groups.length > 0 && (
        <section className={`fold${foldOpen ? ' open' : ''}`} aria-label="Sessions list">
          <button className="fold-toggle" aria-expanded={foldOpen} onClick={() => setFoldOpen(!foldOpen)}>
            <span>Sessions</span>
            <span className="fold-count">{cur.sessions}</span>
            <Icon name="chevron" size={18} />
          </button>
          <div className="fold-body">
          {groups.map((g) => (
              <div key={g.date} className="day-group">
                <h2>
                  {relativeDay(g.sessions[0].startedAt, now)} · {dateLabel(g.date)}
                </h2>
                {g.sessions.map((s) => (
                  <SessionCard
                    key={s.id}
                    s={s}
                    onDetails={(d) => h.details(s.id, d)}
                    onDelete={() => remove(s)}
                  />
                ))}
              </div>
            ))}
          </div>
        </section>
      )}
    </section>
  );
}
