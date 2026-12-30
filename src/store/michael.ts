/** Tells Michael when you worked out. Only when, whether it was a run or a workout, how long and how far leave this device. */
import { loadHistory, sessionKind, type Session } from './history';

export const MICHAEL_KEY = 'workout-timer:michael:v1';
/** Michael takes this many at once. */
const BATCH = 20;

export interface Michael {
  address: string;
  key: string;
  /** What Michael already has: each session's id with its time and distance, so an edit is sent again. */
  sent: string[];
}

export function loadMichael(): Michael | null {
  try {
    const m = JSON.parse(localStorage.getItem(MICHAEL_KEY) ?? 'null') as Michael | null;
    return m && typeof m.address === 'string' && typeof m.key === 'string' && Array.isArray(m.sent) ? m : null;
  } catch {
    return null;
  }
}

function store(m: Michael | null): void {
  try {
    if (m) localStorage.setItem(MICHAEL_KEY, JSON.stringify(m));
    else localStorage.removeItem(MICHAEL_KEY);
  } catch {
    /* storage full or unavailable */
  }
}

/** Connecting again sends everything again, which Michael counts only once. */
export function connectMichael(address: string, key: string): string | null {
  const typed = address.trim().replace(/^(?!https?:\/\/)/i, 'https://');
  let origin: string;
  try {
    const url = new URL(typed);
    if (url.protocol !== 'https:') return 'The address has to start with https://';
    origin = url.origin;
  } catch {
    return 'That address doesn’t look right.';
  }
  if (!/^[\w-]{43}$/.test(key.trim())) return 'That key doesn’t look right. Copy the whole of it.';
  store({ address: origin, key: key.trim(), sent: [] });
  return null;
}

export const disconnectMichael = (): void => store(null);

/** Workouts, runs and surfing count. Walks and other activities don't, nor a workout stopped inside a minute. */
function waiting(m: Michael) {
  const have = new Set(m.sent);
  return loadHistory().filter((s) => counts(s) && !have.has(mark(s)));
}

const counts = (s: Session): boolean =>
  (sessionKind(s) !== 'activity' || /^surfing$/i.test(s.workoutName.trim())) && (s.completed || s.durationSec >= 60);

const mark = (s: Session): string => `${s.id}|${Math.round(s.durationSec)}|${s.distanceKm ?? 0}|${s.roundsDone}`;
const idOf = (marked: string): string => marked.split('|')[0]!;

export type SendResult = { ok: true; sent: number } | { ok: false; error: string };

async function send(): Promise<SendResult> {
  let sent = 0;
  for (;;) {
    const m = loadMichael();
    if (!m) return { ok: true, sent };
    const batch = waiting(m).slice(0, BATCH);
    if (batch.length === 0) return { ok: true, sent };
    let res: Response;
    try {
      res = await fetch(`${m.address}/workout`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${m.key}` },
        body: JSON.stringify({
          sessions: batch.map((s) => ({
            at: new Date(s.startedAt).toISOString(),
            kind: sessionKind(s) === 'run' ? 'run' : 'kettlebell',
            ...(s.durationSec > 0 ? { seconds: Math.round(s.durationSec) } : {}),
            ...(s.distanceKm ? { km: s.distanceKm } : {}),
            ...(s.roundsDone > 0 ? { rounds: s.roundsDone } : {}),
          })),
        }),
      });
    } catch {
      return { ok: false, error: 'Couldn’t reach Michael. It’ll try again next time.' };
    }
    if (res.status === 401) return { ok: false, error: 'Michael didn’t accept that key. Make a new one and connect again.' };
    if (!res.ok) return { ok: false, error: 'Michael couldn’t save that. It’ll try again next time.' };
    const now = loadMichael();
    // Disconnected or reconnected while this was on its way.
    if (!now || now.key !== m.key) return { ok: true, sent };
    const again = new Set(batch.map((s) => s.id));
    store({ ...now, sent: [...now.sent.filter((x) => !again.has(idOf(x))), ...batch.map(mark)] });
    sent += batch.length;
  }
}

let running: Promise<SendResult> | null = null;
let again = false;

/** One at a time. A workout saved while sending is picked up by a second pass. */
export function sendToMichael(): Promise<SendResult> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    let result: SendResult;
    do {
      again = false;
      result = await send();
    } while (again && result.ok);
    running = null;
    return result;
  })();
  return running;
}

export const sentCount = (): number => loadMichael()?.sent.length ?? 0;
