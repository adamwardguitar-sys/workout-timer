import { useState } from 'react';
import { Icon } from '../components/Icon';
import { useLibrary } from '../hooks/useLibrary';
import type { Navigate } from '../route';
import { saveTextFile } from '../util/download';
import { importSessions, loadHistory } from '../store/history';
import { exportLibrary, parseImport } from '../store/library';
import { connectMichael, disconnectMichael, loadMichael, sendToMichael, sentCount } from '../store/michael';
import { loadSettings, saveSettings, type Settings as SettingsData } from '../store/settings';

type Notice = { kind: 'ok' | 'error'; text: string } | null;

export function Settings({ navigate }: { navigate: Navigate }) {
  const lib = useLibrary();
  const [settings, setSettings] = useState<SettingsData>(() => loadSettings());
  const [notice, setNotice] = useState<Notice>(null);

  const change = (patch: Partial<SettingsData>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveSettings(next);
  };

  function exportBackup() {
    void saveTextFile('workout-timer-backup.json', exportLibrary(lib.workouts, loadHistory()));
  }

  async function importBackup(file: File | undefined) {
    if (!file) return;
    let text: string;
    try {
      text = await file.text();
    } catch {
      setNotice({ kind: 'error', text: 'Could not read that file.' });
      return;
    }
    const result = parseImport(text);
    if (!result.ok) {
      setNotice({ kind: 'error', text: result.error });
      return;
    }
    const addedWorkouts = lib.importMerge(result.workouts);
    const { added: addedSessions } = importSessions(result.history);
    if (addedWorkouts === 0 && addedSessions === 0) {
      setNotice({ kind: 'ok', text: 'Nothing new to import: you already have all of those.' });
      return;
    }
    const parts = [];
    if (addedWorkouts > 0) parts.push(`${addedWorkouts} ${addedWorkouts === 1 ? 'workout' : 'workouts'}`);
    if (addedSessions > 0) parts.push(`${addedSessions} ${addedSessions === 1 ? 'session' : 'sessions'}`);
    setNotice({ kind: 'ok', text: `Imported ${parts.join(' and ')}` });
  }

  return (
    <section className="screen">
      <header className="screen-head">
        <button className="btn ghost" onClick={() => navigate({ name: 'library' })}>
          <Icon name="back" />
          <span className="sr-only">Back to library</span>
        </button>
        <h1>Settings</h1>
        <span className="run-spacer" />
      </header>

      <h2>Sound</h2>
      <label className="check">
        <input type="checkbox" aria-label="Sound" checked={settings.sound} onChange={(e) => change({ sound: e.target.checked })} />
        Sound
      </label>
      <label className="field">
        <span className="field-label">Volume</span>
        <input
          type="range"
          aria-label="Volume"
          min={0}
          max={1}
          step={0.05}
          value={settings.volume}
          onChange={(e) => change({ volume: Number(e.target.value) })}
        />
      </label>
      <label className="field">
        <span className="field-label">Countdown beeps</span>
        <select
          aria-label="Countdown beeps"
          value={settings.beepSeconds}
          onChange={(e) => change({ beepSeconds: Number(e.target.value) })}
        >
          {[1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              Last {n} {n === 1 ? 'second' : 'seconds'}
            </option>
          ))}
        </select>
      </label>
      <label className="check">
        <input
          type="checkbox"
          aria-label="Vibration"
          checked={settings.vibrate}
          onChange={(e) => change({ vibrate: e.target.checked })}
        />
        Vibration
      </label>

      <h2>Screen</h2>
      <label className="check">
        <input
          type="checkbox"
          aria-label="Keep screen awake"
          checked={settings.keepAwake}
          onChange={(e) => change({ keepAwake: e.target.checked })}
        />
        Keep screen awake during a workout
      </label>

      <MichaelSection />

      <h2>Backup</h2>
      <div className="backup-actions">
        <button className="btn" onClick={exportBackup}>
          Export backup
        </button>
        <label className="btn file-btn">
          Import backup
          <input
            type="file"
            accept="application/json,.json"
            aria-label="Import backup"
            className="sr-only"
            onChange={(e) => {
              void importBackup(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
      </div>
      {notice && (
        <p role={notice.kind === 'error' ? 'alert' : 'status'} className={notice.kind === 'error' ? 'errors' : 'muted'}>
          {notice.text}
        </p>
      )}
    </section>
  );
}

function MichaelSection() {
  const [connected, setConnected] = useState(() => loadMichael() !== null);
  const [address, setAddress] = useState('');
  const [key, setKey] = useState('');
  const [status, setStatus] = useState<Notice>(null);
  const [busy, setBusy] = useState(false);

  async function send() {
    setBusy(true);
    setStatus({ kind: 'ok', text: 'Sending…' });
    const result = await sendToMichael();
    setBusy(false);
    const n = sentCount();
    setStatus(result.ok ? { kind: 'ok', text: `Michael has ${n} ${n === 1 ? 'session' : 'sessions'}.` } : { kind: 'error', text: result.error });
  }

  function connect() {
    const problem = connectMichael(address, key);
    if (problem) {
      setStatus({ kind: 'error', text: problem });
      return;
    }
    setKey('');
    setConnected(true);
    void send();
  }

  return (
    <>
      <h2>Michael</h2>
      {connected ? (
        <>
          <p className="muted">Connected. New workouts and runs are counted in Michael.</p>
          <div className="backup-actions">
            <button className="btn" onClick={() => void send()} disabled={busy}>
              Send now
            </button>
            <button
              className="btn"
              onClick={() => {
                disconnectMichael();
                setConnected(false);
                setStatus(null);
              }}
            >
              Disconnect
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="muted">Sends your past and future workouts, runs and surfing to Michael: when, which of the two, how long and how far.</p>
          <label className="field">
            <span className="field-label">Michael’s address</span>
            <input type="url" aria-label="Michael’s address" autoCapitalize="none" autoCorrect="off" value={address} onChange={(e) => setAddress(e.target.value)} />
          </label>
          <label className="field">
            <span className="field-label">Key (in Michael: Settings, Connections, Workout timer)</span>
            <input type="password" aria-label="Michael key" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} />
          </label>
          <div className="backup-actions">
            <button className="btn" onClick={connect} disabled={!address || !key}>
              Connect
            </button>
          </div>
        </>
      )}
      {status && (
        <p role={status.kind === 'error' ? 'alert' : 'status'} className={status.kind === 'error' ? 'errors' : 'muted'}>
          {status.text}
        </p>
      )}
    </>
  );
}
