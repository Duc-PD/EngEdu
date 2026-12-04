import { useEffect, useRef, useState } from 'react';
import {
  RecordingPresets,
  createAudioPlayer,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import * as Speech from 'expo-speech';
import { Platform } from 'react-native';
import { loadNarration } from './narration';
import type { NarrationStyle } from './openai';

let playback = 0;
let endSpeech: (() => void) | undefined;

function isFemaleVoice(voice: Speech.Voice) {
  // Expo exposes names and engine identifiers, but no standard gender field.
  const label = (voice.name + ' ' + voice.identifier).replace(/_/g, ' ');
  return /\b(female|woman|zira|hazel|susan|sonia|jenny|aria|samantha|ava|allison|serena|kate|karen|moira|tessa)\b/i.test(
    label,
  );
}

export async function stopSpeech() {
  playback++;
  endSpeech?.();
  endSpeech = undefined;
  if (Platform.OS !== 'web' || globalThis.speechSynthesis) await Speech.stop();
}

export async function say(
  text: string,
  {
    rate = 1,
    language = 'en-US',
    style,
    onStart,
    onEnd,
    onError,
  }: {
    rate?: number;
    language?: string;
    style?: NarrationStyle | 'grammar';
    onStart?: () => void;
    onEnd?: () => void;
    onError?: () => void;
  } = {},
) {
  const stopping = stopSpeech(),
    id = playback;
  const controller = new AbortController();
  let releaseAudio: (() => void) | undefined,
    player: ReturnType<typeof createAudioPlayer> | undefined;
  let subscription: { remove: () => void } | undefined;
  const clearPlayer = () => {
    subscription?.remove();
    subscription = undefined;
    player?.remove();
    player = undefined;
    releaseAudio?.();
    releaseAudio = undefined;
  };
  // Keep short replies in one utterance so contractions and sentence boundaries retain their prosody.
  const chunks: string[] = [];
  let paragraph = '';
  for (const word of text.trim().split(/\s+/)) {
    if (paragraph.length + word.length > Math.min(800, Speech.maxSpeechInputLength - 1)) {
      chunks.push(paragraph);
      paragraph = '';
    }
    paragraph += (paragraph ? ' ' : '') + word;
  }
  if (paragraph) chunks.push(paragraph);
  let index = 0;
  let finished = false;
  const finish = () => {
    if (!finished) {
      finished = true;
      controller.abort();
      clearPlayer();
      if (endSpeech === finish) endSpeech = undefined;
      onEnd?.();
    }
  };
  endSpeech = finish;
  try {
    await stopping;
  } catch (error) {
    finish();
    throw error;
  }
  if (finished) return;
  const failed = () => {
    if (finished) return;
    onError?.();
    finish();
  };
  let voice: string | undefined;
  const next = () => {
    if (playback !== id || index >= chunks.length) {
      finish();
      return;
    }
    Speech.speak(chunks[index++], {
      language,
      rate,
      pitch: style === 'grammar' ? 1.08 : 1,
      voice,
      onStart,
      onDone: next,
      onError: failed,
      onStopped: finish,
    });
  };
  const deviceVoice = async () => {
    if (Platform.OS === 'web' && !globalThis.speechSynthesis) {
      failed();
      return;
    }
    const voices = await Promise.race([
      Speech.getAvailableVoicesAsync().catch(() => []),
      new Promise<Speech.Voice[]>((resolve) => setTimeout(() => resolve([]), 450)),
    ]);
    const score = (v: Speech.Voice) =>
      Number(v.language.replace('_', '-').toLowerCase() === language.toLowerCase()) * 10 +
      Number(
        v.quality === Speech.VoiceQuality.Enhanced ||
          /natural|neural|premium|enhanced/i.test(v.name),
      ) *
        7;
    if (style === 'grammar' || (style === 'chat' && language === 'en-GB')) {
      const quality = (v: Speech.Voice) =>
        Number(style === 'grammar' && 'localService' in v && v.localService === true) * 4 +
        Number(/natural|neural|premium/i.test(v.name + ' ' + v.identifier)) * 2 +
        Number(v.quality === Speech.VoiceQuality.Enhanced);
      const accentVoices = voices.filter((v) =>
        (v.language.replace(/_/g, '-').toLowerCase() + '-').startsWith(language.toLowerCase() + '-'),
      );
      const candidates =
        style === 'grammar' && !accentVoices.length
          ? voices.filter((v) => /^en(?:[-_]|$)/i.test(v.language) && isFemaleVoice(v))
          : accentVoices;
      candidates.sort((a, b) => quality(b) - quality(a));
      const female = style === 'grammar' ? candidates.find(isFemaleVoice) : undefined;
      voice = (female ?? candidates[0])?.identifier;
    } else {
      voice = voices
        .filter((v) => /^en\b/i.test(v.language.replace('_', '-')))
        .sort((a, b) => score(b) - score(a))[0]?.identifier;
    }
    if (playback === id && !finished) next();
  };
  if (style && style !== 'grammar') {
    try {
      const audio = await loadNarration(text, language, style, controller.signal);
      if (finished || playback !== id) {
        audio.release();
        return;
      }
      releaseAudio = audio.release;
      await setAudioModeAsync({ playsInSilentMode: true });
      if (finished) return;
      player = createAudioPlayer(audio.source, { updateInterval: 100 });
      player.shouldCorrectPitch = true;
      player.setPlaybackRate(rate);
      subscription = player.addListener('playbackStatusUpdate', (status) => {
        if (finished) return;
        if (status.error) {
          clearPlayer();
          void deviceVoice().catch(failed);
          return;
        }
        if (status.didJustFinish) finish();
        else if (status.playing) onStart?.();
      });
      player.play();
      return;
    } catch {
      clearPlayer();
      if (finished) return;
    }
  }
  await deviceVoice().catch(failed);
}

export function useRecorder() {
  const finished = useRef<string | null>(null);
  const onFileReady = useRef<((uri: string | null) => void) | null>(null);
  const device = useAudioRecorder(RecordingPresets.HIGH_QUALITY, (status) => {
    if (status.isFinished || status.hasError) {
      finished.current = status.url;
      onFileReady.current?.(status.url);
    }
  });
  const recording = useRef(false);
  const mounted = useRef(true);
  const [active, setActive] = useState(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (recording.current) {
        recording.current = false;
        void device
          .stop()
          .catch(() => {})
          .finally(() => setAudioModeAsync({ allowsRecording: false }));
      }
    };
  }, [device]);
  async function start(deadline?: number) {
    await stopSpeech();
    const permission = await requestRecordingPermissionsAsync();
    if (!permission.granted)
      throw new Error('Hãy cho phép truy cập micro trong cài đặt để bắt đầu ghi âm.');
    if (!mounted.current) return;
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    try {
      finished.current = null;
      await device.prepareToRecordAsync();
      if (!mounted.current) {
        await device.stop();
        await setAudioModeAsync({ allowsRecording: false });
        return;
      }
      if (deadline && deadline <= Date.now()) {
        await device.stop();
        throw Error('Đã hết thời gian của phần này.');
      }
      device.record(deadline ? { forDuration: (deadline - Date.now()) / 1000 } : undefined);
      recording.current = true;
      setActive(true);
    } catch (error) {
      await setAudioModeAsync({ allowsRecording: false });
      throw error;
    }
  }
  async function stop() {
    if (!recording.current) return null;
    recording.current = false;
    try {
      if (device.getStatus().isRecording) {
        await device.stop();
        return device.uri;
      }
      if (Platform.OS !== 'web' || finished.current) return finished.current ?? device.uri;
      // MediaRecorder can hit its time limit before the final dataavailable event.
      return await new Promise<string | null>((resolve) => {
        const timer = setTimeout(() => {
          onFileReady.current = null;
          resolve(null);
        }, 4000);
        onFileReady.current = (uri) => {
          clearTimeout(timer);
          onFileReady.current = null;
          resolve(uri);
        };
      });
    } finally {
      if (mounted.current) setActive(false);
      await setAudioModeAsync({ allowsRecording: false });
    }
  }
  return { start, stop, active, recording };
}
export function releaseUri(uri: string) {
  if (Platform.OS === 'web' && uri.startsWith('blob:')) URL.revokeObjectURL(uri);
}
