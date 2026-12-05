import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { ArrowLeft, ChevronRight } from 'lucide-react-native';
import { Btn, c, s, Segments, T } from '../ui';
import type { Exam, Skill } from '../data/practice';
import { pastPapers, type ArchiveEntry } from '../data/pastPapers';

export function PastPaperShelf({
  exam,
  skill,
  part,
  selected,
  select,
  disabled,
}: {
  exam: Exam;
  skill: Skill;
  part: string;
  selected: ArchiveEntry | null;
  select: (entry: ArchiveEntry | null) => void;
  disabled: boolean;
}) {
  const [year, setYear] = useState('Tất cả');
  if (selected)
    return (
      <View style={[s.wrap, { justifyContent: 'space-between' }]}>
        <Btn
          small
          icon={ArrowLeft}
          label="Về kho đề"
          disabled={disabled}
          onPress={() => select(null)}
        />
        <T size={13} color={c.muted}>
          {selected.year} · {selected.collection}
        </T>
      </View>
    );
  const entries = pastPapers(exam, skill, part);
  const years = [...new Set(entries.map((entry) => entry.year))].sort((a, b) => b - a);
  const shown =
    year === 'Tất cả' ? entries : entries.filter((entry) => String(entry.year) === year);
  return (
    <View style={s.card}>
      <View style={[s.wrap, { justifyContent: 'space-between' }]}>
        <T size={19} weight="strong">
          Kho đề {exam} · {skill}
        </T>
        <T size={13} color={c.muted}>
          {shown.length} bài
        </T>
      </View>
      {years.length > 1 && (
        <Segments items={['Tất cả', ...years.map(String)]} value={year} onChange={setYear} />
      )}
      {shown.map((entry) => {
        const { item, collection, year: publishedYear } = entry;
        return (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            accessibilityLabel={[publishedYear, collection, item.title].join(' · ')}
            onPress={() => select(entry)}
            style={({ pressed }) => [
              s.row,
              {
                borderTopWidth: 1,
                borderColor: c.border,
                paddingVertical: 10,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <View style={{ gap: 2, flex: 1 }}>
              <T size={13} color={c.teal}>
                {publishedYear} · {collection}
              </T>
              <T weight="medium">{item.title}</T>
            </View>
            <ChevronRight size={18} color={c.muted} />
          </Pressable>
        );
      })}
    </View>
  );
}
