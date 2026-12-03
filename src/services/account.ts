import { NativeModules, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext } from 'react';

export function endpoint() {
  if (process.env.EXPO_PUBLIC_ENGEDU_AI_URL)
    return process.env.EXPO_PUBLIC_ENGEDU_AI_URL.replace(/\/$/, '');
  if (Platform.OS === 'web') return '/engedu-api/v1';
  const script = NativeModules.SourceCode?.scriptURL;
  if (script && /^https?:\/\//.test(script)) return new URL(script).origin + '/engedu-api/v1';
  throw Error('Bản cài này cần địa chỉ máy chủ trong EXPO_PUBLIC_ENGEDU_AI_URL.');
}
export type Account = { id: string; email: string };
export type AccountState = {
  user: Account | null;
  ready?: boolean;
  project?: string;
  canProvision?: boolean;
  setup?: string;
  callback?: string;
};
let bearer = '',
  subject = '';
export function setAccountSession(user: string, token?: string) {
  subject = user;
  if (token !== undefined) bearer = token;
}
export function authHeaders(): Record<string, string> {
  return {
    ...(bearer && { Authorization: 'Bearer ' + bearer }),
    ...(subject && { 'X-EngEdu-User': subject }),
  };
}
let invalidate: (() => void) | undefined;
export function onExpiry(fn?: () => void) {
  invalidate = fn;
}
export function sessionExpired() {
  invalidate?.();
}
export async function accountRequest<T>(route: string, body?: object): Promise<T> {
  const r = await fetch(endpoint() + '/auth/' + route, {
    method: body === undefined ? 'GET' : 'POST',
    credentials: 'include',
    headers: {
      ...authHeaders(),
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
    },
    body: JSON.stringify(body),
  });
  const data = await r.json();
  if (!r.ok) {
    if (r.status === 401 && route !== 'exchange') sessionExpired();
    throw Error(data.message || 'Chưa kết nối được với dịch vụ đăng nhập.');
  }
  return data;
}
export function storageFor(userId: string) {
  const prefix = 'user:' + userId + ':';
  return {
    getItem: (key: string) => AsyncStorage.getItem(prefix + key),
    setItem: (key: string, value: string) => AsyncStorage.setItem(prefix + key, value),
    getAllKeys: async () =>
      (await AsyncStorage.getAllKeys())
        .filter((k) => k.startsWith(prefix))
        .map((k) => k.slice(prefix.length)),
    multiGet: async (keys: string[]) =>
      (await AsyncStorage.multiGet(keys.map((k) => prefix + k))).map(
        ([k, v]) => [k.slice(prefix.length), v] as const,
      ),
  };
}
export type UserStorage = ReturnType<typeof storageFor>;
export const StorageContext = createContext<UserStorage | null>(null);
export function useUserStorage() {
  const value = useContext(StorageContext);
  if (!value) throw Error('Cần đăng nhập.');
  return value;
}
