import React, { useMemo, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import {
  ArrowLeft,
  BookOpen,
  ChevronRight,
  ExternalLink,
  Search,
  Sparkles,
  Volume2,
} from 'lucide-react-native';
import data from './data/oxford.json';
import { grammarTopics } from './data/grammar';
import { tenseDetails, type TenseDetails } from './data/tenses';
import { PhraseBrowser, type PhraseFilter } from './PhraseBrowser';
import { Btn, Busy, c, Field, Heading, Notice, s, Segments, T, useSettings } from './ui';
import { askGPTJSON, errorText } from './services/openai';
import { say } from './services/voice';

type Quiz = { prompt: string; options: string[]; answer: number; explanation: string };
type Revision = { examples: string[]; questions: Quiz[] };
function AIReview({
  word,
  count,
  grammar = false,
}: {
  word: string;
  count: number;
  grammar?: boolean;
}) {
  const [result, setResult] = useState<Revision | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const [answers, setAnswers] = useState<Record<number, number>>({});
  async function load() {
    setBusy(true);
    setError('');
    try {
      const r = await askGPTJSON<Revision>(
        'Create original English exercises for a Vietnamese learner. JSON {examples: string[], questions:[{prompt:string, options: [four distinct English answers], answer:zero-based integer, explanation:detailed Vietnamese explanation}]}. Include exactly ' +
          count +
          ' questions and ' +
          (grammar ? 'zero' : 'two') +
          ' example sentences.',
        word,
      );
      if (
        !Array.isArray(r.examples) ||
        !r.examples.every((x) => typeof x === 'string') ||
        !Array.isArray(r.questions) ||
        r.questions.length !== count ||
        !r.questions.every(
          (q) =>
            q &&
            typeof q.prompt === 'string' &&
            typeof q.explanation === 'string' &&
            Array.isArray(q.options) &&
            q.options.length === 4 &&
            q.options.every((x) => typeof x === 'string') &&
            Number.isInteger(q.answer) &&
            q.answer >= 0 &&
            q.answer < 4,
        )
      )
        throw Error('Bộ câu hỏi chưa đầy đủ. Vui lòng thử lại.');
      setResult(r);
      setAnswers({});
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <View style={{ gap: 12 }}>
      <Btn
        icon={Sparkles}
        variant="soft"
        label={grammar ? 'Tạo 5 câu trắc nghiệm' : 'AI tạo ví dụ & câu hỏi ôn tập'}
        onPress={() => void load()}
        disabled={busy}
      />
      {busy && <Busy />}
      <Notice message={error} />
      {result?.examples.map((ex, i) => (
        <T key={i}>“{ex}”</T>
      ))}
      {result?.questions.map((q, i) => (
        <View key={i} style={[s.card, { borderRadius: 13, padding: 14 }]}>
          <T weight="strong">
            {i + 1}. {q.prompt}
          </T>
          {q.options.map((a, j) => (
            <Btn
              key={j}
              small
              label={a}
              variant={answers[i] === j ? 'soft' : 'neutral'}
              disabled={answers[i] != null}
              onPress={() => setAnswers((v) => ({ ...v, [i]: j }))}
            />
          ))}
          {answers[i] != null && (
            <T color={c.teal} size={13}>
              {answers[i] === q.answer
                ? 'Chính xác. '
                : 'Đáp án đúng: ' + q.options[q.answer] + '. '}
              {q.explanation}
            </T>
          )}
        </View>
      ))}
    </View>
  );
}
function TenseLesson({ topic, details }: { topic: string[]; details: TenseDetails }) {
  const forms = [
    ['Khẳng định', topic[1], topic[3]],
    ['Phủ định', ...details.negative],
    ['Nghi vấn', ...details.question],
  ];
  return (
    <View style={{ gap: 14 }}>
      <T>{topic[2]}</T>
      <View style={{ backgroundColor: c.pale, borderRadius: 12, padding: 14, gap: 13 }}>
        {forms.map(([label, formula, example]) => (
          <View key={label} style={{ gap: 2 }}>
            <T color={c.teal} weight="strong" size={13}>
              {label}
            </T>
            <T weight="medium">{formula}</T>
            <T selectable size={14}>
              {example}
            </T>
          </View>
        ))}
        <View>
          <T color={c.teal} weight="strong" size={13}>
            Câu hỏi có từ để hỏi
          </T>
          <T selectable size={14}>
            {details.wh}
          </T>
        </View>
      </View>
      <T size={12} color={c.muted}>
        S là chủ ngữ. V là động từ nguyên mẫu, V2 là dạng quá khứ và V3 là quá khứ phân từ.
      </T>
      <View style={{ gap: 4 }}>
        <T weight="strong" size={17}>
          Dấu hiệu nhận biết
        </T>
        <T>{details.signals}</T>
      </View>
      <View style={{ gap: 7 }}>
        <T weight="strong" size={17}>
          Quy tắc chia động từ
        </T>
        {details.rules.map((rule) => (
          <T key={rule}>• {rule}</T>
        ))}
      </View>
    </View>
  );
}
export default function Grammar() {
  const [tab, setTab] = useState('Từ vựng Oxford'),
    [level, setLevel] = useState('A1'),
    [book, setBook] = useState('Oxford 3000'),
    [query, setQuery] = useState(''),
    [page, setPage] = useState(0);
  const [selected, setSelected] = useState<(string | number)[] | null>(null),
    [unit, setUnit] = useState<number | null>(null);
  const [phraseFilter, setPhraseFilter] = useState<PhraseFilter>({
    kind: 'Mọi loại',
    theme: 'Tất cả',
    query: '',
    page: 0,
  });
  const topic = unit === null ? undefined : grammarTopics[unit];
  const tense = topic && tenseDetails[topic[0]];
  const prefs = useSettings();
  const speak = (value: string) => void say(value, prefs.rate, undefined, prefs.language);
  const found = useMemo(
    () =>
      data.filter(
        (r) =>
          r[2] === level &&
          (book === 'Oxford 5000' || r[3] === 3000) &&
          String(r[0]).toLowerCase().includes(query.trim().toLowerCase()),
      ),
    [level, book, query],
  );
  return (
    <View style={{ gap: 16 }}>
      <Heading
        title="Ngữ pháp & từ vựng"
        subtitle="Tra cứu từ, học cấu trúc và luyện dùng tiếng Anh trong ngữ cảnh."
      />
      <Segments items={['Từ vựng Oxford', 'Ngữ pháp', 'Cụm từ']} value={tab} onChange={setTab} />
      {tab === 'Từ vựng Oxford' &&
        (selected ? (
          <View style={s.card}>
            <Btn small label="Danh sách từ" icon={ArrowLeft} onPress={() => setSelected(null)} />
            <T size={29} weight="strong">
              {selected[0]}
            </T>
            <T color={c.muted}>
              {selected[1]} · {selected[2]} · {selected[5]}
            </T>
            <Btn
              small
              label="Nghe phát âm"
              icon={Volume2}
              onPress={() => speak(String(selected[0]))}
            />
            <T>{selected[6]}</T>
            <T color={c.muted}>“{selected[7]}”</T>
            <Btn
              small
              icon={ExternalLink}
              label="Ví dụ gốc trong từ điển Oxford"
              onPress={() =>
                void Linking.openURL(
                  'https://www.oxfordlearnersdictionaries.com/definition/english/' + selected[4],
                )
              }
            />
            <AIReview key={String(selected[4])} word={selected.slice(0, 3).join(' · ')} count={2} />
          </View>
        ) : (
          <View style={s.card}>
            <Segments
              items={['Oxford 3000', 'Oxford 5000']}
              value={book}
              onChange={(v) => {
                setBook(v);
                setPage(0);
                if (v === 'Oxford 3000' && level === 'C1') setLevel('B2');
              }}
            />
            <View style={s.row}>
              <Search size={18} color={c.muted} />
              <Field
                placeholder="Tìm từ tiếng Anh…"
                accessibilityLabel="Tìm từ"
                value={query}
                onChangeText={(v) => {
                  setQuery(v);
                  setPage(0);
                }}
                style={{ flex: 1 }}
              />
            </View>
            <Segments
              items={
                book === 'Oxford 3000' ? ['A1', 'A2', 'B1', 'B2'] : ['A1', 'A2', 'B1', 'B2', 'C1']
              }
              value={level}
              onChange={(v) => {
                setLevel(v);
                setPage(0);
              }}
            />
            <T color={c.soft} size={12}>
              {found.length} mục từ · {level}
            </T>
            {found.slice(page * 12, page * 12 + 12).map((r) => (
              <Pressable
                key={String(r[4]) + r[1]}
                onPress={() => setSelected(r)}
                accessibilityRole="button"
                style={[s.row, { borderTopWidth: 1, borderColor: c.border, paddingVertical: 9 }]}
              >
                <View style={{ flex: 1 }}>
                  <T weight="strong">
                    {r[0]}{' '}
                    <T size={12} color={c.soft}>
                      {r[1]} · {r[5]}
                    </T>
                  </T>
                  <T size={13} color={c.muted} numberOfLines={1}>
                    {r[6]}
                  </T>
                </View>
                <ChevronRight size={17} color={c.soft} />
              </Pressable>
            ))}
            {found.length === 0 ? (
              <T color={c.muted}>Chưa tìm thấy từ ở cấp độ này.</T>
            ) : (
              <View style={[s.row, { justifyContent: 'space-between' }]}>
                <Btn
                  small
                  label="Trang trước"
                  onPress={() => setPage((v) => v - 1)}
                  disabled={page === 0}
                />
                <T size={12}>
                  {page + 1} / {Math.ceil(found.length / 12)}
                </T>
                <Btn
                  small
                  label="Trang sau"
                  onPress={() => setPage((v) => v + 1)}
                  disabled={(page + 1) * 12 >= found.length}
                />
              </View>
            )}
          </View>
        ))}
      {tab === 'Ngữ pháp' &&
        (!topic ? (
          <View style={s.card}>
            {grammarTopics.map((g, i) => (
              <Pressable
                key={g[0]}
                accessibilityRole="button"
                onPress={() => setUnit(i)}
                style={[s.row, { paddingVertical: 7, gap: 13 }]}
              >
                <BookOpen size={18} color={c.teal} />
                <T weight="medium" style={{ flex: 1 }}>
                  {g[0]}
                </T>
                <ChevronRight size={16} color={c.soft} />
              </Pressable>
            ))}
          </View>
        ) : (
          <View style={s.card}>
            <Btn small icon={ArrowLeft} label="Các chủ điểm" onPress={() => setUnit(null)} />
            <T size={23} weight="strong">
              {topic[0]}
            </T>
            {tense ? (
              <TenseLesson topic={topic} details={tense} />
            ) : (
              <>
                <View style={{ backgroundColor: c.pale, borderRadius: 12, padding: 13 }}>
                  <T weight="medium" color={c.teal}>
                    {topic[1]}
                  </T>
                </View>
                <T>{topic[2]}</T>
                <T color={c.muted}>“{topic[3]}”</T>
              </>
            )}
            <AIReview
              key={topic[0]}
              word={
                tense
                  ? [
                      ...topic,
                      ...tense.negative,
                      ...tense.question,
                      tense.wh,
                      tense.signals,
                      ...tense.rules,
                      'Cover affirmative, negative, question formation, tense selection in context, and verb forms in the five questions.',
                    ].join('\n')
                  : topic.join('\n')
              }
              count={5}
              grammar
            />
          </View>
        ))}
      {tab === 'Cụm từ' && (
        <PhraseBrowser filter={phraseFilter} setFilter={setPhraseFilter} speak={speak} />
      )}
    </View>
  );
}
