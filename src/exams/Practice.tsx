import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Check, Sparkles } from 'lucide-react-native';
import { Btn, Busy, c, Field, Notice, s, Segments, T, useSettings } from '../ui';
import { lessons, type Block, type Exam, type Skill } from '../data/practice';
import { errorText, transcribeAudio } from '../services/openai';
import { releaseUri, stopSpeech, useRecorder } from '../services/voice';
import { grade, type Grade } from './engine';
import { draftPaper, fillPaper, newId, readyBlocks, savePaper, type Paper } from './papers';
import { AnswerKey, PaperShelf } from './PaperShelf';
import { Exercise, Result } from './Exercise';
import Published, { PublicationDocument } from './Published';
import { publishedTasks } from '../data/publishedProductive';
import { usePublishedDraft } from './usePublishedDraft';

export default function Practice({ exam, skill }: { exam: Exam; skill: Skill }) {
  const options = lessons[exam].filter((l) => l.skill === skill);
  const { language } = useSettings();
  const [paper, setPaper] = useState<Paper | null>(null),
    [version, bump] = useState(0),
    [session, setSession] = useState(''),
    [preparing, setPreparing] = useState(false);
  const draft = useRef<{ paper: Paper; saved: boolean } | null>(null),
    job = useRef<AbortController | null>(null);
  const [part, setPart] = useState(options[0].part),
    [practiceBlock, setBlock] = useState<Block>(options[0].sample);
  const [source, setSource] = useState<'Bài luyện' | 'Đề đã công bố'>('Bài luyện');
  const [practiceAnswers, setPracticeAnswers] = useState<Record<string, string>>({}),
    [review, setReview] = useState(false),
    [g, setGrade] = useState<Grade | null>(null);
  const [busy, setBusy] = useState(''),
    [error, setError] = useState(''),
    [recording, setRecording] = useState(''),
    [clip, setClip] = useState<{ uri: string; id: string } | null>(null);
  const recorder = useRecorder(),
    live = useRef(true),
    lock = useRef(false);
  const catalogue = skill === 'Speaking' || skill === 'Writing' ? publishedTasks[exam][skill] : [];
  const [publishedIndex, setPublishedIndex] = useState(0);
  const publication = source === 'Đề đã công bố' ? catalogue[publishedIndex] : undefined;
  const saved = usePublishedDraft(publication?.id);
  const block = publication?.block ?? practiceBlock;
  const answers = publication ? saved.draft.answers : practiceAnswers;
  const canAssess = !publication?.needsContext || !!saved.draft.context.trim();
  function setAnswers(next: Record<string, string>) {
    if (publication) saved.update({ answers: next });
    else setPracticeAnswers(next);
  }
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
      job.current?.abort();
      void stopSpeech();
    };
  }, []);
  function clearFeedback() {
    void stopSpeech();
    setReview(false);
    setGrade(null);
    setError('');
    if (clip) releaseUri(clip.uri);
    setClip(null);
  }
  function reset(next: Block) {
    clearFeedback();
    setBlock(next);
    setPracticeAnswers({});
  }
  async function openPaper(existing?: Paper) {
    await run('Đang mở đề…', async () => {
      const controller = new AbortController();
      job.current = controller;
      setPreparing(true);
      try {
        if (existing) draft.current = { paper: existing, saved: true };
        const work = (draft.current ??= {
          paper: draftPaper(exam, 'practice', skill, language),
          saved: false,
        });
        const progress = (message: string) => {
          if (live.current) setBusy(message);
        };
        if (!work.saved) {
          const lesson = options.find((l) => l.part === part)!;
          const count =
            !objective || part === 'Part 1'
              ? 1
              : exam === 'IELTS' && skill === 'Listening'
                ? 10
                : part === 'Part 6'
                  ? 4
                  : 3;
          await fillPaper(work.paper, [{ lesson, count }], progress, controller.signal);
          await savePaper(work.paper);
          work.saved = true;
          if (live.current) bump((n) => n + 1);
        }
        const [next] = await readyBlocks(work.paper, progress, controller.signal);
        if (!live.current || controller.signal.aborted) return;
        reset(next);
        setPaper(work.paper);
        setSession(newId());
        setPart(next.part);
        draft.current = null;
      } finally {
        if (live.current) setPreparing(false);
      }
    });
  }
  async function run(label: string, work: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(label);
    setError('');
    try {
      await work();
    } catch (e) {
      if (live.current) setError(errorText(e));
    } finally {
      lock.current = false;
      if (live.current) setBusy('');
    }
  }
  async function transcribe(uri: string, id: string) {
    setClip({ uri, id });
    const text = await transcribeAudio(uri);
    releaseUri(uri);
    if (live.current) {
      const complete = { ...answers, [id]: text };
      setAnswers(complete);
      setClip(null);
      setGrade(null);
      if (canAssess && block.questions.every((_, i) => complete['0.' + i]?.trim())) {
        setBusy('Đang chấm phần nói…');
        await assess(complete);
      }
    }
  }
  function record(id: string) {
    void run(recording ? 'Đang chuyển giọng nói thành văn bản…' : 'Đang mở micro…', async () => {
      if (recorder.recording.current) {
        const uri = await recorder.stop();
        setRecording('');
        if (uri) await transcribe(uri, id);
      } else {
        await recorder.start();
        setRecording(id);
      }
    });
  }
  const objective = skill === 'Listening' || skill === 'Reading';
  async function assess(work: Record<string, string>) {
    const result = await grade({
      id: 'practice',
      exam,
      mode: skill,
      start: 0,
      end: 0,
      locked: true,
      blocks: [
        publication?.needsContext
          ? {
              ...block,
              material:
                block.material +
                '\nSelected source question and relevant details:\n' +
                saved.draft.context.trim(),
            }
          : block,
      ],
      answers: work,
    });
    if (live.current) setGrade(result);
  }
  if (g)
    return (
      <View style={{ gap: 14 }}>
        <Result grade={g} />
        {!publication && paper && (
          <>
            <T>Mã đề · {paper.code}</T>
            <AnswerKey blocks={paper.blocks} />
            <Btn label="Làm lại đề này" disabled={!!busy} onPress={() => void openPaper(paper)} />
            {!!busy && <Busy text={busy} />}
            <Notice message={error} />
          </>
        )}
        <Btn label="Xem lại bài làm" onPress={() => setGrade(null)} />
      </View>
    );
  return (
    <View style={{ gap: 13 }}>
      <Segments
        items={['Bài luyện', 'Đề đã công bố'] as const}
        value={source}
        onChange={(v) => {
          if (lock.current || recording || v === source) return;
          clearFeedback();
          setSource(v);
        }}
      />
      {(source === 'Bài luyện' || (objective && exam === 'TOEIC')) && (
        <Segments
          items={options.map((l) => l.part)}
          value={part}
          onChange={(p) => {
            if (lock.current || recording) return;
            setPart(p);
            setPaper(null);
            draft.current = null;
            reset(options.find((l) => l.part === p)!.sample);
          }}
        />
      )}
      {source === 'Đề đã công bố' && (skill === 'Listening' || skill === 'Reading') ? (
        <Published key={exam + skill + part} exam={exam} skill={skill} part={part} />
      ) : (
        <>
          {publication ? (
            <>
              <Segments
                items={catalogue.map((item) => item.label)}
                value={publication.label}
                onChange={(label) => {
                  if (lock.current || recording || label === publication.label) return;
                  clearFeedback();
                  setPublishedIndex(catalogue.findIndex((item) => item.label === label));
                }}
              />
              <PublicationDocument key={publication.id} item={publication} />
              {publication.needsContext && (
                <View style={{ gap: 5 }}>
                  <T weight="strong">Câu hỏi bạn chọn trong video</T>
                  <Field
                    accessibilityLabel="Câu hỏi trong video"
                    multiline
                    editable={saved.ready && !busy && !recording}
                    placeholder="Tóm tắt câu hỏi và các dữ kiện cần dùng để AI chấm sát đề."
                    value={saved.draft.context}
                    onChangeText={(context) => saved.update({ context })}
                  />
                </View>
              )}
              <Notice message={saved.error} />
            </>
          ) : (
            <View style={[s.wrap, { justifyContent: 'space-between' }]}>
              <T size={13} color={c.soft}>
                {exam} · {skill}
                {paper ? ' · Mã đề ' + paper.code : ''}
              </T>
              <Btn
                small
                icon={Sparkles}
                label={draft.current ? 'Tiếp tục chuẩn bị bài' : 'Tạo bài mới với AI'}
                disabled={!!busy || !!recording}
                onPress={() => void openPaper()}
              />
            </View>
          )}
          {!publication && (
            <PaperShelf
              kind="practice"
              exam={exam}
              mode={skill}
              open={(p) => void openPaper(p)}
              disabled={!!busy || !!recording}
              version={version}
            />
          )}
          {!preparing && (
            <>
              <Exercise
                key={publication?.id ?? session + part + block.title}
                hideHeading={!!publication}
                block={block}
                prefix="0"
                sessionId={
                  paper && !publication
                    ? paper.code + '-' + session
                    : 'practice-' + exam + '-' + part
                }
                first={
                  exam === 'IELTS' && skill === 'Listening'
                    ? (Number(part.slice(-1)) - 1) * 10 + 1
                    : 1
                }
                answers={answers}
                change={(id, v) => {
                  setAnswers({ ...answers, [id]: v });
                  setReview(false);
                  setGrade(null);
                }}
                listening={skill === 'Listening'}
                review={review}
                record={record}
                recording={recording}
                busy={!!busy}
                locked={!!busy || (!!publication && !saved.ready)}
              />
              {review && !publication && paper && (
                <Btn
                  label="Làm lại đề này"
                  onPress={() => void openPaper(paper)}
                  disabled={!!busy}
                />
              )}
              {clip && (
                <Btn
                  small
                  label="Thử chuyển văn bản lại"
                  onPress={() =>
                    void run('Đang xử lý bản ghi…', () => transcribe(clip.uri, clip.id))
                  }
                />
              )}
              <Btn
                icon={Check}
                variant="main"
                label={objective ? 'Kiểm tra đáp án' : 'Hoàn thành và xem điểm'}
                disabled={
                  !!busy ||
                  !!recording ||
                  !canAssess ||
                  !Object.values(answers).some((v) => v.trim())
                }
                onPress={() => {
                  if (objective) setReview(true);
                  else void run('Đang nhận xét bài làm…', () => assess(answers));
                }}
              />
            </>
          )}
          {!!busy && <Busy text={busy} />}
          <Notice message={error} />
        </>
      )}
    </View>
  );
}
