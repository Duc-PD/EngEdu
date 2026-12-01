import { Platform } from 'react-native';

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
