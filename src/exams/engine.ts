import { askGPTJSON, InvalidAIResponse } from '../services/openai';
import {
  lessons,
  photos,
  type Block,
  type Exam,
  type Lesson,
  type Question,
  type Skill,
} from '../data/practice';

export type Spec = {
  lesson: Lesson;
  count: number;
  photo?: number;
  guide?: string;
  part?: string;
  optionCount?: number;
};
export function practicePlan(exam: Exam, lesson: Lesson): Spec[] {
  if (exam === 'TOEIC' && lesson.skill === 'Listening' && lesson.part === 'Part 1') {
    return Array.from({ length: 6 }, () => ({ lesson, count: 1 }));
  }
  if (exam === 'TOEIC' && lesson.skill === 'Listening' && lesson.part === 'Part 2') {
    return [{ lesson, count: 10 }];
  }
  if (lesson.skill === 'Speaking' || lesson.skill === 'Writing') return [{ lesson, count: 1 }];
  if (exam === 'IELTS' && lesson.skill === 'Listening') return [{ lesson, count: 10 }];
  return [{ lesson, count: lesson.part === 'Part 6' ? 4 : 3 }];
}
export const modes: Record<Exam, string[]> = {
  IELTS: ['Listening', 'Speaking', 'Reading', 'Writing'],
  TOEIC: ['Mini-Test L&R', 'Full-Format L&R', 'Speaking', 'Writing'],
};
export function duration(exam: Exam, mode: string) {
  if (exam === 'IELTS')
    return ({ Listening: 30, Speaking: 12, Reading: 60, Writing: 60 } as Record<string, number>)[
      mode
    ];
  return (
    { 'Mini-Test L&R': 45, 'Full-Format L&R': 120, Speaking: 20, Writing: 60 } as Record<
      string,
      number
    >
  )[mode];
}
export function makePlan(exam: Exam, mode: string) {
  const bank = lessons[exam],
    plan: Spec[] = [];
  const add = (part: string, count: number, extra: Partial<Spec> = {}) => {
    const lesson = bank.find((l) => l.part === part);
    if (!lesson) throw Error('Unknown part ' + part);
    plan.push({ lesson, count, ...extra });
  };
  if (exam === 'IELTS') {
    if (mode === 'Listening')
      for (let i = 1; i <= 4; i++)
        add('Section ' + i, 10, {
          guide:
            'Develop a complete section of roughly 500–650 spoken words with ten questions in listening order.',
        });
    if (mode === 'Reading')
      for (const [i, p] of [
        'True / False / Not Given',
        'Matching Headings',
        'Multiple Choice',
      ].entries())
        add(p, [13, 13, 14][i], {
          guide:
            'Write one complete academic passage of 700–900 words in labelled paragraphs A–G. Use 2–3 consecutive task groups including ' +
            p +
            ' and other IELTS reading question types, with evidence for each answer.',
        });
    if (mode === 'Writing') {
      add('Task 1', 1);
      add('Task 2', 1);
    }
    if (mode === 'Speaking') {
      add('Part 1', 4);
      add('Part 2', 1);
      add('Part 3', 4, {
        part: 'Part 3',
        guide: 'Ask broader analytical questions linked to the supplied Part 2 cue card theme.',
      });
    }
  } else if (mode.endsWith('L&R')) {
    const full = mode.startsWith('Full');
    for (let i = 0; i < (full ? 6 : 2); i++) add('Part 1', 1, { photo: i });
    for (const n of full ? [5, 5, 5, 5, 5] : [5])
      add('Part 2', n, {
        optionCount: 3,
        guide:
          'Produce numbered independent questions, each with exactly three spoken replies A/B/C in the transcript, and letter-only choices for each number.',
      });
    for (let i = 0; i < (full ? 13 : 2); i++) add('Part 3', 3);
    for (let i = 0; i < (full ? 10 : 2); i++) add('Part 4', 3);
    for (const n of full ? [10, 10, 10] : [6]) add('Part 5', n);
    for (let i = 0; i < (full ? 4 : 1); i++) add('Part 6', 4);
    const counts = full ? [2, 2, 2, 3, 3, 3, 3, 3, 4, 4, 5, 5, 5, 5, 5] : [3, 3, 4];
    counts.forEach((n, i) =>
      add('Part 7', n, {
        guide:
          full && i >= 10
            ? 'Use exactly ' +
              (i < 12 ? 'two' : 'three') +
              ' linked documents with distinct titles. Require cross-referencing in at least one question.'
            : !full && i === counts.length - 1
              ? 'Use two related business documents and ask at least one cross-reference question.'
              : 'Use one complete workplace document and ask about its purpose, a detail or a reasonable inference.',
      }),
    );
  } else if (mode === 'Writing') {
    for (let i = 0; i < 5; i++) add('Viết câu', 1, { photo: i });
    add('Email phản hồi', 1);
    add('Email phản hồi', 1);
    add('Email phản hồi', 1, {
      part: 'Opinion essay',
      guide:
        'TOEIC Writing question 8. Provide an opinion essay prompt. Request reasons, examples and about 300 words.',
    });
  } else {
    add('Read aloud', 1);
    add('Read aloud', 1);
    for (let i = 0; i < 2; i++)
      add('Respond to questions', 1, {
        part: 'Describe a picture',
        photo: i,
        guide: 'Ask the learner to describe the photograph in detail.',
      });
    add('Respond to questions', 3);
    add('Respond to questions', 3, {
      part: 'Use supplied information',
      guide:
        'Provide a complete conference timetable, then ask three spoken questions about its details.',
    });
    add('Express an opinion', 1);
  }
  return plan;
}
export async function generate(exam: Exam, spec: Spec, context = '', signal?: AbortSignal) {
  const { lesson, count } = spec;
  const photo = spec.photo ?? lesson.sample.photo;
  const skill = lesson.skill;
  const instruction =
    (spec.part ? spec.guide : lesson.guide + ' ' + (spec.guide ?? '')) ?? lesson.guide;
  const type = skill === 'Speaking' ? 'spoken' : skill === 'Writing' ? 'essay' : 'choice or gap';
  const choiceCount =
    exam === 'TOEIC' && (skill === 'Listening' || skill === 'Reading')
      ? (spec.optionCount ?? (lesson.part === 'Part 2' ? 3 : 4))
      : undefined;
  let format = '';
  if (skill === 'Listening') {
    format =
      'Order answers chronologically. Write natural spoken English with contractions, realistic rephrasing and occasional self-correction. Keep stage directions, answer keys and question explanations out of the recording. ';
    if (lesson.part === 'Part 2')
      format +=
        'For each item, put the complete spoken question or statement on its own line before the replies. Start the three spoken replies on the following line, labelled A., B., C. Use only the letters A, B, C in options. ';
    if (lesson.part === 'Part 1')
      format +=
        'Put the four descriptions in material, labelled A. through D. Return only the letters A, B, C, D in options. ';
    if (['Section 1', 'Section 3', 'Part 2', 'Part 3'].includes(lesson.part))
      format +=
        'Put each turn on a new line as Name: dialogue, using consistent short English names for two or at most three speakers. ';
    else
      format +=
        'Use one narrator. Preserve the pauses between announcements or lettered statements with separate lines. ';
    if (exam === 'IELTS' && count >= 10)
      format +=
        'Build a complete 500–650 word section. Group consecutive questions by task with the same instruction (including the exact word limit for completion). ';
  } else if (skill === 'Reading') {
    format =
      exam === 'IELTS'
        ? 'Use an original Academic Reading passage with a title and clearly separated, lettered paragraphs. For a short practice set supply 250–400 words. For a full passage follow the longer length specified above. Every question must be solvable from the passage. Group consecutive tasks and use authentic directions, including word limits. '
        : lesson.part === 'Part 5'
          ? 'Put exactly one ___ in each independent sentence in prompt. Put the common directions in material. '
          : lesson.part === 'Part 6'
            ? 'Provide one complete email, memo, notice or article containing the numbered markers [1], [2], [3], [4] in order. Refer to the corresponding marker in every prompt, and include one whole-sentence insertion with four full-sentence choices. '
            : 'Preserve the document layout with line breaks, senders, subject lines, headings or dates as appropriate. Use plausible paraphrases for distractors. ';
  }
  const obj = await askGPTJSON<Block>(
    'Create an original ' +
      exam +
      ' ' +
      skill +
      ' exercise in English. ' +
      instruction +
      ' ' +
      format +
      (choiceCount
        ? ' Every item must be multiple choice with exactly ' + choiceCount + ' alternatives.'
        : '') +
      ' JSON {title:string,material:string,questions:[{kind,prompt:string,instruction?:string,group?:string,options:string[],answer:string,explanation:string}]}. Exactly ' +
      count +
      ' questions. Give each gap prompt a single inline ___ at the missing word. Put directions and word limits in instruction and repeat the same instruction verbatim for all questions in that task group. Use group only for a short notes subsection heading. For paragraph matching, put the labels in each question’s options and letter the paragraphs in material. Kind must be ' +
      (choiceCount ? 'choice' : type) +
      '. For listening material is the complete English transcript, clearly numbered if multiple stimuli. For TOEIC Parts 3 and 4 include the three questions in spoken order after the conversation/talk. For reading material contains the whole passage. For speaking and writing supply all source data. For choices use actual option text as answer. In TOEIC Listening Parts 1 and 2 the options and answer are letters only. Gaps use | between acceptable spellings. For spoken/essay use empty options, an English model response in answer and Vietnamese guidance in explanation. For all objective items explain the evidence and distractors in Vietnamese. Check every key against the passage, recording or task, and check that only one choice fits. Each item must test a distinct detail. Keep solutions out of the visible materials. Never reproduce a published test.',
    JSON.stringify({
      part: spec.part ?? lesson.part,
      photograph: photo == null ? undefined : photos[photo].description,
      context,
    }),
    signal,
  );
  if (
    exam === 'TOEIC' &&
    skill === 'Listening' &&
    ['Part 1', 'Part 2'].includes(lesson.part) &&
    typeof obj?.material === 'string' &&
    Array.isArray(obj.questions)
  ) {
    if (!normalizeSpokenOptions(obj, choiceCount!))
      throw new InvalidAIResponse(
        'Bộ đề AI chưa khớp giữa lựa chọn, đáp án và bản đọc. Vui lòng thử lại.',
      );
  }
  if (
    !obj ||
    typeof obj.title !== 'string' ||
    typeof obj.material !== 'string' ||
    !obj.title.trim() ||
    !obj.material.trim() ||
    !Array.isArray(obj.questions) ||
    obj.questions.length !== count ||
    !obj.questions.every(
      (q) =>
        validQuestion(q, skill) &&
        (!choiceCount || (q.kind === 'choice' && q.options.length === choiceCount)) &&
        (exam !== 'TOEIC' || lesson.part !== 'Part 5' || /_{3,}/.test(q.prompt)),
    ) ||
    !validFormat(obj, exam, spec)
  )
    throw new InvalidAIResponse('Bộ đề AI chưa đủ câu hoặc đáp án. Vui lòng thử lại.');
  return {
    title: obj.title,
    material: obj.material,
    questions: obj.questions,
    part: spec.part ?? lesson.part,
    photo,
  };
}
// Providers sometimes repeat the spoken alternatives in options. Only hide that text
// when its letter, position and wording agree with the corresponding recording.
function normalizeSpokenOptions(block: Block, count: number) {
  const matches = [...block.material.matchAll(/(?:^|[\s:])\(?([A-D])(?:\)|[.:])(?=\s)/gm)];
  if (matches.length !== count * block.questions.length) return false;
  const plain = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  for (const [n, q] of block.questions.entries()) {
    if (!Array.isArray(q?.options) || q.options.length !== count || typeof q.answer !== 'string')
      return false;
    if (count === 3) {
      const lastReply = n ? matches[n * count - 1] : undefined;
      const beforeA = block.material.slice(
        lastReply ? lastReply.index! + lastReply[0].length : 0,
        matches[n * count].index,
      );
      const lines = beforeA.trim().split(/\r?\n/);
      // From the second item on, the first line still belongs to the previous C reply.
      const stimulus = lines
        .slice(lastReply ? 1 : 0)
        .map((line) => line.replace(/^\s*[A-Za-z][\w '-]*:\s*/, '').trim())
        .filter((line) => !/^(?:(?:question|number|item)\s+)?\d+[.:)]?$/i.test(line))
        .join(' ');
      if (!/[a-z]/i.test(stimulus)) return false;
    }
    const letters = Array.from({ length: count }, (_, i) => String.fromCharCode(65 + i));
    let valid = true;
    const texts = q.options.map((opt, i) => {
      if (typeof opt !== 'string') {
        valid = false;
        return '';
      }
      const letter = letters[i],
        token = matches[n * count + i];
      if (token[1] !== letter) {
        valid = false;
        return '';
      }
      const label = /^\s*\(?([A-D])(?:\)|[.:])(?:\s|$)/.exec(opt);
      if (label && label[1] !== letter) valid = false;
      const text = plain(label ? opt.slice(label[0].length) : opt);
      const spoken = plain(
        block.material
          .slice(token.index! + token[0].length, matches[n * count + i + 1]?.index)
          .trim()
          .split(/\r?\n/)[0]
          .replace(/^[A-Za-z][\w '-]*:\s*/, ''),
      );
      if (!spoken || (opt.trim() !== letter && (!text || !(spoken + ' ').startsWith(text + ' '))))
        valid = false;
      return text;
    });
    if (!valid) return false;
    let idx = letters.indexOf(q.answer.trim().toUpperCase());
    if (idx < 0) idx = q.options.findIndex((o) => plain(o) === plain(q.answer));
    if (idx < 0) idx = texts.indexOf(plain(q.answer));
    if (idx < 0) return false;
    q.options = letters;
    q.answer = letters[idx];
  }
  return true;
}
function validFormat(block: Block, exam: Exam, { lesson, count }: Spec) {
  const { part, skill } = lesson;
  if (exam === 'TOEIC' && part === 'Part 6')
    return block.questions.every(
      (q, i) =>
        block.material.includes('[' + (i + 1) + ']') &&
        typeof q?.prompt === 'string' &&
        q.prompt.includes('[' + (i + 1) + ']'),
    );
  if (exam === 'TOEIC' && part === 'Part 5')
    return new Set(block.questions.map((q) => normalize(q.prompt))).size === count;
  if (exam !== 'IELTS') return true;
  if (skill === 'Listening') {
    if (count >= 10 && block.material.trim().split(/\s+/).length < 350) return false;
    if (
      ['Section 1', 'Section 3'].includes(part) &&
      new Set(Array.from(block.material.matchAll(/^([A-Za-z][A-Za-z '-]{0,39}):/gm), (m) => m[1]))
        .size < 2
    )
      return false;
    if (part === 'Section 4')
      return block.questions.every(
        (q) =>
          q?.kind === 'gap' &&
          typeof q.answer === 'string' &&
          q.answer.split('|').every((a) => a.trim().split(/\s+/).length === 1),
      );
  }
  if (skill === 'Reading') {
    if (block.material.trim().split(/\s+/).length < (count >= 10 ? 600 : 180)) return false;
    if (!/(?:^|\n)\s*(?:Paragraph\s+)?\(?B(?:[).:\s]|$)/i.test(block.material)) return false;
    if (
      part === 'True / False / Not Given' &&
      !block.questions.some(
        (q) =>
          Array.isArray(q?.options) &&
          ['true', 'false', 'not given'].every((v) =>
            q.options.some((o) => typeof o === 'string' && o.trim().toLowerCase() === v),
          ),
      )
    )
      return false;
  }
  return true;
}
function validQuestion(q: Question, skill: Skill) {
  if (
    !q ||
    typeof q.prompt !== 'string' ||
    !q.prompt.trim() ||
    !Array.isArray(q.options) ||
    !q.options.every((v) => typeof v === 'string') ||
    typeof q.answer !== 'string' ||
    typeof q.explanation !== 'string' ||
    (q.group != null && typeof q.group !== 'string') ||
    (q.instruction != null && typeof q.instruction !== 'string')
  )
    return false;
  if (!q.answer.trim() || !q.explanation.trim()) return false;
  if (skill === 'Writing') return q.kind === 'essay' && !q.options.length;
  if (skill === 'Speaking') return q.kind === 'spoken' && !q.options.length;
  if (q.kind === 'gap')
    return (
      !q.options.length &&
      q.answer.split('|').every((a) => a.trim()) &&
      q.prompt.match(/_{3,}/g)?.length === 1
    );
  return (
    q.kind === 'choice' &&
    q.options.length >= 2 &&
    q.options.every((v) => v.trim()) &&
    new Set(q.options.map(normalize)).size === q.options.length &&
    q.options.includes(q.answer)
  );
}
export type Attempt = {
  id: string;
  exam: Exam;
  mode: string;
  start: number;
  end: number;
  blocks: Block[];
  answers: Record<string, string>;
  locked: boolean;
};
export function phase(a: Attempt, now: number) {
  if (a.exam === 'IELTS' && a.mode === 'Speaking') {
    const elapsed = (now - a.start) / 1000;
    if (elapsed < 240)
      return { label: 'Part 1', indices: [0], edge: a.start + 240000, prep: false };
    if (elapsed < 300)
      return { label: 'Part 2 · Chuẩn bị', indices: [1], edge: a.start + 300000, prep: true };
    if (elapsed < 420)
      return { label: 'Part 2 · Trình bày', indices: [1], edge: a.start + 420000, prep: false };
    return { label: 'Part 3', indices: [2], edge: a.end, prep: false };
  }
  const all = a.blocks.map((_, i) => i);
  if (a.exam === 'TOEIC' && a.mode.endsWith('L&R')) {
    const split = a.start + (a.mode.startsWith('Full') ? 45 : 17) * 60000;
    const listening = now < split;
    return {
      label: listening ? 'Listening' : 'Reading',
      indices: all.filter((i) => /^Part [1-4]$/.test(a.blocks[i].part) === listening),
      edge: listening ? split : a.end,
      prep: false,
    };
  }
  return { label: a.mode, indices: all, edge: a.end, prep: false };
}
export const normalize = (v: string) =>
  v
    .trim()
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[.!?]+$/g, '')
    .replace(/\s+/g, ' ');
export const correct = (value: string, answer: string) =>
  answer.split('|').some((a) => normalize(a) === normalize(value));
export type Criterion = { name: string; score: string; feedback: string };
export type Grade = {
  corrections?: { original: string; revised: string; reason: string }[];
  score: number;
  max: number;
  summary: string;
  criteria: Criterion[];
  errors: string[];
  plan: string[];
  model: string;
};
export function objective(a: Attempt) {
  const groups: Record<string, { right: number; total: number }> = {},
    errors: string[] = [];
  a.blocks.forEach((b, i) =>
    b.questions.forEach((q, j) => {
      if (q.kind !== 'choice' && q.kind !== 'gap') return;
      const part = (groups[b.part] ??= { right: 0, total: 0 });
      part.total++;
      const answer = a.answers[i + '.' + j] ?? '';
      if (answer.trim() && correct(answer, q.answer)) part.right++;
      else
        errors.push(
          b.part +
            ' · ' +
            q.prompt +
            ' — Bạn: ' +
            (answer || 'Bỏ trống') +
            '. Đáp án: ' +
            q.answer +
            '. ' +
            q.explanation,
        );
    }),
  );
  const stats = Object.values(groups);
  if (!stats.length) return null;
  const total = stats.reduce((s, x) => s + x.total, 0),
    right = stats.reduce((s, x) => s + x.right, 0);
  let score: number;
  if (a.exam === 'TOEIC') {
    const section = (listening: boolean) => {
      let n = 0,
        r = 0;
      for (const [name, g] of Object.entries(groups))
        if (/^Part [1-4]$/.test(name) === listening) {
          n += g.total;
          r += g.right;
        }
      return 5 + 5 * Math.round((98 * r) / Math.max(n, 1));
    };
    score = section(true) + section(false);
  } else {
    const boundaries =
      a.mode === 'Listening'
        ? [0, 1, 2, 3, 4, 6, 8, 10, 13, 16, 18, 23, 26, 30, 32, 35, 37, 39]
        : [0, 1, 2, 3, 4, 6, 8, 10, 13, 15, 19, 23, 26, 30, 33, 35, 37, 39];
    const raw = (40 * right) / total;
    score = right === 0 ? 0 : Math.max(1, boundaries.filter((n) => n <= raw).length / 2);
  }
  return { groups, errors, score, total, right };
}
export async function grade(a: Attempt, local = objective(a)): Promise<Grade> {
  const max = a.exam === 'IELTS' ? 9 : a.mode.endsWith('L&R') ? 990 : 200;
  if (local)
    return {
      score: local.score,
      max,
      summary: 'Bạn làm đúng ' + local.right + ' / ' + local.total + ' câu theo đáp án của đề.',
      criteria: Object.entries(local.groups).map(([name, g]) => ({
        name,
        score: g.right + '/' + g.total,
        feedback: 'Số câu trả lời đúng.',
      })),
      errors: local.errors,
      plan: [],
      model: '',
    };
  if (!Object.values(a.answers).some((x) => x.trim()))
    return {
      score: 0,
      max,
      summary: 'Bài nộp chưa có câu trả lời.',
      criteria: [],
      errors: [],
      plan: ['Làm một bài luyện từng phần rồi thi lại.'],
      model: '',
    };
  const work = a.blocks.map((b, i) => ({
    part: b.part,
    source: b.material,
    prompts: b.questions.map((q, j) => ({
      question: q.prompt,
      response: a.answers[i + '.' + j] ?? '',
    })),
  }));
  return examinerFeedback(a.exam, a.mode, max, { mode: a.mode, work }, Object.values(a.answers));
}

export function explainObjective(
  exam: Exam,
  mode: string,
  result: Grade,
  raw: NonNullable<ReturnType<typeof objective>>['groups'],
) {
  return examinerFeedback(
    exam,
    mode,
    result.max,
    { mode, raw, score: result.score, examples: result.errors.slice(0, 16) },
    [],
    result,
  );
}

async function examinerFeedback(
  exam: Exam,
  mode: string,
  max: number,
  data: object,
  answers: string[],
  local?: Grade,
): Promise<Grade> {
  const rubric = local
    ? 'Explain the supplied answer-key results by section and suggest targeted practice.'
    : exam === 'IELTS'
      ? mode === 'Speaking'
        ? 'Fluency/coherence, lexical resource, grammatical range/accuracy, pronunciation. Only a transcript is available: label pronunciation unassessed and do not infer it or temporal fluency. Estimate provisional score from observable evidence.'
        : 'Score each task on task achievement/response, coherence/cohesion, lexical resource, grammatical range/accuracy. Weight Task 2 twice Task 1 in the overall score. Include the four criteria per task.'
      : 'Use TOEIC-style criteria relevant to each question type, detailed feedback by Part, and 0–200 for each productive skill. Never assess acoustic pronunciation from text.';
  const r = await askGPTJSON<Grade>(
    'Act as a practice ' +
      exam +
      ' examiner. ' +
      rubric +
      ' Return Vietnamese feedback as JSON {score:number, summary:string, criteria:[{name:string,score:string,feedback:string}],corrections:[{original:string,revised:string,reason:string}],errors:string[],plan:string[],model:string}. For Speaking and Writing quote exact English excerpts from the learner response in original, give a corrected English version in revised, and explain the grammatical, lexical or expressive change in Vietnamese in reason. Include only genuine issues. Use [] if the response has no errors. Explain strengths and priorities in summary. Provide an English model response. For a single practice task assess only the supplied work. IELTS speaking model targets Band 7.5+. Give unanswered items zero. Maximum ' +
      max +
      '.',
    JSON.stringify(data),
  );
  if (
    (!local &&
      (!Array.isArray(r.corrections) ||
        !r.corrections.every(
          (x) =>
            x && [x.original, x.revised, x.reason].every((t) => typeof t === 'string' && t.trim()),
        ))) ||
    !Number.isFinite(r.score) ||
    typeof r.summary !== 'string' ||
    typeof r.model !== 'string' ||
    !Array.isArray(r.criteria) ||
    !r.criteria.every(
      (x) =>
        x &&
        typeof x.name === 'string' &&
        typeof x.score === 'string' &&
        typeof x.feedback === 'string',
    ) ||
    ![r.errors, r.plan].every((x) => Array.isArray(x) && x.every((y) => typeof y === 'string'))
  )
    throw Error('Nhận xét AI chưa đầy đủ. Hãy chấm lại bài đã lưu.');
  const bounded = Math.max(0, Math.min(max, r.score));
  return {
    ...r,
    max,
    score:
      local?.score ?? (max === 9 ? Math.round(bounded * 2) / 2 : Math.round(bounded / 10) * 10),
    errors: local?.errors ?? r.errors,
    corrections: local
      ? []
      : r.corrections?.filter((x) =>
          answers.some((v) => normalize(v).includes(normalize(x.original))),
        ),
  };
}
