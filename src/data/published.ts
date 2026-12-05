import type { Exam } from './practice';
import files from './published-assets.json';

type Asset = keyof typeof files;
export type Publication = {
  id: string;
  title: string;
  detail: string;
  credit: string;
  source: string;
  paper?: Asset;
  audio?: Asset;
  audioUrl?: string;
  answerKey?: string;
  pdf?: string;
  video?: string;
  companion?: string;
};
const catalogue = 'https://m.ielts.co.kr/guide/ielts_test_sample.php';
const excerpt = 'https://assets.cambridge.org/97810094/54735/excerpt/9781009454735_excerpt.pdf';
const cambridge = 'https://shop.cambridge.org/english/product/2700241558';
export const ybmReadingListening =
  'https://exam.toeic.co.kr/content/common/realQuestion.php?examCate=TOE';
function sample(
  id: string,
  title: string,
  detail: string,
  paper: Asset,
  audio?: Asset,
): Publication {
  return {
    id,
    title,
    detail,
    paper,
    audio,
    credit: 'IELTS · Bài mẫu chính thức',
    source: catalogue,
  };
}
export const cambridge19: Record<'Listening' | 'Reading', Publication> = {
  Listening: {
    id: 'cam19-l',
    title: 'IELTS 19 Academic · Test 1',
    credit: 'Cambridge · Đề đã xuất bản',
    detail:
      'Bản trích gồm 40 câu Listening. Bản thu tương ứng nằm trong Resource Bank dành cho người có sách.',
    pdf: excerpt + '#page=1',
    source: cambridge,
    companion: 'https://www.cambridgeone.org/',
  },
  Reading: {
    id: 'cam19-r',
    title: 'How tennis rackets have changed',
    detail: 'IELTS 19 Academic · Test 1 · Reading Passage 1 · Câu 1–13',
    credit: 'Cambridge · Đề đã xuất bản',
    pdf: excerpt + '#page=7',
    source: cambridge,
  },
};
const listening: Publication[] = [
  sample(
    'form',
    'Form completion',
    'Nghe bản thu số 1 và điền thông tin vào biểu mẫu.',
    'form-paper',
    'form-audio',
  ),
  sample(
    'notes',
    'Note completion',
    'Nghe bản thu số 8 và hoàn thành ghi chú trong phiếu câu hỏi.',
    'notes-paper',
    'notes-audio',
  ),
  sample(
    'choices',
    'Multiple choice',
    'Nghe bản thu số 2 và chọn đáp án.',
    'choice-paper',
    'choice-audio',
  ),
  cambridge19.Listening,
];
const reading: Publication[] = [
  cambridge19.Reading,
  sample('headings', 'Matching headings', 'Ghép từng đoạn với tiêu đề phù hợp.', 'headings-paper'),
  sample(
    'matching',
    'Matching information',
    'Xác định đoạn văn chứa thông tin trong câu hỏi.',
    'matching-paper',
  ),
];
const clips = [
  ['BnMQKSHYruM', 'fIEhxwfjimE'],
  ['6usQWF3YoV0', 'iMOpTbj6VL8', 'XYPc0tFRcYg'],
  ['zowIrkAdIVY', '6SpcXaooYq8', 'r5fRlqGnfTA'],
  ['Mb88VlW9CAE', 'zU7CFhOVljM'],
  ['Gb4T0jsyJz0', 'D1Y32trhyic', 'lqTTC8Wi4FI'],
  ['k5abm8BDaSo', '2xRH9VfBGAw'],
  ['bUy6UydvsTs', 'FqeQsOpaYS8', 'ZR3RLb77UfA', 'aFIwOA6lsPY', 'uTfloXMCUK0', 'rNK8tX4_9Nc'],
];
export const toeicPartTitles = [
  'Photographs',
  'Question–response',
  'Conversations',
  'Talks',
  'Incomplete sentences',
  'Text completion',
  'Reading comprehension',
];
export function publications(
  exam: Exam,
  skill: 'Listening' | 'Reading',
  part: string,
): Publication[] {
  if (exam === 'IELTS') return skill === 'Listening' ? listening : reading;
  const n = Number(part.replace('Part ', ''));
  return (clips[n - 1] || []).map((video, i) => ({
    id: video,
    video,
    source: ybmReadingListening,
    title: 'Part ' + n + ' · ' + toeicPartTitles[n - 1] + ' · ' + (i + 1),
    detail:
      n === 7
        ? i < 3
          ? 'Bài đọc đơn'
          : 'Nhóm nhiều văn bản'
        : 'Câu hỏi và phần hướng dẫn nằm trong video gốc của YBM.',
    credit: 'YBM · Câu hỏi TOEIC đã thi · Đợt công bố 18',
  }));
}
export { files };
