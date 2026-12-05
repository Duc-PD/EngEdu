import type { Block, Exam, Question } from './practice';
import type { Publication } from './published';

export type PublishedTask = Publication & {
  label: string;
  block: Block;
  // The official video contains several stimuli; the learner chooses one for assessment.
  needsContext?: boolean;
};
const ielts = 'https://m.ielts.co.kr/guide/ielts_test_sample.php';
const ets = 'https://www.ets.org/toeic/test-takers/prepare.html';
const etsPdf = 'https://www.ets.org/pdfs/toeic/toeic-speaking-writing-sample-tests.pdf';
const ybm = 'https://exam.toeic.co.kr/content/common/realQuestion.php?examCate=TOS';
type Productive = 'Speaking' | 'Writing';

export function task(
  skill: Productive,
  part: string,
  title: string,
  material: string,
  prompts: string[],
): Block {
  return {
    part,
    title,
    material,
    questions: prompts.map((prompt): Question => ({
      kind: skill === 'Speaking' ? 'spoken' : 'essay',
      prompt,
      options: [],
      answer: '',
      explanation: '',
    })),
  };
}
function ieltsTask(
  paper: NonNullable<Publication['paper']>,
  label: string,
  detail: string,
  block: Block,
): PublishedTask {
  return {
    id: paper,
    label,
    title: block.title,
    detail,
    credit: 'IELTS · Đề mẫu chính thức',
    source: ielts,
    paper,
    block,
  };
}
function etsTask(
  id: string,
  label: string,
  page: number,
  detail: string,
  block: Block,
): PublishedTask {
  return {
    id,
    label,
    title: block.title,
    detail,
    credit: 'ETS · Đề mẫu chính thức',
    source: ets,
    pdf: etsPdf + '#page=' + page,
    block,
  };
}
const questionTypes = {
  Speaking: [
    ['1–2', 'Read a text aloud'],
    ['3–4', 'Describe a picture'],
    ['5–7', 'Respond to questions'],
    ['8–10', 'Respond using supplied information'],
    ['11', 'Express an opinion'],
  ],
  Writing: [
    ['1–5', 'Write a sentence about a picture'],
    ['6–7', 'Respond to a written request'],
    ['8', 'Write an opinion essay'],
  ],
} as const;

type Release = {
  year: number;
  round: number;
  Speaking: readonly [string, string, string, string, string];
  Writing: readonly [string, string, string];
};
export const ybmReleases: Release[] = [
  {
    year: 2025,
    round: 10,
    Speaking: ['Fmredj5j8_Q', 'G6UnQ2tDmi4', 'vpouFT1sgus', 'BRgBpDkJAnc', 'kl0-ABvlKso'],
    Writing: ['9AZstmDIa0g', 'Fam3S9tLOyc', 'YuRUFwFWKWA'],
  },
  {
    year: 2024,
    round: 9,
    Speaking: ['AfG90U2fw1c', 'xrfSUI_uAZo', 'yVga70Vdfcs', 'DySoyv83AMg', 'hLrBIIgbDFI'],
    Writing: ['ZpB7-El1Syw', '0CIeQNEKM0Q', 'pSVQ-9xePzs'],
  },
  {
    year: 2023,
    round: 8,
    Speaking: ['sL0hyWKYYfo', 'SSjJFQTjzO4', '-bsuTgRwYe0', 'cleMyKMXoOs', '0ZHFyVdqznA'],
    Writing: ['zn9fBwu7Xl8', 'G7vH37Jp9dw', 'pCdt21PYOgE'],
  },
  {
    year: 2022,
    round: 7,
    Speaking: ['KuQLxKgpepU', 'cpdmZUkCGks', 'em_fLkRvZXA', 'AysDGcU7xwo', 'itTH5VWI2AE'],
    Writing: ['XVefi8eyG2M', 'z4bo1GG_nmU', 'iFl6cpgDu1g'],
  },
  {
    year: 2021,
    round: 6,
    Speaking: ['3-quFaS6iUk', 'uA9Ei56ijxw', '_Ev2vj2CAn4', 'RGWdZq8qM_8', 'KRZgK4MLkbo'],
    Writing: ['B9jRsmo_ClY', 'nZHblw-iMPk', 'x2NJi7SbB4s'],
  },
];

export function ybmTasks(release: Release, skill: Productive): PublishedTask[] {
  return questionTypes[skill].map(([range, title], i) => {
    const video = release[skill][i];
    const part = 'Câu ' + range;
    return {
      id: video,
      label: 'YBM · ' + part,
      title,
      video,
      source: ybm,
      needsContext: true,
      credit: 'ETS / YBM · Câu hỏi đã thi · Nửa cuối ' + release.year,
      detail:
        'Đợt công bố số ' +
        release.round +
        '. Chọn một câu trong video để ' +
        (skill === 'Speaking' ? 'ghi âm.' : 'viết câu trả lời.'),
      block: task(skill, part, title, 'TOEIC ' + skill + ' — ' + title + '.', [
        skill === 'Speaking'
          ? 'Record your response to the question you selected.'
          : 'Write your response to the question you selected.',
      ]),
    };
  });
}

