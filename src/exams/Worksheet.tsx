import React, { useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useUserStorage } from '../services/account';
import { BookOpen, Check, Headphones, Highlighter, NotebookPen } from 'lucide-react-native';
import { photos, type Block } from '../data/practice';
import { Btn, c, Field, s, Segments, T } from '../ui';
import { correct } from './engine';
import ListeningPlayer from './ListeningPlayer';

type Props = {
  block: Block;
  prefix: string;
  first?: number;
  answers: Record<string, string>;
  change: (id: string, value: string) => void;
  listening?: boolean;
  exam?: boolean;
  locked?: boolean;
  review?: boolean;
  sessionId?: string;
};
const paper = '#FFFCF7',
  line = '#DCDDD5',
  green = '#236C4A';
function Badge({ n }: { n: number }) {
  return (
    <View style={w.badge}>
      <T size={12} weight="strong" color={green}>
        {n}
      </T>
    </View>
  );
}
function Radio({ active }: { active: boolean }) {
  return (
    <View style={[w.radio, active && { borderColor: c.teal }]}>
      {active && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.teal }} />}
    </View>
  );
}
export default function Worksheet(props: Props) {
  if (props.listening && props.block.part === 'Part 2') return <ResponseSheet {...props} />;
  return <StandardWorksheet {...props} />;
}

