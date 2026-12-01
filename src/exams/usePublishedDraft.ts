import { useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

type Draft = { context: string; answers: Record<string, string> };
const empty = (): Draft => ({ context: '', answers: {} });
export function usePublishedDraft(id?: string) {
  const [loadedId, setLoadedId] = useState<string>();
  const [draft, setDraft] = useState<Draft>(empty);
  const [error, setError] = useState('');
  const current = useRef(draft);
  const pending = useRef(Promise.resolve());
  const key = 'engedu:published:work:' + id;
  useEffect(() => {
    let active = true;
    setLoadedId(undefined);
    setError('');
    if (!id) return;
    async function read() {
      let initial = empty();
      try {
        await pending.current;
        const data = JSON.parse((await AsyncStorage.getItem(key)) || '{}');
        if (
          data &&
          typeof data.context === 'string' &&
          data.answers &&
          typeof data.answers === 'object' &&
          !Array.isArray(data.answers) &&
          Object.values(data.answers).every((a) => typeof a === 'string')
        )
          initial = { context: data.context, answers: data.answers };
      } catch {
        if (active) setError('Chưa đọc được bài làm đã lưu trên thiết bị.');
      }
      if (active) {
        current.current = initial;
        setDraft(initial);
        setLoadedId(id);
      }
    }
    void read();
    return () => {
      active = false;
    };
  }, [id, key]);
  function update(changes: Partial<Draft>) {
    if (!id || id !== loadedId) return;
    const next = { ...current.current, ...changes };
    current.current = next;
    setDraft(next);
    pending.current = pending.current
      .then(() => AsyncStorage.setItem(key, JSON.stringify(next)))
      .catch(() => setError('Chưa lưu được bài làm trên thiết bị.'));
  }
  return {
    draft: loadedId === id ? draft : empty(),
    update,
    ready: !!id && loadedId === id,
    error,
  };
}
