import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { recordingFor } from '../data/recordings';
import { synthesizeSpeech } from './openai';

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

// The speech endpoint returns signed 16-bit mono PCM at 24 kHz.
function wave(chunks: ArrayBuffer[]) {
  const size = chunks.reduce((n, b) => n + b.byteLength, 0);
  const buffer = new ArrayBuffer(44 + size),
    bytes = new Uint8Array(buffer),
    view = new DataView(buffer);
  const tag = (offset: number, t: string) => {
    for (let i = 0; i < t.length; i++) bytes[offset + i] = t.charCodeAt(i);
  };
  tag(0, 'RIFF');
  view.setUint32(4, 36 + size, true);
  tag(8, 'WAVE');
  tag(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 24000, true);
  view.setUint32(28, 48000, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  tag(36, 'data');
  view.setUint32(40, size, true);
  let offset = 44;
  for (const chunk of chunks) {
    bytes.set(new Uint8Array(chunk), offset);
    offset += chunk.byteLength;
  }
  return buffer;
}
export async function loadNarration(
  text: string,
  language: string,
  lesson: boolean,
  signal: AbortSignal,
): Promise<Narration> {
  const bundled = recordingFor(text, language);
  if (bundled) return { source: bundled, release: () => {} };
  const key = JSON.stringify([text, language, lesson]);
  let audio = cache.get(key);
  if (!audio) {
    const chunks: ArrayBuffer[] = [];
    const cast = lesson
      ? [
          ...new Set(Array.from(text.matchAll(/^([A-Za-z][A-Za-z '-]{0,39}):/gm), (m) => m[1])),
        ].slice(0, 3)
      : [];
    for (const input of parts(text, cast)) {
      const data = await synthesizeSpeech(input, language, lesson, signal, cast);
      if (!data.byteLength || data.byteLength % 2) throw Error('Âm thanh chưa đầy đủ.');
      if (chunks.length) chunks.push(new ArrayBuffer(12000));
      chunks.push(data);
    }
    if (!chunks.length || signal.aborted) throw Error('Đã dừng phát.');
    audio = wave(chunks);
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
