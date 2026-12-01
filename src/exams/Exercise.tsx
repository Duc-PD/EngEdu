import React, { useState } from 'react';
import { Image, View } from 'react-native';
import { Mic, Square, Volume2 } from 'lucide-react-native';
import { photos, type Block } from '../data/practice';
import { Btn, c, Field, s, T } from '../ui';
import { say } from '../services/voice';
import type { Grade } from './engine';
import Worksheet from './Worksheet';

type Props = {
  first?: number;
  sessionId?: string;
  hideHeading?: boolean;
  block: Block;
  answers: Record<string, string>;
  change: (id: string, value: string) => void;
  prefix: string;
  listening?: boolean;
  exam?: boolean;
  locked?: boolean;
  review?: boolean;
  prep?: boolean;
  record?: (id: string) => void;
  recording?: string;
  busy?: boolean;
  clips?: Record<string, string>;
};
export function Exercise(props: Props) {
  const { block, answers, change, prefix, locked, prep, record, recording, busy, clips } = props;
  if (block.questions.every((q) => q.kind === 'choice' || q.kind === 'gap'))
    return <Worksheet {...props} />;
  return (
    <View style={s.card}>
      {!props.hideHeading && (
        <>
          <T size={12} color={c.teal} weight="strong">
            {block.part}
          </T>
          <T size={22} weight="strong">
            {block.title}
          </T>
        </>
      )}
      {block.photo != null && (
        <Image
          accessibilityLabel="Ảnh cho câu hỏi"
          resizeMode="contain"
          source={photos[block.photo].image}
          style={{ width: '100%', height: 210, backgroundColor: '#F0F4F3', borderRadius: 12 }}
        />
      )}
      {!!block.material && (
        <View style={{ backgroundColor: '#F1F6F4', padding: 14, borderRadius: 12 }}>
          <T>{block.material}</T>
        </View>
      )}
      {prep && (
        <T weight="strong" color={c.teal}>
          Đọc cue card. Micro sẽ mở khi hết một phút chuẩn bị.
        </T>
      )}
      {block.questions.map((q, j) => {
        const key = prefix + '.' + j,
          v = answers[key] ?? '';
        return (
          <View key={key} style={{ gap: 8 }}>
            <T weight="medium">
              {j + 1}. {q.prompt}
            </T>
            {q.kind === 'spoken' ? (
              <View style={{ gap: 8 }}>
                {!!v && <T color={c.muted}>{v}</T>}
                {!!clips?.[key] && <T color={c.teal}>Đã lưu bản ghi để chấm.</T>}
                <Btn
                  icon={recording === key ? Square : Mic}
                  label={
                    recording === key
                      ? 'Kết thúc ghi âm'
                      : v || clips?.[key]
                        ? 'Ghi lại'
                        : 'Ghi câu trả lời'
                  }
                  variant="soft"
                  disabled={locked || prep || busy || (!!recording && recording !== key)}
                  onPress={() => record?.(key)}
                />
              </View>
            ) : (
              <>
                <Field
                  accessibilityLabel={q.prompt}
                  multiline
                  editable={!locked}
                  value={v}
                  onChangeText={(x) => change(key, x)}
                  placeholder="Viết câu trả lời bằng tiếng Anh…"
                />
                <T size={12} color={c.soft}>
                  {v.trim() ? v.trim().split(/\s+/).length : 0} từ
                </T>
              </>
            )}
          </View>
        );
      })}
    </View>
  );
}
export function Result({ grade: g }: { grade: Grade }) {
  const [all, setAll] = useState(false);
  return (
    <View style={s.card}>
      <T size={12} color={c.teal} weight="strong">
        KẾT QUẢ LUYỆN TẬP
      </T>
      <T size={32} weight="strong">
        {g.max === 9 ? 'Band ' + g.score.toFixed(1) : g.score}{' '}
        <T size={16} color={c.muted}>
          {g.max === 9 ? 'IELTS' : '/ ' + g.max + ' điểm TOEIC'} · Ước lượng
        </T>
      </T>
      <T>{g.summary}</T>
      {g.criteria.map((x, i) => (
        <View key={i} style={{ gap: 3 }}>
          <T weight="strong">
            {x.name} · {x.score}
          </T>
          <T size={14} color={c.muted}>
            {x.feedback}
          </T>
        </View>
      ))}
      {!!g.corrections?.length && (
        <>
          <T weight="strong" size={18}>
            Sửa lỗi trong bài của bạn
          </T>
          {g.corrections.map((x, i) => (
            <View
              key={i}
              style={{ padding: 14, gap: 6, backgroundColor: '#F3F7F4', borderRadius: 12 }}
            >
              <T size={12} weight="strong" color={c.muted}>
                Bạn dùng
              </T>
              <T>{x.original}</T>
              <T size={12} weight="strong" color={c.teal}>
                Cách sửa
              </T>
              <T weight="medium">{x.revised}</T>
              <T size={13} color={c.muted}>
                {x.reason}
              </T>
            </View>
          ))}
        </>
      )}
      {g.errors.length > 0 && (
        <>
          <T weight="strong">Điểm cần sửa ({g.errors.length})</T>
          {g.errors.slice(0, all ? undefined : 4).map((e, i) => (
            <T size={14} key={i}>
              {e}
            </T>
          ))}
          {g.errors.length > 4 && (
            <Btn small label={all ? 'Thu gọn' : 'Xem tất cả lỗi'} onPress={() => setAll(!all)} />
          )}
        </>
      )}
      {g.plan.length > 0 && (
        <>
          <T weight="strong">Lộ trình cải thiện</T>
          {g.plan.map((x, i) => (
            <T size={14} key={i}>
              {i + 1}. {x}
            </T>
          ))}
        </>
      )}
      {!!g.model && (
        <>
          <T weight="strong">Bài mẫu gợi ý</T>
          <T>{g.model}</T>
          <Btn small icon={Volume2} label="Nghe bài mẫu" onPress={() => void say(g.model)} />
        </>
      )}
    </View>
  );
}
