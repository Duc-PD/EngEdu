import React, { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Pause, Play, RotateCcw, RotateCw, Volume2, VolumeX } from 'lucide-react-native';
import { useAudioPlayer, useAudioPlayerStatus, setAudioModeAsync } from 'expo-audio';
import { recordingFor } from '../data/recordings';
import { loadNarration, type Narration } from '../services/narration';
import { say, stopSpeech } from '../services/voice';
import { errorText } from '../services/openai';
import { readClip } from '../services/examAudio';
import { c, IconBtn, Notice, s, T, useSettings } from '../ui';
const time = (n: number) => Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0');
export default function ListeningPlayer({
  text,
  exam,
  sourceUri,
}: {
  text: string;
  exam: boolean;
  sourceUri?: string;
}) {
  const prefs = useSettings();
  const [storedUri, setStoredUri] = useState('');
  const stored = sourceUri?.startsWith('clip:');
  const sample = stored ? storedUri : sourceUri || recordingFor(text, prefs.language);
  const player = useAudioPlayer(sample || null, { updateInterval: 200 }),
    status = useAudioPlayerStatus(player);
  const [rate, setRate] = useState(1),
    [muted, setMuted] = useState(false),
    [loading, setLoading] = useState(false),
    [width, setWidth] = useState(1);
  const [fallback, setFallback] = useState(false),
    [devicePlaying, setDevicePlaying] = useState(false),
    [error, setError] = useState('');
  const clip = useRef<Narration | null>(null),
    controller = useRef<AbortController | null>(null),
    mounted = useRef(true);
  useEffect(() => {
    if (!stored || !sourceUri) return;
    let active = true,
      url = '';
    readClip(sourceUri)
      .then((uri) => {
        if (active) {
          url = uri;
          setStoredUri(uri);
        } else URL.revokeObjectURL(uri);
      })
      .catch((e) => {
        if (active) setError(errorText(e));
      });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [sourceUri, stored]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      controller.current?.abort();
      clip.current?.release();
      void stopSpeech();
    };
  }, []);
  useEffect(() => {
    player.shouldCorrectPitch = true;
    player.setPlaybackRate(rate);
    player.muted = muted;
  }, [rate, muted, player, status.isLoaded]);
  async function playDevice() {
    if (devicePlaying) {
      await stopSpeech();
      setDevicePlaying(false);
      return;
    }
    setDevicePlaying(true);
    try {
      await say(text, {
        rate,
        language: prefs.language,
        onEnd: () => {
          if (mounted.current) setDevicePlaying(false);
        },
      });
    } catch (e) {
      if (mounted.current) {
        setDevicePlaying(false);
        setError(errorText(e));
      }
    }
  }
  async function toggle() {
    if (loading) return;
    if (fallback) {
      await playDevice();
      return;
    }
    if (status.playing) {
      player.pause();
      return;
    }
    setError('');
    setLoading(true);
    try {
      if (!sample && !clip.current) {
        controller.current = new AbortController();
        const audio = await loadNarration(
          text,
          prefs.language,
          'listening',
          controller.current.signal,
        );
        if (!mounted.current) {
          audio.release();
          return;
        }
        clip.current = audio;
        player.replace(audio.source);
      }
      await stopSpeech();
      await setAudioModeAsync({ playsInSilentMode: true });
      if (!mounted.current) return;
      if (status.duration > 0 && status.currentTime >= status.duration - 0.1)
        await player.seekTo(0);
      player.play();
    } catch (e) {
      if (mounted.current) {
        if (sourceUri) {
          setError('Không phát được bản thu. Hãy mở lại bài nghe.');
          return;
        }
        setFallback(true);
        setError('Đang dùng giọng đọc trên thiết bị.');
        await playDevice();
      }
    } finally {
      if (mounted.current) setLoading(false);
    }
  }
  const duration = Number.isFinite(status.duration) ? status.duration : 0,
    position = status.currentTime || 0,
    playing = fallback ? devicePlaying : status.playing;
  const seek = (t: number) => {
    if (!fallback && duration > 0) void player.seekTo(Math.max(0, Math.min(duration, t)));
  };
  return (
    <View
      style={{
        backgroundColor: '#F7FBF9',
        borderTopWidth: 1,
        borderColor: c.border,
        padding: 13,
        gap: 6,
      }}
    >
      {!fallback && (
        <Pressable
          accessibilityRole="adjustable"
          accessibilityLabel="Vị trí bài nghe"
          accessibilityValue={{ min: 0, max: Math.ceil(duration), now: Math.floor(position) }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) =>
            seek(position + (e.nativeEvent.actionName === 'increment' ? 5 : -5))
          }
          disabled={!duration}
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          onPress={(e) => seek((e.nativeEvent.locationX * duration) / width)}
          style={{ height: 18, justifyContent: 'center' }}
        >
          <View
            pointerEvents="none"
            style={{ height: 4, borderRadius: 4, backgroundColor: '#DCE7E1' }}
          >
            <View
              style={{
                height: 4,
                width: ((duration ? Math.min(100, (position / duration) * 100) : 0) +
                  '%') as `${number}%`,
                backgroundColor: c.teal,
                borderRadius: 4,
              }}
            />
          </View>
        </Pressable>
      )}
      <View style={[s.wrap, { justifyContent: 'space-between' }]}>
        <T size={12} color={c.muted}>
          {loading
            ? 'Đang chuẩn bị…'
            : fallback
              ? 'Giọng thiết bị'
              : time(position) + ' / ' + time(duration)}
        </T>
        <View style={s.row}>
          {!fallback && (
            <IconBtn
              icon={RotateCcw}
              label="Lùi 5 giây"
              disabled={!duration}
              onPress={() => seek(position - 5)}
            />
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={playing ? 'Tạm dừng bài nghe' : 'Nghe bài'}
            disabled={loading || (!!stored && !storedUri)}
            onPress={() => void toggle()}
            style={{
              width: 42,
              height: 42,
              borderRadius: 21,
              backgroundColor: c.teal,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {playing ? (
              <Pause size={18} fill="white" color="white" />
            ) : (
              <Play size={18} fill="white" color="white" />
            )}
          </Pressable>
          {!fallback && (
            <IconBtn
              icon={RotateCw}
              label="Tiến 5 giây"
              disabled={!duration}
              onPress={() => seek(position + 5)}
            />
          )}
        </View>
        <View style={s.row}>
          {!fallback && (
            <IconBtn
              icon={muted ? VolumeX : Volume2}
              label={muted ? 'Bật âm' : 'Tắt âm'}
              onPress={() => setMuted(!muted)}
            />
          )}
          {!exam && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={'Tốc độ ' + rate + 'x'}
              onPress={() => {
                if (devicePlaying) void stopSpeech();
                setRate(rate === 1 ? 1.2 : rate === 1.2 ? 0.8 : 1);
              }}
              style={{ paddingHorizontal: 9, paddingVertical: 8 }}
            >
              <T size={13} weight="strong">
                {rate.toFixed(1)}×
              </T>
            </Pressable>
          )}
        </View>
      </View>
      <Notice
        message={status.error && !fallback ? 'Không phát được âm thanh. ' + status.error : error}
      />
    </View>
  );
}
