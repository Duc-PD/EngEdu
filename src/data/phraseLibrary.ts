import dictionary from './phrase-dictionary.json';
import lessons from './phrase-lessons.json';
import { phrases as starter } from './grammar';

export const phraseKinds = ['Phrasal Verbs', 'Collocations', 'Idioms'] as const;
export const kindFilters = ['Mọi loại', ...phraseKinds] as const;
export const phraseThemes = [
  'Tất cả',
  'Đời sống',
  'Công việc',
  'Học thuật',
  'Từ điển mở rộng',
] as const;
export type PhraseKind = (typeof phraseKinds)[number];
export type KindFilter = (typeof kindFilters)[number];
export type PhraseTheme = (typeof phraseThemes)[number];
export type Sense = { meaning: string; example: string; note?: string; search: string };
export type Phrase = {
  kind: PhraseKind;
  theme: PhraseTheme;
  term: string;
  search: string;
  senses: Sense[];
};
export function searchText(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

let library: Phrase[] | undefined;
export function phraseLibrary() {
  if (library) return library;
  const entries = new Map<string, Phrase>();
  function add(
    kind: string,
    theme: string,
    term: string,
    meaning: string,
    example: string,
    note?: string,
  ) {
    const search = searchText(term);
    const key = kind + '|' + search;
    let item = entries.get(key);
    if (!item) {
      item = { kind: kind as PhraseKind, theme: theme as PhraseTheme, term, search, senses: [] };
      entries.set(key, item);
    }
    const comparable = meaning
      .trim()
      .toLowerCase()
      .replace(/[.!]+$/, '');
    if (
      !item.senses.some(
        (s) =>
          s.meaning
            .trim()
            .toLowerCase()
            .replace(/[.!]+$/, '') === comparable,
      )
    )
      item.senses.push({ meaning, example, note, search: searchText(meaning) });
  }
  for (const [kind, theme, term, meaning, note, example] of [...starter, ...lessons])
    add(kind, theme, term, meaning, example, note);
  for (const [kind, term, meaning, example] of dictionary)
    add(kind, 'Từ điển mở rộng', term, meaning, example);
  library = [...entries.values()];
  return library;
}
export function findPhrases(kind: KindFilter, theme: PhraseTheme, query: string) {
  const needle = searchText(query);
  const results = phraseLibrary().filter(
    (item) =>
      (kind === 'Mọi loại' || item.kind === kind) &&
      (theme === 'Tất cả' || theme === item.theme) &&
      (item.search.includes(needle) || item.senses.some((s) => s.search.includes(needle))),
  );
  if (!needle) return results;
  return results.sort((a, b) => Number(b.search === needle) - Number(a.search === needle));
}