function ResponseSheet({
  block,
  prefix,
  first = 1,
  answers,
  change,
  exam = false,
  locked,
  review,
}: Props) {
  return (
    <View style={w.shell}>
      <ListeningPlayer text={block.material} exam={exam} sourceUri={block.audioRef} />
      <View style={w.content}>
        {block.questions.map((q, i) => {
          const id = prefix + '.' + i;
          const number = first + i;
          const selected = answers[id] ?? '';
          return (
            <View key={id} style={{ gap: 4 }}>
              <View style={s.row}>
                <Badge n={number} />
                {q.options.slice(0, 3).map((value, j) => {
                  const letter = String.fromCharCode(65 + j);
                  return (
                    <Pressable
                      key={letter}
                      accessibilityRole="radio"
                      accessibilityLabel={'Câu ' + number + ' · ' + letter}
                      accessibilityState={{ checked: selected === value, disabled: locked }}
                      disabled={locked}
                      onPress={() => change(id, value)}
                      style={[s.row, { padding: 10 }]}
                    >
                      <Radio active={selected === value} />
                      <T>{letter}</T>
                    </Pressable>
                  );
                })}
              </View>
              {review && (
                <T size={13} color={correct(selected, q.answer) ? c.teal : '#905A23'}>
                  {correct(selected, q.answer) ? 'Chính xác. ' : 'Đáp án: ' + q.answer + '. '}
                  {q.explanation}
                </T>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}

function StandardWorksheet({
  block,
  prefix,
  first = 1,
  answers,
  change,
  listening = false,
  exam = false,
  locked = false,
  review = false,
  sessionId = 'practice',
}: Props) {
  const storage = useUserStorage();
  const { width, height } = useWindowDimensions(),
    wide = width >= 830;
  const [pane, setPane] = useState('Bài đọc'),
    [script, setScript] = useState(false),
    [highlight, setHighlight] = useState(false),
    [noting, setNoting] = useState(false),
    [active, setActive] = useState(0);
  const [annotation, setAnnotation] = useState<{ note: string; marks: string[] }>({
      note: '',
      marks: [],
    }),
    [loaded, setLoaded] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null),
    offsets = useRef<Record<number, number>>({});
  const key =
    'engedu:notes:' + sessionId + ':' + prefix + ':' + block.title + ':' + block.material.length;
  useEffect(() => {
    let live = true;
    storage
      .getItem(key)
      .then((raw) => {
        if (live && raw) {
          const v = JSON.parse(raw);
          if (typeof v.note === 'string' && Array.isArray(v.marks)) setAnnotation(v);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (live) setLoaded(true);
      });
    return () => {
      live = false;
    };
  }, [key]);
  useEffect(() => {
    if (loaded) void storage.setItem(key, JSON.stringify(annotation)).catch(() => {});
  }, [annotation, key, loaded]);
  useEffect(() => {
    if (exam) return;
    const start = Date.now();
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [exam]);
  const mark = (id: string) => {
    if (highlight && loaded)
      setAnnotation((v) => ({
        ...v,
        marks: v.marks.includes(id) ? v.marks.filter((x) => x !== id) : [...v.marks, id],
      }));
  };
  const marked = (id: string) => (annotation.marks.includes(id) ? '#FFF1A8' : undefined);
  const last = first + block.questions.length - 1;
  const selected = (j: number) => answers[prefix + '.' + j] || '';
  const update = (j: number, value: string) => {
    if (!locked) {
      change(prefix + '.' + j, value);
      setActive(j);
    }
  };
  const goto = (i: number) => {
    setActive(i);
    setPane('Câu hỏi');
    requestAnimationFrame(() =>
      scroll.current?.scrollTo({ y: Math.max(0, (offsets.current[i] || 0) - 5), animated: true }),
    );
  };
  const photo =
    block.photo == null ? null : (
      <Image
        accessibilityLabel="Ảnh cho câu hỏi"
        source={photos[block.photo].image}
        resizeMode="contain"
        style={{ height: 165, width: '100%', borderRadius: 8, backgroundColor: '#F1F1EB' }}
      />
    );
  const range = (a: number, b: number) => (a === b ? 'Question ' + a : 'Questions ' + a + '–' + b);
  const matrix = (j: number) => {
    const q = block.questions[j];
    return (
      !listening &&
      q.kind === 'choice' &&
      ((block.part.includes('Matching') &&
        (!q.instruction || /match|heading|paragraph/i.test(q.instruction))) ||
        (q.options.every((x) => /^[A-H]$|^(true|false|not given)$/i.test(x)) &&
          !/^Part [5-7]$/.test(block.part)))
    );
  };
  const groupKey = (j: number) => {
    const q = block.questions[j];
    return JSON.stringify([matrix(j) ? q.options : q.kind, q.instruction || '']);
  };
  const totalAnswered = block.questions.filter((_, i) => selected(i).trim()).length;
  const passage = (
    <ScrollView nestedScrollEnabled style={{ flex: 1 }} contentContainerStyle={w.content}>
      {photo}
      <T size={21} weight="strong" style={{ letterSpacing: -0.4 }}>
        {block.title}
      </T>
      {block.material.split(/\n+/).map((p, i) => (
        <T
          key={i}
          selectable={!highlight}
          onPress={highlight ? () => mark('p' + i) : undefined}
          size={16}
          style={{ lineHeight: 26, backgroundColor: marked('p' + i) }}
        >
          {p}
        </T>
      ))}
    </ScrollView>
  );
  return (
    <View style={w.shell}>
      <View style={[s.wrap, w.tools]}>
        <View style={[s.row, { flexGrow: 1 }]}>
          {listening ? (
            <Headphones size={18} color={green} />
          ) : (
            <BookOpen size={18} color={green} />
          )}
          <T weight="strong" size={14}>
            {block.part}
          </T>
          {!exam && (
            <T size={12} color={c.soft}>
              {String(Math.floor(elapsed / 60)).padStart(2, '0')}:
              {String(elapsed % 60).padStart(2, '0')}
            </T>
          )}
        </View>
        <Btn
          small
          icon={Highlighter}
          label={highlight ? 'Đang tô sáng' : 'Tô sáng'}
          disabled={!loaded}
          variant={highlight ? 'soft' : 'neutral'}
          onPress={() => setHighlight(!highlight)}
        />
        <Btn
          small
          icon={NotebookPen}
          label="Ghi chú"
          variant={noting ? 'soft' : 'neutral'}
          onPress={() => setNoting(!noting)}
        />
      </View>
      {highlight && (
        <T size={12} color={green} style={w.strip}>
          Chạm vào đoạn văn hoặc câu hỏi để tô hoặc bỏ màu.
        </T>
      )}
      {noting && (
        <Field
          multiline
          editable={loaded}
          accessibilityLabel="Ghi chú của bạn"
          value={annotation.note}
          onChangeText={(note) => setAnnotation((v) => ({ ...v, note }))}
          placeholder="Ghi chú của bạn…"
          style={{ margin: 10, minHeight: 60 }}
        />
      )}
      {!wide && !listening && (
        <View style={w.strip}>
          <Segments items={['Bài đọc', 'Câu hỏi']} value={pane} onChange={setPane} />
        </View>
      )}
      <View
        style={{
          flexDirection: wide ? 'row' : 'column',
          height: Math.max(300, Math.min(height * (wide ? 0.56 : 0.53), 580)),
        }}
      >
        {!listening && (wide || pane === 'Bài đọc') && (
          <View style={{ flex: 1, borderRightWidth: wide ? 1 : 0, borderColor: line }}>
            {passage}
          </View>
        )}
        {(listening || wide || pane === 'Câu hỏi') && (
          <ScrollView
            ref={scroll}
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            style={{ flex: 1 }}
            contentContainerStyle={w.content}
          >
            {listening && (
              <>
                <T size={20} weight="strong">
                  {block.title}
                </T>
                {photo}
                {!exam && (
                  <Btn
                    small
                    label={script ? 'Ẩn transcript' : 'Xem transcript'}
                    onPress={() => setScript(!script)}
                  />
                )}
                {script && !exam && (
                  <T selectable size={15} style={{ backgroundColor: '#F1F4EF', padding: 10 }}>
                    {block.material}
                  </T>
                )}
              </>
            )}
            {block.questions.map((q, j) => {
              const id = prefix + '.' + j,
                val = selected(j),
                isMatrix = matrix(j),
                newGroup = j === 0 || groupKey(j - 1) !== groupKey(j);
              let end = j;
              while (end + 1 < block.questions.length && groupKey(end + 1) === groupKey(j)) end++;
              const hasBlank = q.prompt.includes('___'),
                [before, after] = q.prompt.split(/_{3,}/);
              const shortColumns = q.options.every((x) => x.length <= 9),
                col = (i: number) => (shortColumns ? q.options[i] : String.fromCharCode(65 + i));
              const label = (
                <T
                  size={15}
                  onPress={highlight ? () => mark('q' + j) : undefined}
                  style={{ backgroundColor: marked('q' + j), lineHeight: 23 }}
                >
                  {q.prompt}
                </T>
              );
              return (
                <View
                  key={id}
                  onLayout={(e) => {
                    offsets.current[j] = e.nativeEvent.layout.y;
                  }}
                  style={{ gap: 7 }}
                >
                  {newGroup && (
                    <View style={{ gap: 5, marginTop: j ? 9 : 0 }}>
                      <T size={19} weight="strong">
                        {range(first + j, first + end)}
                      </T>
                      <T color={c.muted} size={14}>
                        {q.instruction ||
                          (isMatrix
                            ? q.options.every((x) => /^[A-H]$/.test(x))
                              ? 'Which paragraph contains the following information?'
                              : 'Choose the best match for each statement.'
                            : q.kind === 'gap'
                              ? block.part === 'Section 4' &&
                                block.questions
                                  .slice(j, end + 1)
                                  .every((item) =>
                                    item.answer
                                      .split('|')
                                      .every((a) => a.trim().split(/\s+/).length === 1),
                                  )
                                ? 'Complete the notes. Write ONE WORD ONLY for each answer.'
                                : 'Complete each answer using the information provided.'
                              : 'Choose the correct answer for each question.')}
                      </T>
                      {isMatrix &&
                        !shortColumns &&
                        q.options.map((o, i) => (
                          <T size={13} key={i}>
                            {col(i)}. {o}
                          </T>
                        ))}
                      {isMatrix && (
                        <View style={w.matrixRow}>
                          <View style={{ flex: 1 }} />
                          {q.options.map((o, i) => (
                            <View style={w.cell} key={i}>
                              <T size={11} weight="strong">
                                {col(i)}
                              </T>
                            </View>
                          ))}
                        </View>
                      )}
                    </View>
                  )}
                  {q.group && q.group !== block.questions[j - 1]?.group && (
                    <T weight="strong" color={green} size={14}>
                      {q.group}
                    </T>
                  )}
                  {isMatrix ? (
                    <View style={w.matrixRow}>
                      <View style={[s.row, { flex: 1, padding: 7, alignItems: 'flex-start' }]}>
                        <Badge n={first + j} />
                        <View style={{ flex: 1 }}>{label}</View>
                      </View>
                      {q.options.map((o, i) => (
                        <Pressable
                          key={i}
                          accessibilityRole="radio"
                          accessibilityLabel={'Câu ' + (first + j) + ' · ' + o}
                          aria-checked={val === o}
                          accessibilityState={{ checked: val === o, disabled: locked }}
                          disabled={locked}
                          onPress={() => update(j, o)}
                          style={w.cell}
                        >
                          <Radio active={val === o} />
                        </Pressable>
                      ))}
                    </View>
                  ) : q.kind === 'gap' ? (
                    <View
                      style={[
                        s.wrap,
                        { paddingVertical: 5, gap: 6, backgroundColor: marked('q' + j) },
                      ]}
                    >
                      <T onPress={highlight ? () => mark('q' + j) : undefined} size={15}>
                        • {hasBlank ? before : q.prompt}
                      </T>
                      <Badge n={first + j} />
                      <Field
                        accessibilityLabel={'Câu ' + (first + j) + ' · ' + q.prompt}
                        value={val}
                        editable={!locked}
                        onFocus={() => setActive(j)}
                        onChangeText={(v) => update(j, v)}
                        style={w.blank}
                      />
                      {hasBlank && !!after && <T size={15}>{after.trim()}</T>}
                    </View>
                  ) : (
                    <View style={{ gap: 7 }}>
                      <View style={[s.row, { alignItems: 'flex-start' }]}>
                        <Badge n={first + j} />
                        <View style={{ flex: 1 }}>{label}</View>
                      </View>
                      {q.options.map((o, i) => (
                        <Pressable
                          key={i}
                          accessibilityRole="radio"
                          accessibilityLabel={o}
                          aria-checked={val === o}
                          accessibilityState={{ checked: val === o, disabled: locked }}
                          disabled={locked}
                          onPress={() => update(j, o)}
                          style={[
                            s.row,
                            { paddingVertical: 4, paddingHorizontal: 8, alignSelf: 'flex-start' },
                          ]}
                        >
                          <Radio active={val === o} />
                          <T size={14}>
                            {o.length === 1 ? o : String.fromCharCode(65 + i) + '. ' + o}
                          </T>
                        </Pressable>
                      ))}
                    </View>
                  )}
                  {review && (
                    <T size={13} color={correct(val, q.answer) ? c.teal : '#905A23'}>
                      {correct(val, q.answer) ? 'Chính xác. ' : 'Đáp án: ' + q.answer + '. '}
                      {q.explanation}
                    </T>
                  )}
                </View>
              );
            })}
          </ScrollView>
        )}
      </View>
      {listening && (
        <ListeningPlayer
          key={block.audioRef ?? block.material}
          text={block.material}
          exam={exam}
          sourceUri={block.audioRef}
        />
      )}
      <View style={[s.wrap, w.footer]}>
        <View style={[s.wrap, { flexGrow: 1, gap: 5 }]}>
          {block.questions.map((q, i) => (
            <Pressable
              key={i}
              accessibilityRole="button"
              accessibilityLabel={'Đến câu ' + (first + i)}
              onPress={() => goto(i)}
              style={[
                w.chip,
                {
                  borderColor: active === i ? green : line,
                  backgroundColor: selected(i).trim() ? '#D9EFDD' : 'white',
                },
              ]}
            >
              <T size={12} weight="medium" color={green}>
                {first + i}
              </T>
            </Pressable>
          ))}
        </View>
        <View style={s.row}>
          <Check size={14} color={green} />
          <T size={12} color={c.muted}>
            {totalAnswered}/{last - first + 1} đã làm
          </T>
        </View>
      </View>
    </View>
  );
}
const w = StyleSheet.create({
  shell: {
    backgroundColor: paper,
    borderWidth: 1,
    borderColor: line,
    borderRadius: 15,
    overflow: 'hidden',
  },
  tools: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    backgroundColor: '#F4F5EB',
    borderBottomWidth: 1,
    borderColor: line,
  },
  content: { padding: 17, gap: 9 },
  strip: { paddingHorizontal: 14, paddingVertical: 6 },
  footer: { padding: 10, borderTopWidth: 1, borderColor: line, backgroundColor: '#F4F5EB' },
  badge: {
    minWidth: 26,
    height: 26,
    paddingHorizontal: 3,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E1F3DE',
  },
  radio: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 16,
    height: 16,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#718279',
  },
  cell: {
    width: 40,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderLeftWidth: 1,
    borderColor: line,
  },
  matrixRow: {
    flexDirection: 'row',
    backgroundColor: '#FFFEFB',
    borderWidth: 1,
    borderColor: line,
  },
  blank: {
    borderWidth: 0,
    borderBottomWidth: 1,
    borderColor: green,
    borderRadius: 0,
    width: 95,
    paddingVertical: 2,
    paddingHorizontal: 5,
    backgroundColor: '#F0F6ED',
  },
  chip: {
    minWidth: 29,
    height: 30,
    borderWidth: 1,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
