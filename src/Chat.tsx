import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import {
  ArrowUp,
  ArrowUpRight,
  AudioLines,
  Check,
  ChevronRight,
  Keyboard,
  Languages,
  Lightbulb,
  MessageCircle,
  Mic,
  Square,
  Volume2,
  Waves,
  X,
} from 'lucide-react-native';
import { Echo, TopicArt, type VoiceState } from './Art';
import { Btn, c, Field, Heading, IconBtn, Notice, s, T, useSettings } from './ui';
import { chatTurn, errorText, type ChatTurn, type Hearing } from './services/openai';
import { releaseUri, say, stopSpeech, useRecorder } from './services/voice';

const topics = [
  {
    name: 'Đời sống hằng ngày',
    en: 'Daily life',
    bg: '#FFF1DC',
    edge: '#EBD9B9',
    opening: "Hi there! I'm Echo, your English tutor. How's your day going?",
    vi: 'Chào bạn! Mình là Echo, gia sư tiếng Anh của bạn. Hôm nay bạn thế nào?',
    hints: ["It's been a busy day.", 'I had a lovely morning.'],
  },
  {
    name: 'Du lịch & khám phá',
    en: 'Travel',
    bg: '#E8F2FB',
    edge: '#CADFED',
    opening: "Let's talk about travel! Where would you love to go next, and why?",
    vi: 'Cùng nói về du lịch nhé! Bạn muốn đi đâu tiếp theo, và vì sao?',
    hints: ["I'd love to visit Japan.", 'I enjoy exploring new cities.'],
  },
  {
    name: 'Công việc & sự nghiệp',
    en: 'Work',
    bg: '#F2EBF7',
    edge: '#DFD1E9',
    opening: "Let's practice workplace English. What does a typical day at work look like for you?",
    vi: 'Cùng luyện tiếng Anh công sở nhé. Một ngày làm việc thông thường của bạn diễn ra thế nào?',
    hints: ['I usually start with a meeting.', 'I work with a small team.'],
  },
];
type Message = {
  id: number;
  text: string;
  role: 'user' | 'assistant';
  vi?: string;
  tip?: string | null;
  hearing?: Hearing;
  fragment?: string;
};
const greet = (i: number): Message => ({
  id: 0,
  text: topics[i].opening,
  role: 'assistant',
  vi: topics[i].vi,
});
const stateText = {
  idle: 'Sẵn sàng trò chuyện',
  listening: 'Đang lắng nghe bạn',
  thinking: 'AI đang suy nghĩ câu trả lời',
  speaking: 'Echo đang nói',
};
export default function Chat({ visible }: { visible: boolean }) {
  const { width } = useWindowDimensions();
  const wide = width >= 810;
  const [topic, setTopic] = useState(0);
  const [threads, setThreads] = useState<Message[][]>(() => topics.map((_, i) => [greet(i)]));
  const messages = threads[topic];
  const [state, setState] = useState<VoiceState>('idle');
  const [translated, setTranslated] = useState<number[]>([]);
  const [keyboard, setKeyboard] = useState(false);
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [failed, setFailed] = useState('');
  const [dots, setDots] = useState('');
  const [recordUri, setRecordUri] = useState('');
  const [starting, setStarting] = useState(false);
  const recorder = useRecorder();
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const lock = useRef(false);
  const generation = useRef(0);
  const visibleRef = useRef(visible);
  visibleRef.current = visible;
  const serial = useRef(1);
  const settings = useSettings();
  useEffect(() => {
    if (state !== 'thinking') return;
    const timer = setInterval(() => setDots((v) => (v.length === 3 ? '' : v + '.')), 420);
    return () => clearInterval(timer);
  }, [state]);
  useEffect(() => {
    if (!visible) {
      void stopSpeech();
      if (recorder.recording.current)
        void recorder
          .stop()
          .then((uri) => {
            if (uri) setRecordUri(uri);
            setState('idle');
          })
          .catch((e) => setError(errorText(e)));
    }
  }, [visible]);
  function add(message: Message) {
    setThreads((old) => old.map((arr, i) => (i === topic ? [...arr, message] : arr)));
  }
  async function play(text: string) {
    const gen = generation.current;
    try {
      await say(text, {
        rate: settings.rate,
        language: settings.language,
        style: 'chat',
        onEnd: () => {
          if (gen === generation.current) setState('idle');
        },
        onStart: () => {
          if (gen === generation.current && visibleRef.current) setState('speaking');
        },
      });
    } catch (e) {
      setState('idle');
      setError(errorText(e));
    }
  }
  function context(history: Message[]) {
    return {
      topic: topics[topic].en,
      history: history.slice(-14).map((m) => ({
        role: m.role,
        content: m.text,
        hearing: m.hearing,
        fragment: m.fragment,
      })),
    };
  }
  function answer(res: ChatTurn) {
    add({
      id: serial.current++,
      role: 'assistant',
      text: res.reply_en,
      vi: res.translation_vi,
      tip: res.hearing === 'clear' ? res.grammar_tip : null,
      hearing: res.hearing,
      fragment: res.hearing === 'partial' ? res.transcript : undefined,
    });
    setFailed('');
    setState('idle');
    if (settings.autoSpeak && visibleRef.current) void play(res.reply_en);
  }
  async function send(text: string, retry = false) {
    const value = text.trim();
    if (!value || lock.current || state === 'listening') return;
    lock.current = true;
    const gen = generation.current;
    setError('');
    try {
      await stopSpeech();
      setState('thinking');
      setFailed('');
      if (recordUri) {
        releaseUri(recordUri);
        setRecordUri('');
      }
      if (!retry) {
        add({ id: serial.current++, role: 'user', text: value });
        setInput('');
      }
      const turn = await chatTurn(context(retry ? messages.slice(0, -1) : messages), {
        text: value,
      });
      if (gen === generation.current) answer(turn);
    } catch (e) {
      if (gen === generation.current) {
        setError(errorText(e));
        setFailed(value);
        setState('idle');
      }
    } finally {
      if (gen === generation.current) lock.current = false;
    }
  }
  async function listen(uri: string, gen: number) {
    setRecordUri(uri);
    const turn = await chatTurn(context(messages), { uri });
    if (gen !== generation.current) return;
    releaseUri(uri);
    setRecordUri('');
    if (turn.hearing === 'clear')
      add({ id: serial.current++, role: 'user', text: turn.transcript });
    answer(turn);
  }
  async function mic(retry = false) {
    if (lock.current) return;
    lock.current = true;
    const gen = generation.current;
    setError('');
    setFailed('');
    setStarting(true);
    try {
      if (recorder.active || retry) {
        setState('thinking');
        const uri = retry ? recordUri : await recorder.stop();
        if (!uri) throw Error('Chưa có bản ghi. Vui lòng thử lại.');
        await listen(uri, gen);
      } else {
        if (recordUri) {
          releaseUri(recordUri);
          setRecordUri('');
        }
        await recorder.start();
        if (gen !== generation.current || !visibleRef.current) {
          const uri = await recorder.stop();
          if (uri) releaseUri(uri);
          return;
        }
        setState('listening');
      }
    } catch (e) {
      if (gen === generation.current) {
        setState('idle');
        setError(errorText(e));
      }
    } finally {
      setStarting(false);
      if (gen === generation.current) lock.current = false;
    }
  }
  const busy = state === 'thinking' || state === 'listening' || starting;
  const controls = (
    <View style={{ alignItems: 'center', gap: 6, paddingVertical: wide ? 12 : 8 }}>
      <View style={[s.row, { gap: 19 }]}>
        <View style={{ width: 42, alignItems: 'center' }}>
          <AudioLines size={22} color={state === 'listening' ? c.teal : '#A0B6AE'} />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={recorder.active ? 'Gửi bản ghi' : 'Bắt đầu ghi âm'}
          disabled={state === 'thinking' || starting}
          onPress={() => void mic()}
          style={({ pressed }) => ({
            padding: 5,
            borderRadius: 40,
            backgroundColor: recorder.active ? '#FFE1DC' : '#DCEEE8',
            opacity: pressed ? 0.75 : 1,
          })}
        >
          <View
            style={{
              width: 56,
              height: 56,
              borderRadius: 30,
              backgroundColor: recorder.active ? '#B95946' : c.teal,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {recorder.active ? (
              <Square size={22} color="white" fill="white" />
            ) : (
              <Mic size={26} strokeWidth={1.9} color="white" />
            )}
          </View>
        </Pressable>
        <IconBtn
          icon={keyboard ? X : Keyboard}
          label={keyboard ? 'Đóng bàn phím' : 'Nhập bằng bàn phím'}
          disabled={busy}
          active={keyboard}
          onPress={() => setKeyboard(!keyboard)}
        />
      </View>
      <T size={12} weight="medium" color={c.muted}>
        {recorder.active
          ? 'Chạm để gửi bản ghi'
          : ['partial', 'unclear'].includes(messages[messages.length - 1]?.hearing ?? '')
            ? 'Chạm micro để nói lại'
            : 'Chạm micro để nói'}
      </T>
    </View>
  );
  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          alignItems: 'center',
          paddingHorizontal: wide ? 32 : 16,
          paddingTop: wide ? 28 : 18,
          paddingBottom: wide ? 30 : 18,
        }}
      >
        <View style={{ gap: 22, width: '100%', maxWidth: 1116 }}>
          <Heading
            title="Trò chuyện với AI"
            subtitle="Luyện nói tiếng Anh cùng Echo, gia sư AI của bạn."
          />
          <View style={{ flexDirection: wide ? 'row' : 'column', gap: 16 }}>
            <View
              style={[
                s.card,
                { padding: 0, gap: 0, overflow: 'hidden', ...(wide ? { flex: 0.88 } : {}) },
              ]}
            >
              <View
                style={[
                  s.row,
                  { paddingHorizontal: 18, paddingVertical: 13, justifyContent: 'space-between' },
                ]}
              >
                <View style={s.row}>
                  <Waves color={c.teal} size={19} />
                  <T weight="strong" size={15}>
                    Phòng luyện nói
                  </T>
                </View>
                <View
                  style={[
                    s.row,
                    {
                      backgroundColor: '#EFF8F2',
                      borderRadius: 20,
                      paddingHorizontal: 9,
                      paddingVertical: 3,
                      gap: 5,
                    },
                  ]}
                >
                  <View
                    style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#53A778' }}
                  />
                  <T size={11} weight="medium" color="#397755">
                    {state === 'idle' ? 'Sẵn sàng' : 'Đang hoạt động'}
                  </T>
                </View>
              </View>
              <View
                style={{
                  backgroundColor: '#E8F5EC',
                  alignItems: 'center',
                  borderTopWidth: 1,
                  borderBottomWidth: 1,
                  borderColor: '#D9E9DD',
                  paddingBottom: 12,
                }}
              >
                <View style={{ height: wide ? 180 : 135, width: '100%' }}>
                  <Echo state={state} />
                </View>
                <T size={23} weight="strong" style={{ letterSpacing: -0.8 }}>
                  Echo
                </T>
                <T size={12} color="#477061">
                  {stateText[state]}
                  {state === 'thinking' ? dots : ''}
                </T>
              </View>
              {wide && controls}
            </View>
            <View style={[s.card, { padding: 0, gap: 0, ...(wide ? { flex: 1.25 } : {}) }]}>
              <View
                style={[
                  s.row,
                  {
                    justifyContent: 'space-between',
                    paddingHorizontal: 20,
                    paddingVertical: 13,
                    borderBottomWidth: 1,
                    borderColor: c.border,
                  },
                ]}
              >
                <View style={s.row}>
                  <MessageCircle size={19} color={c.teal} />
                  <T weight="strong">Hội thoại</T>
                </View>
                <T size={11} color={c.soft}>
                  {messages.length} tin nhắn
                </T>
              </View>
              <ScrollView
                ref={list}
                onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
                nestedScrollEnabled
                style={{ height: wide ? 180 : 155, flexGrow: wide ? 1 : 0 }}
                contentContainerStyle={{ gap: 13, padding: 17 }}
              >
                {messages.map((m) => (
                  <View
                    key={m.id}
                    style={{ alignItems: m.role === 'user' ? 'flex-end' : 'flex-start', gap: 4 }}
                  >
                    <View style={[s.row, { alignItems: 'flex-start', gap: 8, maxWidth: '97%' }]}>
                      {m.role === 'assistant' && (
                        <View
                          style={{
                            width: 33,
                            height: 33,
                            borderRadius: 11,
                            backgroundColor: '#E8F4EB',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Echo small />
                        </View>
                      )}
                      <View style={{ flexShrink: 1, gap: 5 }}>
                        <T size={11} weight="strong" color={c.soft}>
                          {m.role === 'user' ? 'Bạn' : 'Echo'}
                        </T>
                        <View
                          style={{
                            backgroundColor: m.role === 'user' ? '#DEF1EC' : '#F2F6F5',
                            borderRadius: 14,
                            borderTopLeftRadius: m.role === 'assistant' ? 3 : 14,
                            paddingHorizontal: 14,
                            paddingVertical: 10,
                          }}
                        >
                          <T size={15}>{m.text}</T>
                          {!!m.fragment && (
                            <T size={12} color={c.muted} style={{ marginTop: 5 }}>
                              Phần Echo nghe rõ: {m.fragment}
                            </T>
                          )}
                          {translated.includes(m.id) && m.vi && (
                            <T size={13} color={c.muted} style={{ marginTop: 7 }}>
                              {m.vi}
                            </T>
                          )}
                        </View>
                        {m.role === 'assistant' && (
                          <View style={s.row}>
                            <Action
                              icon={Volume2}
                              label="Nghe lại"
                              disabled={busy}
                              fn={() => void play(m.text)}
                            />
                            <Action
                              icon={Languages}
                              label={translated.includes(m.id) ? 'Ẩn dịch' : 'Dịch'}
                              fn={() =>
                                setTranslated((v) =>
                                  v.includes(m.id) ? v.filter((k) => k !== m.id) : [...v, m.id],
                                )
                              }
                            />
                          </View>
                        )}
                        {!!m.tip && (
                          <View
                            style={[
                              s.row,
                              {
                                backgroundColor: '#FFF5DF',
                                borderRadius: 9,
                                padding: 8,
                                alignItems: 'flex-start',
                              },
                            ]}
                          >
                            <Lightbulb size={15} color="#92702F" />
                            <T size={12} style={{ flex: 1 }}>
                              {m.tip}
                            </T>
                          </View>
                        )}
                      </View>
                    </View>
                  </View>
                ))}
              </ScrollView>
              <View style={{ paddingHorizontal: 18, paddingBottom: 15, gap: 8 }}>
                {error.length > 0 && <Notice message={error} />}
                {!!failed && (
                  <Btn
                    small
                    label="Gửi lại tin nhắn"
                    onPress={() => void send(failed, true)}
                    disabled={busy}
                  />
                )}
                {!!recordUri && !busy && (
                  <Btn
                    small
                    label="Gửi lại bản ghi"
                    onPress={() => void mic(true)}
                    disabled={busy}
                  />
                )}
                {keyboard ? (
                  <View style={s.row}>
                    <Field
                      autoFocus
                      value={input}
                      onChangeText={setInput}
                      placeholder="Viết bằng tiếng Anh…"
                      onSubmitEditing={() => void send(input)}
                      returnKeyType="send"
                      style={{ flex: 1 }}
                    />
                    <IconBtn
                      icon={ArrowUp}
                      label="Gửi tin nhắn"
                      disabled={busy || !input.trim()}
                      onPress={() => void send(input)}
                    />
                  </View>
                ) : (
                  messages.length === 1 && (
                    <>
                      <View style={s.row}>
                        <Lightbulb size={14} color="#9B7939" />
                        <T size={12} color={c.muted} weight="medium">
                          Gợi ý trả lời
                        </T>
                      </View>
                      <View style={s.wrap}>
                        {topics[topic].hints.map((h) => (
                          <Pressable
                            key={h}
                            disabled={busy}
                            onPress={() => {
                              setInput(h);
                              setKeyboard(true);
                            }}
                            style={[
                              s.row,
                              {
                                paddingHorizontal: 10,
                                paddingVertical: 6,
                                borderWidth: 1,
                                borderColor: c.border,
                                borderRadius: 10,
                                gap: 4,
                              },
                            ]}
                          >
                            <T size={12}>{h}</T>
                            <ArrowUpRight size={13} color={c.soft} />
                          </Pressable>
                        ))}
                      </View>
                    </>
                  )
                )}
              </View>
            </View>
          </View>
          <View style={{ gap: 12 }}>
            <T accessibilityRole="header" size={19} weight="strong" style={{ letterSpacing: -0.5 }}>
              Chủ đề hội thoại
            </T>
            <View style={{ flexDirection: wide ? 'row' : 'column', gap: 12 }}>
              {topics.map((x, i) => (
                <Pressable
                  key={x.en}
                  disabled={busy}
                  accessibilityRole="button"
                  accessibilityState={{ selected: i === topic }}
                  onPress={() => {
                    if (i === topic) return;
                    generation.current++;
                    void stopSpeech();
                    setTopic(i);
                    setState('idle');
                    setInput('');
                    setFailed('');
                    setError('');
                    setTranslated([]);
                    if (recordUri) releaseUri(recordUri);
                    setRecordUri('');
                  }}
                  style={({ pressed }) => [
                    s.row,
                    {
                      flex: wide ? 1 : undefined,
                      backgroundColor: x.bg,
                      borderColor: x.edge,
                      borderWidth: 1,
                      borderRadius: 16,
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      gap: 7,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                >
                  <TopicArt index={i} />
                  <View style={{ flex: 1, gap: 1 }}>
                    <T size={15} weight="strong">
                      {x.name}
                    </T>
                    <T size={12} color={c.muted}>
                      {x.en}
                    </T>
                  </View>
                  {i === topic ? (
                    <Check size={16} color={c.teal} />
                  ) : (
                    <ChevronRight size={16} color={c.muted} />
                  )}
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      </ScrollView>
      {!wide && (
        <View style={{ backgroundColor: 'white', borderTopWidth: 1, borderColor: c.border }}>
          {controls}
        </View>
      )}
    </View>
  );
}
function Action({
  icon: Icon,
  label,
  fn,
  disabled,
}: {
  icon: typeof Volume2;
  label: string;
  fn: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={fn}
      style={[s.row, { gap: 4, paddingHorizontal: 3, paddingVertical: 5 }]}
    >
      <Icon size={14} color={c.muted} />
      <T size={11} color={c.muted}>
        {label}
      </T>
    </Pressable>
  );
}
