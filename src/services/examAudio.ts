import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import { renderWave } from './narration';

export async function prepareListeningTrack(
  id: string,
  text: string,
  language: string,
  signal: AbortSignal,
) {
  const file = Platform.OS === 'web' ? null : new File(Paths.document, id + '.wav');
  if (file?.exists && file.size > 44) return file.uri;
  if (!file && (await webStore('readonly', (s) => s.getKey(id)))) return 'clip:' + id;
  const audio = await renderWave(text, language, 'listening', signal);
  if (!file) {
    await webStore('readwrite', (s) => s.put(new Blob([audio], { type: 'audio/wav' }), id));
    return 'clip:' + id;
  }
  const temp = new File(Paths.cache, id + '-' + Math.random().toString(36).slice(2) + '.wav');
  try {
    temp.create();
    temp.write(new Uint8Array(audio));
    if (file.exists && file.size <= 44) file.delete();
    if (!file.exists) temp.move(file);
    return file.uri;
  } finally {
    // move() updates the File object's URI to the destination.
    if (temp.uri !== file.uri && temp.exists) temp.delete();
  }
}

async function webStore<T>(
  mode: IDBTransactionMode,
  action: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('engedu-exam-recordings', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('clips');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result,
        tx = db.transaction('clips', mode),
        op = action(tx.objectStore('clips'));
      tx.oncomplete = () => {
        db.close();
        resolve(op.result);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error ?? Error('Không thể lưu bản ghi.'));
      };
    };
  });
}
export async function keepClip(uri: string, id: string) {
  if (Platform.OS !== 'web') return uri;
  const blob = await (await fetch(uri)).blob();
  await webStore('readwrite', (s) => s.put(blob, id));
  URL.revokeObjectURL(uri);
  return 'clip:' + id;
}
export async function readClip(ref: string) {
  if (!ref.startsWith('clip:')) return ref;
  const data = await webStore<Blob | undefined>('readonly', (s) => s.get(ref.slice(5)));
  if (!data) throw Error('Bản ghi không còn trên thiết bị.');
  return URL.createObjectURL(data);
}
export async function dropClip(ref: string) {
  if (ref.startsWith('clip:')) await webStore('readwrite', (s) => s.delete(ref.slice(5)));
}
