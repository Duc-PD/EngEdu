import type { Exam, Skill } from './practice';
import { cambridge19, toeicPartTitles, ybmReadingListening, type Publication } from './published';
import {
  publishedTasks,
  task,
  ybmReleases,
  ybmTasks,
  type PublishedTask,
} from './publishedProductive';

export type ArchiveEntry = {
  year: number;
  collection: string;
  item: Publication | PublishedTask;
};

const sampleBase = 'https://cdn.ielts.org/Sample-tests/';
const listeningPdf = sampleBase + 'ielts-listening-sample-tasks-2023.pdf';
const readingPdf = sampleBase + 'ielts-academic-reading-sample-tasks-2023.pdf';
const writingPdf = sampleBase + 'ielts-academic-writing-sample-tasks-2023.pdf';
const speakingPdf =
  'https://takeielts.britishcouncil.org/cm/sites/site-cm/files/%5Bdownloads%5D/ielts-speaking-sample-tasks-2023.pdf';
const ieltsSampleCredit = 'IELTS · Tuyển tập câu hỏi mẫu 2023';

function sample2023(item: Publication | PublishedTask): ArchiveEntry {
  return { year: 2023, collection: 'IELTS · Câu hỏi mẫu', item };
}

function cambridgeExcerpt(
  year: number,
  edition: number,
  isbn: string,
  page: number,
  skill: 'Listening' | 'Reading',
  title: string,
  detail: string,
): ArchiveEntry {
  const source =
    'https://assets.cambridge.org/' +
    isbn.slice(0, 8) +
    '/' +
    isbn.slice(8) +
    '/excerpt/' +
    isbn +
    '_excerpt.pdf';
  return {
    year,
    collection: 'Cambridge IELTS ' + edition,
    item: {
      id: 'cam-' + isbn + '-' + skill,
      credit: 'Cambridge · Bản trích ấn bản ' + year,
      title,
      detail,
      source,
      pdf: source + '#page=' + page,
    },
  };
}

const listeningTasks = [
  ['form', 'Part 1 · Form completion', '1-form-completion', 3, 7],
  ['choices', 'Part 1 · Multiple choice', '2-multiple-choice', 8, 10],
  ['ielts23-short', 'Part 2 · Short answers', '3-short-answer-questions', 11, 13],
  ['ielts23-sentence', 'Part 3 · Sentence completion', '4-sentence-completion', 14, 17],
  ['ielts23-matching-1', 'Part 3 · Matching', '5-matching', 18, 21],
  ['ielts23-matching-2', 'Part 1 · Matching', '6-matching', 22, 25],
  ['ielts23-map', 'Part 2 · Map labelling', '7-plan-map-diagram-labelling', 26, 28],
  ['notes', 'Part 2 · Note completion', '8-note-completion', 29, 33],
] as const;

function writingEssay(
  id: string,
  title: string,
  page: number,
  context: string,
  prompt: string,
  modelPage: number,
): ArchiveEntry {
  return sample2023({
    id,
    title,
    label: 'Task 2',
    credit: ieltsSampleCredit,
    detail:
      'Academic Writing · Task 2 · 40 phút · Tối thiểu 250 từ. Bài viết của thí sinh và nhận xét của giám khảo bắt đầu ở trang ' +
      modelPage +
      '.',
    source: writingPdf,
    pdf: writingPdf + '#page=' + page,
    block: task('Writing', 'Task 2', title, context, [prompt]),
  });
}

const education = publishedTasks.IELTS.Writing.find((item) => item.id === 'writing-education')!;
const speakingPages: Record<string, number> = {
  'speaking-interview': 3,
  'speaking-cue-card': 5,
  'speaking-discussion': 6,
};
const ielts: Record<Skill, ArchiveEntry[]> = {
  Listening: [
    ...listeningTasks.map(([id, title, track, page, key]) =>
      sample2023({
        id,
        title,
        credit: ieltsSampleCredit,
        detail: 'Bản thu gốc, phiếu câu hỏi và đáp án của IELTS.',
        source: listeningPdf,
        pdf: listeningPdf + '#page=' + page,
        audioUrl: sampleBase + 'Listening/ielts-listening-sample-task-' + track + '.mp3',
        answerKey: listeningPdf + '#page=' + key,
      }),
    ),
    { year: 2024, collection: 'Cambridge IELTS 19 · Audio kèm sách', item: cambridge19.Listening },
    ...(
      [
        [2016, 11, '9781316503850'],
        [2015, 10, '9781107464407'],
        [2006, 5, '9780521677011'],
      ] as const
    ).map(([year, edition, isbn]) => {
      const entry = cambridgeExcerpt(
        year,
        edition,
        isbn,
        1,
        'Listening',
        'Test 1 · Listening · Câu 1–40',
        'Phiếu đủ 40 câu. Để nghe, dùng bản thu đi kèm đúng ấn bản Cambridge IELTS ' +
          edition +
          '.',
      );
      return { ...entry, collection: entry.collection + ' · Audio kèm sách' };
    }),
  ],
  Reading: [
    { year: 2024, collection: 'Cambridge IELTS 19 · Academic', item: cambridge19.Reading },
    cambridgeExcerpt(
      2024,
      19,
      '9781009454742',
      7,
      'Reading',
      'General Training · Trams and sweater reviews',
      'Test 1 · Reading Section 1 · Câu 1–14.',
    ),
    ...(
      [
        ['ielts23-rockets', 'The development of rockets', 'Matching features · Câu 7–10', 3, 5],
        ['ielts23-beetles', 'Dung beetles in Australia', 'Table completion · Câu 9–13', 6, 8],
      ] as const
    ).map(([id, title, detail, page, key]) =>
      sample2023({
        id,
        title,
        detail,
        credit: ieltsSampleCredit,
        source: readingPdf,
        pdf: readingPdf + '#page=' + page,
        answerKey: readingPdf + '#page=' + key,
      }),
    ),
    cambridgeExcerpt(
      2015,
      10,
      '9781107464407',
      8,
      'Reading',
      'Stepwells',
      'Academic · Test 1 · Passage 1. Bản trích có bài đọc và câu 1–8.',
    ),
    cambridgeExcerpt(
      2006,
      5,
      '9780521677011',
      7,
      'Reading',
      'Johnson’s Dictionary',
      'Academic · Test 1 · Passage 1 · Câu 1–13.',
    ),
  ],
  Speaking: publishedTasks.IELTS.Speaking.filter((item) => item.id in speakingPages).map((item) =>
    sample2023({
      ...item,
      paper: undefined,
      source: speakingPdf,
      pdf: speakingPdf + '#page=' + speakingPages[item.id],
      credit: ieltsSampleCredit,
      title: item.label + ' · ' + item.title,
    }),
  ),
  Writing: [
    sample2023({
      ...education,
      paper: undefined,
      source: writingPdf,
      pdf: writingPdf + '#page=3',
      credit: ieltsSampleCredit,
    }),
    writingEssay(
      'ielts23-upbringing',
      'Family income and adult life',
      6,
      'The question concerns the claim that growing up with less money prepares children better for adulthood than a wealthy upbringing.',
      'Explain how far you agree with this view and support your position with examples. Write at least 250 words.',
      18,
    ),
    writingEssay(
      'ielts23-tourism',
      'International tourism',
      7,
      'Consider both the benefits of international tourism and its effects on residents and the environment.',
      'Do the drawbacks outweigh the benefits? Support your answer in at least 250 words.',
      23,
    ),
  ],
};

