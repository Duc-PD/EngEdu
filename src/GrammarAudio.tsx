import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Hourglass, Square, Volume2 } from 'lucide-react-native';
import { say, stopSpeech } from './services/voice';
import { Btn, IconBtn, Notice, s, T, useSettings } from './ui';

export function GrammarAudio({
  text,
  label,
  partOfSpeech,
  compact,
}: {
  text: string;
  label: string;
  partOfSpeech?: string;
  compact?: boolean;
}) {
  const { language, rate } = useSettings();
  const [status, setStatus] = useState<'idle' | 'loading' | 'playing'>('idle');
  const [error, setError] = useState('');
  const active = useRef(false);
  useEffect(() => {
    setStatus('idle');
    setError('');
    return () => {
      if (active.current) {
        active.current = false;
        void stopSpeech();
      }
    };
  }, [text, partOfSpeech, language, rate]);

  function press() {
    if (active.current) {
      void stopSpeech();
      return;
    }
    active.current = true;
    setStatus('loading');
    setError('');
    const fail = () => setError('Chưa phát được âm thanh. Hãy thử nghe lại.');
    void say(text, {
      language,
      rate,
      style: { kind: 'grammar', partOfSpeech },
      onStart: () => setStatus('playing'),
      onError: fail,
      onEnd: () => {
        if (!active.current) return;
        active.current = false;
        setStatus('idle');
      },
    }).catch(fail);
  }
  const icon = status === 'loading' ? Hourglass : status === 'playing' ? Square : Volume2;
  const action =
    status === 'loading' ? 'Hủy tải giọng đọc' : status === 'playing' ? 'Dừng đọc' : label;
  return (
    <View>
      {compact ? (
        <IconBtn icon={icon} label={action} active={status !== 'idle'} onPress={press} />
      ) : (
        <Btn small icon={icon} label={action} onPress={press} />
      )}
      {!!error && <Notice message={error} />}
    </View>
  );
}

export function SpokenExample({
  text,
  label = 'Nghe câu ví dụ',
}: {
  text: string;
  label?: string;
}) {
  return (
    <View style={s.row}>
      <T selectable size={14} style={{ flex: 1 }}>
        {text}
      </T>
      <GrammarAudio compact text={text} label={label} />
    </View>
  );
}
