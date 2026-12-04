import type { UserStorage } from '../services/account';
import { lessons, photos, type Exam, type Block } from '../data/practice';
import { prepareListeningTrack } from '../services/examAudio';
import { InvalidAIResponse } from '../services/openai';
import { generate, type Spec } from './engine';

export type Paper = {
  code: string;
  exam: Exam;
  kind: 'practice' | 'test';
  mode: string;
  language: string;
  created: number;
  blocks: Block[];
};
const prefix = 'engedu:paper:v1:';
export async function readPaper(storage: UserStorage, code: string): Promise<Paper | null> {
  const raw = await storage.getItem(prefix + code);
  return raw ? (JSON.parse(raw) as Paper) : null;
}
export function newId() {
  return (
    Date.now().toString(36).toUpperCase() +
    '-' +
    Math.random().toString(36).slice(2, 9).toUpperCase()
  );
}
export function draftPaper(exam: Exam, kind: Paper['kind'], mode: string, language: string): Paper {
  return {
    code: exam + '-' + (kind === 'test' ? 'T' : 'P') + '-' + newId(),
    exam,
    kind,
    mode,
    language,
    created: Date.now(),
    blocks: [],
  };
}
export async function listPapers(storage: UserStorage, exam: Exam): Promise<Paper[]> {
  const keys = (await storage.getAllKeys()).filter((k) => k.startsWith(prefix + exam + '-'));
  if (!keys.length) return [];
  return (await storage.multiGet(keys))
    .flatMap(([, raw]) => (raw ? [JSON.parse(raw) as Paper] : []))
    .sort((a, b) => b.created - a.created);
}
const words = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
function alike(a: string, b: string) {
  if (a === b) return true;
  const left = a.split(' '),
    right = b.split(' ');
  if (
    Math.min(left.length, right.length) < 18 ||
    Math.min(left.length, right.length) / Math.max(left.length, right.length) < 0.75
  )
    return false;
  const phrases = (tokens: string[]) =>
    new Set(tokens.slice(3).map((_, i) => tokens.slice(i, i + 4).join(' ')));
  const first = phrases(left),
    second = phrases(right);
  let shared = 0;
  for (const p of first) if (second.has(p)) shared++;
  return shared / Math.max(first.size, second.size) >= 0.75;
}
function repeated(block: Block, prior: Block[], exam: Exam) {
  const source = words(block.material);
  const sourceLength = source.split(' ').length;
  const questions = (b: Block) =>
    b.questions
      .map((q) => words(q.prompt + ' ' + [...q.options].sort().join(' ')))
      .sort()
      .join(' / ');
  const listening = lessons[exam].some((l) => l.part === block.part && l.skill === 'Listening');
  const items = questions(block);
  return prior.some((prev) => {
    const other = words(prev.material);
    if (prev.part !== block.part) return sourceLength >= 40 && alike(source, other);
    if (block.part === 'Part 5' && exam === 'TOEIC')
      return block.questions.some((q) =>
        prev.questions.some((p) => words(q.prompt) === words(p.prompt)),
      );
    const sameSource = alike(source, other);
    // Standard directions and generic photo/cue-card questions recur legitimately.
    if (sameSource && (listening || sourceLength >= 25 || items === questions(prev))) return true;
    if (
      listening ||
      block.photo != null ||
      (block.questions[0].kind === 'essay' && sourceLength >= 18) ||
      ['Read aloud', 'Part 2', 'Task 1', 'Part 6'].includes(block.part)
    )
      return false;
    return alike(items, questions(prev));
  });
}
function olderBlocks(exam: Exam, archive: Paper[]) {
  return [...archive.flatMap((p) => p.blocks), ...lessons[exam].map((l) => l.sample)];
}
export async function fillPaper(
  storage: UserStorage,
  paper: Paper,
  specs: Spec[],
  progress: (value: string) => void,
  signal: AbortSignal,
  checkpoint?: (paper: Paper) => void,
) {
  const previous = olderBlocks(paper.exam, await listPapers(storage, paper.exam));
  while (paper.blocks.length < specs.length) {
    if (signal.aborted) throw Error('Đã dừng tạo đề.');
    const i = paper.blocks.length,
      spec = specs[i];
    const prior = [...paper.blocks, ...previous];
    const related = prior.filter((b) => b.part === (spec.part ?? spec.lesson.part));
    const recent = related
      .slice(0, 8)
      .map((b) => [b.title, b.material.slice(0, 110), b.questions[0].prompt.slice(0, 100)]);
    let rejected = '';
    for (let trial = 0; trial < 3; trial++) {
      progress(
        (trial ? 'Đang soạn lại phần ' : 'Đang soạn phần ') + (i + 1) + ' / ' + specs.length + '…',
      );
      const cueCard =
        paper.exam === 'IELTS' && paper.mode === 'Speaking' && spec.lesson.part === 'Part 3'
          ? paper.blocks.find((b) => b.part === 'Part 2')?.material
          : undefined;
      const context = JSON.stringify({
        paper: paper.code,
        block: i + 1,
        previous: recent,
        alreadyInTest: paper.blocks.slice(-3).map((b) => b.title),
        linkedSpeakingCueCard: cueCard,
        instruction:
          'Use different situations, facts, vocabulary, passages and questions. Maintain the requested exam format. If a speaking cue card is supplied, ask broader follow-up questions about its theme.',
        lastIssue: rejected,
      });
      let block: Block;
      try {
        let photo = spec.photo ?? spec.lesson.sample.photo;
        if (photo != null && spec.photo == null && paper.kind === 'practice') {
          const last = paper.blocks[i - 1]?.photo ?? related.find((b) => b.photo != null)?.photo;
          if (last != null) photo = (last + 1) % photos.length;
        }
        block = await generate(paper.exam, { ...spec, photo }, context, signal);
      } catch (e) {
        if (!(e instanceof InvalidAIResponse) || trial === 2 || signal.aborted) throw e;
        rejected =
          'Incorrect format or missing answer. Check directions, number of stimuli, length, speaker labels and every answer.';
        continue;
      }
      if (signal.aborted) throw Error('Đã dừng tạo đề.');
      if (!repeated(block, prior, paper.exam)) {
        paper.blocks.push(block);
        checkpoint?.({ ...paper, blocks: [...paper.blocks] });
        break;
      }
      rejected = 'Already used source or questions: ' + block.title + '. Change the content.';
      if (trial === 2)
        throw Error('AI trả về nội dung đã dùng. Hãy tiếp tục tạo đề để lấy phần mới.');
    }
  }
}
let saving: Promise<unknown> = Promise.resolve();
export async function savePaper(storage: UserStorage, paper: Paper) {
  async function persist() {
    const archived = await listPapers(storage, paper.exam);
    if (archived.some((p) => p.code === paper.code))
      throw Error('Mã đề đã tồn tại. Hãy tạo lại đề.');
    const prior = archived.flatMap((p) => p.blocks);
    const clash = paper.blocks.findIndex((b) => repeated(b, prior, paper.exam));
    if (clash >= 0) {
      paper.blocks.splice(clash);
      throw Error('Một đề vừa lưu có nội dung trùng. Chọn tiếp tục để tạo lại phần này.');
    }
    await storage.setItem(prefix + paper.code, JSON.stringify(paper));
  }
  const write = () =>
    typeof navigator !== 'undefined' && navigator.locks
      ? navigator.locks.request(prefix + paper.exam, persist)
      : persist();
  const current = saving.then(write, write);
  saving = current.catch(() => {});
  await current;
}
export async function readyBlocks(
  paper: Paper,
  progress: (s: string) => void,
  signal: AbortSignal,
) {
  const result: Block[] = [];
  const listening = new Set(
    lessons[paper.exam].filter((l) => l.skill === 'Listening').map((l) => l.part),
  );
  const needsAudio = (b: Block) =>
    (paper.mode === 'Listening' || paper.mode.endsWith('L&R')) && listening.has(b.part);
  const total = paper.blocks.filter(needsAudio).length;
  let n = 0;
  for (const [i, b] of paper.blocks.entries()) {
    if (signal.aborted) throw Error('Đã dừng chuẩn bị audio.');
    if (!needsAudio(b)) {
      result.push(b);
      continue;
    }
    progress('Đang chuẩn bị audio ' + ++n + ' / ' + total + '…');
    const extraQuestions =
      paper.exam === 'TOEIC' && ['Part 3', 'Part 4'].includes(b.part)
        ? b.questions
            .filter((q) => !words(b.material).includes(words(q.prompt)))
            .map((q) => 'Narrator: ' + q.prompt)
        : [];
    const script = [b.material, ...extraQuestions].join('\n');
    const audioRef = await prepareListeningTrack(
      paper.code + '-' + i,
      script,
      paper.language,
      signal,
    );
    result.push({ ...b, audioRef });
  }
  return result;
}