// Each release follows YBM's published order: Parts 1–6, Part 7-1 and Part 7-2.
type ListeningReadingRelease = readonly [
  number,
  string,
  number,
  readonly [string, string, string, string, string, string, string, string],
];
const toeicReleases: readonly ListeningReadingRelease[] = [
  [
    2025,
    'Nửa cuối',
    17,
    [
      'AbiJWw37IS8',
      'stG46-COaso',
      'hcORXD0RoRo',
      'vIhBzLkT2MA',
      'rHV4STv3_a4',
      'x3P3cdNvXHM',
      'NKCoFUrMDTU',
      'lBaULR-Tfj4',
    ],
  ],
  [
    2025,
    'Nửa đầu',
    16,
    [
      '8MIpr63R5Qs',
      '2eP_EVS1BRo',
      'uy_yTrSi5XI',
      'H6Bpppmnn1o',
      'W18GwfPpUIM',
      'j9b8zRmPVzA',
      'XkJMJn7l5Hc',
      'C68Mu-s0W1w',
    ],
  ],
  [
    2024,
    'Nửa cuối',
    15,
    [
      'itz1fpDfFe0',
      '7SSojqIByvY',
      '7UmN5Imc3z0',
      'GhOSBzz4R-c',
      'aeDR5vqSqeY',
      '2NUsqcbKHQ8',
      'QoRDo0f2zKQ',
      '7WdtR_lbCcE',
    ],
  ],
  [
    2024,
    'Nửa đầu',
    14,
    [
      'Ldqb2A-MVDc',
      'KYTKvJWmUXw',
      'SWTud_ZRoIU',
      'z8dOXr-nRCA',
      'mS1wChtLJoY',
      'U3-iL1Vp3W8',
      'zgwP-7uH6JM',
      'MrVH6A1Accw',
    ],
  ],
  [
    2023,
    'Nửa cuối',
    13,
    [
      '00WNw2H8JnQ',
      'FZuZ3qV8B00',
      'mubZgEnHQ2Y',
      'LqVpz1R6wb0',
      'gDAPdc6Jb8M',
      'TogZUZuq-MY',
      '4YcwSHXX0y8',
      '3HNj28AgzyI',
    ],
  ],
];

export function pastPapers(exam: Exam, skill: Skill, part: string): ArchiveEntry[] {
  if (exam === 'IELTS') return ielts[skill];
  if (skill === 'Speaking' || skill === 'Writing') {
    return ybmReleases.flatMap((release) =>
      ybmTasks(release, skill).map((item) => ({
        year: release.year,
        collection: 'YBM · Đợt ' + release.round,
        item: { ...item, title: item.block.part + ' · ' + item.title },
      })),
    );
  }
  const number = toeicPartTitles.findIndex((_, i) => part === 'Part ' + (i + 1)) + 1;
  if (!number || (skill === 'Listening') !== number <= 4) return [];
  return toeicReleases.flatMap(([year, half, round, videos]) =>
    (number === 7 ? videos.slice(6) : [videos[number - 1]]).map((video, index) => ({
      year,
      collection: 'YBM · ' + half,
      item: {
        id: video,
        video,
        source: ybmReadingListening,
        title:
          part +
          ' · ' +
          toeicPartTitles[number - 1] +
          (number === 7 ? ' · Video ' + (index + 1) : ''),
        credit: 'ETS / YBM · Câu hỏi đã thi · ' + half + ' ' + year,
        detail: 'Đợt công bố số ' + round + '. Câu hỏi nằm trong video gốc của YBM tại Hàn Quốc.',
      },
    })),
  );
}