export const publishedTasks: Record<Exam, Record<Productive, PublishedTask[]>> = {
  IELTS: {
    Speaking: [
      ieltsTask(
        'speaking-interview',
        'Part 1',
        'Phỏng vấn về quê quán và nơi ở. Các câu dưới đây thuộc nhóm câu hỏi về quê quán.',
        task(
          'Speaking',
          'Part 1',
          'Your hometown',
          'Answer the hometown section of the official interview.',
          [
            'How would you describe your hometown?',
            'Which part of it interests you most?',
            'What work do local residents do?',
            'Would you recommend living there? Explain your view.',
          ],
        ),
      ),
      ieltsTask(
        'speaking-cue-card',
        'Part 2',
        'Chuẩn bị 1 phút, sau đó nói trong 1–2 phút theo thẻ đề.',
        task(
          'Speaking',
          'Part 2',
          'A possession you value',
          'Cover its origin, how long you have owned it, its use and its personal significance.',
          ['Tell the examiner about an object that matters to you.'],
        ),
      ),
      ieltsTask(
        'speaking-discussion',
        'Part 3',
        'Thảo luận về địa vị xã hội, các thế hệ và quảng cáo.',
        task(
          'Speaking',
          'Part 3',
          'Status and advertising',
          'Discuss social values and consumer choices.',
          [
            'How do people show their social standing in your country?',
            'How does this compare with your parents’ generation?',
            'How much do advertisements shape purchasing decisions?',
          ],
        ),
      ),
    ],
    Writing: [
      ieltsTask(
        'writing-education',
        'Task 1 · Biểu đồ',
        'Bài 1A · 20 phút · Tối thiểu 150 từ. Xem biểu đồ trên phiếu gốc.',
        task(
          'Writing',
          'Task 1',
          'Further education in Britain',
          'Compare enrolment by sex and study mode in 1970/71, 1980/81 and 1990/91. Units: thousands. Approximate part-time totals for men: 1,000, 850, 900; for women: 750, 820, 1,100. Approximate full-time totals for men: 100, 150, 250; for women: 50, 200, 250.',
          [
            'Summarise the main patterns in the chart and compare the groups. Use at least 150 words.',
          ],
        ),
      ),
      ieltsTask(
        'writing-transport',
        'Task 2 · Giao thông',
        'Bài 2A · 40 phút · Tối thiểu 250 từ.',
        task(
          'Writing',
          'Task 2',
          'Cars and alternative transport',
          'The source proposes encouraging other transport options and using international legislation to regulate car ownership and use.',
          [
            'Explain how far you support these proposals. Develop your position with reasons and examples in at least 250 words.',
          ],
        ),
      ),
      ieltsTask(
        'writing-energy',
        'Task 2 · Năng lượng',
        'Bài 2B · 40 phút · Tối thiểu 250 từ.',
        task(
          'Writing',
          'Task 2',
          'Nuclear technology',
          'The prompt argues that nuclear deterrence supports peace and nuclear energy can supply inexpensive, clean power.',
          [
            'Discuss the extent to which the advantages of nuclear technology outweigh its drawbacks. Write at least 250 words.',
          ],
        ),
      ),
    ],
  },
  TOEIC: {
    Speaking: [
      etsTask(
        'ets-tv',
        'ETS · Phỏng vấn',
        5,
        'Câu 5–7, ví dụ 1. Trả lời lần lượt trong 15, 15 và 30 giây.',
        task(
          'Speaking',
          'Respond to questions',
          'Television viewing',
          'A Canadian market research firm is interviewing you about your viewing habits.',
          [
            'How frequently do you watch TV?',
            'Which types of shows do you watch?',
            'Tell the interviewer about the show you like best.',
          ],
        ),
      ),
      etsTask(
        'ets-leave',
        'ETS · Nêu ý kiến',
        7,
        'Câu 11 · Chuẩn bị 45 giây, trả lời trong 60 giây.',
        task(
          'Speaking',
          'Express an opinion',
          'Salary and time off',
          'Consider a job that offers relatively low pay but generous vacation time.',
          ['Would this job appeal to you? Explain why.'],
        ),
      ),
      ...ybmTasks(ybmReleases[0], 'Speaking'),
    ],
    Writing: [
      etsTask(
        'ets-welcome',
        'ETS · Email',
        10,
        'Câu 6–7 · Dành 10 phút cho email mẫu.',
        task(
          'Writing',
          'Email phản hồi',
          'A welcome email from Dale City',
          'You are a new resident. The town welcome committee offered help with settling in, including finding your way around and arranging utilities.',
          ['Reply to the committee and ask for at least two pieces of information.'],
        ),
      ),
      etsTask(
        'ets-job',
        'ETS · Bài luận',
        11,
        'Câu 8 · 30 phút. ETS gợi ý bài hiệu quả thường đạt ít nhất 300 từ.',
        task(
          'Writing',
          'Opinion essay',
          'Finding a job',
          'The source mentions print advertising, online job listings and recommendations from other people.',
          ['Argue for the most effective way to find employment, using reasons or examples.'],
        ),
      ),
      ...ybmTasks(ybmReleases[0], 'Writing'),
    ],
  },
};
