import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { recordingFor } from '../data/recordings';
import { synthesizeSpeech, type NarrationStyle } from './openai';
import { wave } from './wave';

export type Narration = { source: number | string; release: () => void };
const cache = new Map<string, ArrayBuffer>();
const limitBytes = 16 * 1024 * 1024;
let fileId = 0;

function parts(text: string, cast: string[]) {
  const result: string[] = [];
  let chunk = '';
  let speakers = new Set<string>();
  for (const line of text.trim().split(/\r?\n/)) {
    const speaker = cast.find((name) => line.startsWith(name + ':'));
    const words = (speaker ? line.slice(speaker.length + 1) : line).trim().split(/\s+/);
    let turn = speaker ? speaker + ':' : '';
    for (const word of words) {
      if (turn.length + word.length > 3300) {
        if (chunk) result.push(chunk);
        result.push(turn);
        chunk = '';
        speakers.clear();
        turn = speaker ? speaker + ':' : '';
      }
      turn += (turn ? ' ' : '') + word;
    }
    if (
      chunk &&
      (chunk.length + turn.length > 3450 ||
        (speaker && !speakers.has(speaker) && speakers.size === 2))
    ) {
      result.push(chunk);
      chunk = '';
      speakers.clear();
    }
    if (speaker) speakers.add(speaker);
    chunk += (chunk ? '\n' : '') + turn;
  }
  if (chunk) result.push(chunk);
  return result;
}

export async function renderWave(
  text: string,
  language: string,
  style: NarrationStyle,
  signal: AbortSignal,
): Promise<ArrayBuffer> {
  const chunks: ArrayBuffer[] = [];
  const cast =
    style === 'listening'
      ? [
          ...new Set(Array.from(text.matchAll(/^([A-Za-z][A-Za-z '-]{0,39}):/gm), (m) => m[1])),
        ].slice(0, 3)
      : [];
  for (const input of parts(text, cast)) {
    const data = await synthesizeSpeech(input, language, style, signal, cast);
    if (!data.byteLength || data.byteLength % 2) throw Error('Âm thanh chưa đầy đủ.');
    if (
      style === 'listening' &&
      (data.byteLength < (48000 * input.trim().split(/\s+/).length) / 10 ||
        !new Int16Array(data).some((sample) => Math.abs(sample) > 32))
    ) {
      throw Error('Bản đọc quá ngắn hoặc chỉ có khoảng lặng. Hãy thử tạo lại audio.');
    }
    if (chunks.length) chunks.push(new ArrayBuffer(12000));
    chunks.push(data);
  }
  if (!chunks.length || signal.aborted) throw Error('Đã dừng phát.');
  return wave(chunks);
}

export async function loadNarration(
  text: string,
  language: string,
  style: NarrationStyle,
  signal: AbortSignal,
): Promise<Narration> {
  const bundled = typeof style === 'string' && recordingFor(text, language);
  if (bundled) return { source: bundled, release: () => {} };
  const key = JSON.stringify([text, language, style]);
  let audio = cache.get(key);
  if (!audio) {
    audio = await renderWave(text, language, style, signal);
    if (audio.byteLength <= limitBytes) {
      let used = audio.byteLength;
      for (const b of cache.values()) used += b.byteLength;
      for (const [old, b] of cache) {
        if (used <= limitBytes && cache.size < 8) break;
        cache.delete(old);
        used -= b.byteLength;
      }
      cache.set(key, audio);
    }
  }
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([audio], { type: 'audio/wav' }));
    return { source: url, release: () => URL.revokeObjectURL(url) };
  }
  const file = new File(Paths.cache, 'engedu-voice-' + Date.now() + '-' + ++fileId + '.wav');
  file.create();
  try {
    file.write(new Uint8Array(audio));
  } catch (e) {
    file.delete();
    throw e;
  }
  return {
    source: file.uri,
    release: () => {
      if (file.exists) file.delete();
    },
  };
}
