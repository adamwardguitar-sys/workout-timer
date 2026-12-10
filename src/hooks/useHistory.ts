import { useCallback, useEffect, useState } from 'react';
import {
  HISTORY_KEY,
  addSession,
  importSessions,
  loadHistory,
  removeSession,
  replaceSessions,
  setDetails,
  setNote,
  setWeights,
  type ExerciseWeight,
  type SessionDetails,
  type Session,
  type WeightUnit,
} from '../store/history';

export interface HistoryApi {
  sessions: Session[];
  add(s: Session): void;
  addMany(list: Session[]): void;
  replace(removeIds: string[], add: Session[]): void;
  note(id: string, text: string): void;
  remove(id: string): void;
  details(id: string, d: SessionDetails): void;
  weights(id: string, list: ExerciseWeight[], unit: WeightUnit): void;
}

/** The store functions write to storage immediately, so nothing is lost if the screen changes. */
export function useHistory(): HistoryApi {
  const [sessions, setSessions] = useState<Session[]>(() => loadHistory());
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === HISTORY_KEY) setSessions(loadHistory());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  const add = useCallback((s: Session) => setSessions(addSession(s)), []);
  const addMany = useCallback((list: Session[]) => setSessions(importSessions(list).sessions), []);
  const replace = useCallback((ids: string[], add: Session[]) => setSessions(replaceSessions(ids, add)), []);
  const note = useCallback((id: string, text: string) => setSessions(setNote(id, text)), []);
  const remove = useCallback((id: string) => setSessions(removeSession(id)), []);
  const details = useCallback((id: string, d: SessionDetails) => setSessions(setDetails(id, d)), []);
  const weights = useCallback(
    (id: string, list: ExerciseWeight[], unit: WeightUnit) => setSessions(setWeights(id, list, unit)),
    [],
  );
  return { sessions, add, addMany, replace, note, remove, details, weights };
}
