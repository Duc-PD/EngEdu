import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Search, Volume2 } from 'lucide-react-native';
import { Btn, c, Field, s, Segments, T } from './ui';
import {
  findPhrases,
  kindFilters,
  phraseThemes,
  searchText,
  type Phrase,
  type KindFilter,
  type PhraseTheme,
} from './data/phraseLibrary';

function PhraseCard({
  item,
  query,
  speak,
}: {
  item: Phrase;
  query: string;
  speak: (text: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const match = item.senses.find((sense) => sense.search.includes(query)) ?? item.senses[0];
  const senses = expanded ? [match, ...item.senses.filter((sense) => sense !== match)] : [match];
  return (
    <View style={s.card}>
      <T size={12} color={c.teal} weight="medium">
        {item.kind} · {item.theme}
      </T>
      <T size={22} weight="strong">
        {item.term}
      </T>
      {senses.map((sense) => (
        <View key={sense.meaning} style={{ gap: 4 }}>
          <T weight="medium">{sense.meaning}</T>
          {!!sense.note && (
            <T size={14} color={c.muted}>
              {sense.note}
            </T>
          )}
          <T color={c.muted}>“{sense.example}”</T>
        </View>
      ))}
      <View style={s.wrap}>
        <Btn
          small
          label="Nghe cụm từ"
          icon={Volume2}
          onPress={() => speak(item.term + '. ' + match.example)}
        />
        {item.senses.length > 1 && (
          <Btn
            small
            label={expanded ? 'Thu gọn' : 'Xem thêm ' + (item.senses.length - 1) + ' cách dùng'}
            onPress={() => setExpanded((v) => !v)}
          />
        )}
      </View>
    </View>
  );
}
export type PhraseFilter = { kind: KindFilter; theme: PhraseTheme; query: string; page: number };
export function PhraseBrowser({
  filter,
  setFilter,
  speak,
}: {
  filter: PhraseFilter;
  setFilter: (value: PhraseFilter) => void;
  speak: (value: string) => void;
}) {
  const { kind, theme, query, page } = filter;
  const results = useMemo(() => findPhrases(kind, theme, query), [kind, theme, query]);
  const pageSize = 8,
    pages = Math.ceil(results.length / pageSize);
  const update = (change: Partial<PhraseFilter>) => setFilter({ ...filter, page: 0, ...change });
  return (
    <View style={{ gap: 12 }}>
      <View style={s.card}>
        <Segments
          items={kindFilters}
          value={kind}
          onChange={(kind) =>
            update({
              kind,
              theme: kind === 'Collocations' && theme === 'Từ điển mở rộng' ? 'Tất cả' : theme,
            })
          }
        />
        <Segments
          items={
            kind === 'Collocations'
              ? phraseThemes.filter((t) => t !== 'Từ điển mở rộng')
              : phraseThemes
          }
          value={theme}
          onChange={(theme) => update({ theme })}
        />
        <View style={s.row}>
          <Search size={18} color={c.muted} />
          <Field
            value={query}
            accessibilityLabel="Tìm cụm từ"
            placeholder="Tìm cụm tiếng Anh hoặc nghĩa tiếng Việt…"
            onChangeText={(query) => update({ query })}
            style={{ flex: 1 }}
          />
        </View>
        <T color={c.soft} size={13}>
          {results.length.toLocaleString('vi-VN')} cụm từ
        </T>
        {pages > 1 && (
          <View style={[s.row, { justifyContent: 'space-between' }]}>
            <Btn
              small
              label="Trang trước"
              disabled={page === 0}
              onPress={() => update({ page: page - 1 })}
            />
            <T size={13}>
              {page + 1} / {pages}
            </T>
            <Btn
              small
              label="Trang sau"
              disabled={page + 1 >= pages}
              onPress={() => update({ page: page + 1 })}
            />
          </View>
        )}
      </View>
      {results.slice(page * pageSize, (page + 1) * pageSize).map((item) => (
        <PhraseCard
          key={item.kind + '|' + item.term}
          item={item}
          query={searchText(query)}
          speak={speak}
        />
      ))}
      {!results.length && <T color={c.muted}>Không tìm thấy cụm từ trong bộ lọc này.</T>}
    </View>
  );
}
