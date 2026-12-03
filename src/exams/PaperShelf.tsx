import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Btn, c, Field, Notice, s, T } from '../ui';
import type { Exam, Block } from '../data/practice';
import { errorText } from '../services/openai';
import { listPapers, type Paper } from './papers';
import { useUserStorage } from '../services/account';

export function PaperShelf({
  exam,
  kind,
  mode,
  open,
  disabled,
  version,
}: {
  exam: Exam;
  kind: Paper['kind'];
  mode: string;
  open: (p: Paper) => void;
  disabled: boolean;
  version: number;
}) {
  const storage = useUserStorage();
  const [shown, show] = useState(false),
    [papers, setPapers] = useState<Paper[]>([]),
    [query, setQuery] = useState(''),
    [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    if (shown)
      listPapers(storage, exam)
        .then((all) => {
          if (live) {
            setPapers(all.filter((p) => p.kind === kind && p.mode === mode));
            setError('');
          }
        })
        .catch((e) => {
          if (live) setError(errorText(e));
        });
    return () => {
      live = false;
    };
  }, [exam, kind, mode, shown, version]);
  const found = papers.filter((p) =>
    (p.code + ' ' + p.blocks[0].title).toLowerCase().includes(query.toLowerCase().trim()),
  );
  return (
    <View style={s.card}>
      <Btn small label={shown ? 'Đóng kho đề' : 'Đề đã lưu'} onPress={() => show(!shown)} />
      {shown && (
        <>
          <Field
            accessibilityLabel="Tìm mã đề hoặc tên bài"
            placeholder="Tìm mã đề hoặc tên bài…"
            value={query}
            onChangeText={setQuery}
          />
          <Notice message={error} />
          {!found.length && <T color={c.muted}>Chưa có đề phù hợp trong mục này.</T>}
          {found.map((p) => (
            <Btn
              key={p.code}
              label={p.code + ' · ' + (kind === 'test' ? p.mode + ' · ' : '') + p.blocks[0].title}
              disabled={disabled}
              onPress={() => open(p)}
            />
          ))}
        </>
      )}
    </View>
  );
}
export function AnswerKey({ blocks }: { blocks: Block[] }) {
  const [shown, show] = useState(false),
    [page, setPage] = useState(0);
  const b = blocks[page];
  if (!b) return null;
  const offset = blocks.slice(0, page).reduce((n, b) => n + b.questions.length, 0);
  return (
    <View style={s.card}>
      <Btn
        small
        label={shown ? 'Ẩn đáp án' : 'Xem đáp án và bài mẫu'}
        onPress={() => show(!shown)}
      />
      {shown && (
        <>
          <T weight="strong">
            {b.part} · {b.title}
          </T>
          {b.questions.map((q, i) => (
            <View key={i} style={{ gap: 4 }}>
              <T weight="medium">
                {offset + i + 1}. {q.prompt}
              </T>
              <T color={c.teal}>
                {q.kind === 'essay' || q.kind === 'spoken' ? 'Bài mẫu' : 'Đáp án'} · {q.answer}
              </T>
              <T>{q.explanation}</T>
            </View>
          ))}
          {blocks.length > 1 && (
            <View style={s.wrap}>
              <Btn small label="Phần trước" disabled={!page} onPress={() => setPage(page - 1)} />
              <Btn
                small
                label="Phần sau"
                disabled={page + 1 >= blocks.length}
                onPress={() => setPage(page + 1)}
              />
            </View>
          )}
        </>
      )}
    </View>
  );
}
