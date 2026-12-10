import { useRef, useState } from 'react';
import type { HistoryApi } from '../hooks/useHistory';
import { ACTIVITY_TYPES, activityIcon, hasDistance, recentActivityNames } from '../model/activities';
import { dateLabel } from '../model/format';
import { makeActivityDays } from '../store/history';
import { Icon } from './Icon';
import { NumberField } from './NumberField';

interface Props {
  /** The day to log on, YYYY-MM-DD. */
  day: string;
  now: number;
  history: HistoryApi;
  onClose: () => void;
}

function dayStart(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
}

/**
 * Pick a day, tap what you did, done. The entry is saved the moment you tap; minutes, km and
 * how many days are optional extras that adjust the same entry as you type.
 */
export function LogSheet({ day, now, history, onClose }: Props) {
  const [name, setName] = useState<string | null>(null);
  const [minutes, setMinutes] = useState<number | undefined>(undefined);
  const [km, setKm] = useState<number | undefined>(undefined);
  const [days, setDays] = useState<number | undefined>(1);
  const [other, setOther] = useState(false);
  const [custom, setCustom] = useState('');
  const ids = useRef<string[]>([]);

  const names = [...ACTIVITY_TYPES.map((t) => t.name), ...recentActivityNames(history.sessions)];
  const sameName = (a: string | null, b: string) => a !== null && a.trim().toLowerCase() === b.trim().toLowerCase();

  function commit(n: string, m: number | undefined, k: number | undefined, d: number | undefined) {
    const made = makeActivityDays(n, dayStart(day), d ?? 1, now, {
      durationSec: (m ?? 0) * 60,
      distanceKm: hasDistance(n) ? k : undefined,
    });
    history.replace(ids.current, made);
    ids.current = made.map((s) => s.id);
  }

  function choose(n: string) {
    setName(n);
    setOther(false);
    commit(n, minutes, km, days);
  }

  function undo() {
    history.replace(ids.current, []);
    ids.current = [];
    setName(null);
    setMinutes(undefined);
    setKm(undefined);
    setDays(1);
  }

  const isToday = dayStart(day) === new Date(new Date(now).getFullYear(), new Date(now).getMonth(), new Date(now).getDate()).getTime();

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet log-sheet" role="dialog" aria-label={`Log activity, ${dateLabel(day)}`} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <h2>
            {isToday ? 'Today · ' : ''}
            {dateLabel(day)}
          </h2>
          <button className="icon-btn" aria-label="Close" onClick={onClose}>
            <Icon name="close" size={20} />
          </button>
        </div>

        <div className="pick-row">
          {names.map((n) => (
            <button
              key={n}
              className="pick"
              data-kind={n === 'Run' ? 'run' : n === 'Weights' ? 'workout' : 'activity'}
              aria-pressed={sameName(name, n)}
              onClick={() => choose(n)}
            >
              <Icon name={activityIcon(n)} size={16} />
              {n}
            </button>
          ))}
          <button className="pick" aria-pressed={other} onClick={() => setOther(!other)}>
            Other
          </button>
        </div>

        {other && (
          <div className="minutes-row">
            <input
              className="text-input"
              type="text"
              aria-label="Activity name"
              placeholder="Activity"
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
            />
            <button
              className="btn primary"
              disabled={!custom.trim()}
              onClick={() => {
                choose(custom.trim());
                setCustom('');
              }}
            >
              Add
            </button>
          </div>
        )}

        {name !== null && (
          <>
            <div className="minutes-row">
              <NumberField
                min={0}
                allowEmpty
                aria-label="Minutes"
                value={minutes}
                onChange={(v) => {
                  setMinutes(v);
                  commit(name, v, km, days);
                }}
              />
              <span className="muted">min</span>
              {hasDistance(name) && (
                <>
                  <NumberField
                    min={0}
                    decimal
                    allowEmpty
                    aria-label="Kilometres"
                    value={km}
                    onChange={(v) => {
                      setKm(v);
                      commit(name, minutes, v, days);
                    }}
                  />
                  <span className="muted">km</span>
                </>
              )}
              <NumberField
                min={1}
                allowEmpty
                aria-label="Days"
                value={days}
                onChange={(v) => {
                  setDays(v);
                  commit(name, minutes, km, v);
                }}
              />
              <span className="muted">{days === 1 || days === undefined ? 'day' : 'days'}</span>
            </div>
            <div className="notice-actions">
              <button className="btn primary" onClick={onClose}>
                Done
              </button>
              <button className="btn ghost" onClick={undo}>
                Undo
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
