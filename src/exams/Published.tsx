import React, { useEffect, useState } from 'react';
import { Linking, NativeModules, Platform, TextInput, View } from 'react-native';
import { useUserStorage } from '../services/account';
import { ExternalLink } from 'lucide-react-native';
import { Btn, c, Notice, s, Segments, T } from '../ui';
import { files, publications, type Publication } from '../data/published';
import type { Exam } from '../data/practice';
import ListeningPlayer from './ListeningPlayer';

function assetUrl(name: keyof typeof files) {
  const api = process.env.EXPO_PUBLIC_ENGEDU_AI_URL;
  const origin = api
    ? api.replace(/\/engedu-api\/v1\/?$/, '')
    : Platform.OS === 'web'
      ? ''
      : NativeModules.SourceCode?.scriptURL;
  if (origin === '') return '/engedu-material/' + name;
  if (origin && /^https?:\/\//.test(origin))
    return new URL('/engedu-material/' + name, origin).href;
  return files[name];
}
export function AnswerSheet({ id }: { id: string }) {
  const storage = useUserStorage();
  const key = 'engedu:published:answers:' + id;
  const [answer, setAnswer] = useState('');
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    storage
      .getItem(key)
      .then((v) => {
        if (active && v) setAnswer(v);
      })
      .catch(() => {
        if (active) setError('Chưa đọc được câu trả lời đã lưu.');
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, [key]);
  return (
    <View style={{ gap: 5 }}>
      <T weight="strong">Phiếu trả lời của tôi</T>
      <TextInput
        accessibilityLabel="Đáp án đề đã công bố"
        multiline
        editable={ready}
        placeholder="1. …     2. …     3. …"
        value={answer}
        style={[s.field, { minHeight: 72 }]}
        onChangeText={(v) => {
          setAnswer(v);
          void storage
            .setItem(key, v)
            .catch(() => setError('Chưa lưu được phiếu trả lời trên thiết bị.'));
        }}
      />
      <Notice message={error} />
    </View>
  );
}
export default function Published({
  exam,
  skill,
  part,
}: {
  exam: Exam;
  skill: 'Listening' | 'Reading';
  part: string;
}) {
  const list = publications(exam, skill, part);
  const [index, select] = useState(0);
  const item = list[index] || list[0];
  if (!item) return null;
  return (
    <View style={{ gap: 12 }}>
      <Segments
        items={list.map((_, i) => 'Bài ' + (i + 1))}
        value={'Bài ' + (index + 1)}
        onChange={(v) => select(Number(v.slice(4)) - 1)}
      />
      <PublicationDocument key={item.id} item={item} />
      <AnswerSheet key={'sheet-' + item.id} id={item.id} />
    </View>
  );
}
export function PublicationDocument({ item }: { item: Publication }) {
  const [error, setError] = useState('');
  const open = (url: string) => {
    setError('');
    void Linking.openURL(url).catch(() =>
      setError('Chưa mở được tài liệu. Bạn có thể mở trang của nhà xuất bản bên dưới.'),
    );
  };
  const paper = item.paper ? assetUrl(item.paper) : item.pdf;
  const audio = item.audio ? assetUrl(item.audio) : item.audioUrl;
  const originalAudio = item.audio ? files[item.audio] : item.audioUrl;
  const embed = item.video ? 'https://www.youtube-nocookie.com/embed/' + item.video : paper;
  return (
    <View style={{ gap: 12 }}>
      <View style={{ gap: 4 }}>
        <T size={13} color={c.teal} weight="strong">
          {item.credit}
        </T>
        <T size={21} weight="strong">
          {item.title}
        </T>
        <T size={14} color={c.muted}>
          {item.detail}
        </T>
      </View>
      {audio && <ListeningPlayer key={'audio-' + item.id} text="" exam={false} sourceUri={audio} />}
      {Platform.OS === 'web' &&
        embed &&
        React.createElement('iframe', {
          key: 'document-' + item.id,
          src: embed,
          title: item.title,
          allowFullScreen: true,
          referrerPolicy: 'strict-origin-when-cross-origin',
          style: {
            display: 'block',
            width: '100%',
            height: item.video ? 'clamp(215px, 46vw, 520px)' : 500,
            border: '1px solid #DDE6E5',
            borderRadius: 8,
          },
        })}
      <View style={s.wrap}>
        {paper && (
          <Btn small label="Mở phiếu câu hỏi" icon={ExternalLink} onPress={() => open(paper)} />
        )}
        {item.video && (
          <Btn
            small
            label="Xem video trên YouTube"
            icon={ExternalLink}
            onPress={() => open('https://www.youtube.com/watch?v=' + item.video)}
          />
        )}
        {originalAudio && <Btn small label="Mở bản thu gốc" onPress={() => open(originalAudio)} />}
        {item.answerKey && (
          <Btn small label="Xem đáp án từ nguồn" onPress={() => open(item.answerKey!)} />
        )}
        {item.companion && (
          <Btn small label="Mở Resource Bank" onPress={() => open(item.companion!)} />
        )}
        <Btn small label="Nguồn xuất bản" icon={ExternalLink} onPress={() => open(item.source)} />
      </View>
      <Notice message={error} />
    </View>
  );
}
