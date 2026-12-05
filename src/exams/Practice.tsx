import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Check, Sparkles } from 'lucide-react-native';
import { Btn, Busy, c, Field, Notice, s, Segments, T, useSettings } from '../ui';
import { lessons, type Exam, type Skill } from '../data/practice';
import { AIRateLimit, errorText, transcribeAudio } from '../services/openai';
import { dropClip, keepClip, readClip } from '../services/examAudio';
import { releaseUri, stopSpeech, useRecorder } from '../services/voice';
import { grade, practicePlan, type Grade } from './engine';
import { draftPaper, fillPaper, newId, readyBlocks, savePaper, type Paper } from './papers';
import { AnswerKey, PaperShelf } from './PaperShelf';
import { Exercise, Result } from './Exercise';
import Published, { AnswerSheet, PublicationDocument } from './Published';
import { PastPaperShelf } from './PastPaperShelf';
import type { ArchiveEntry } from '../data/pastPapers';
import { publishedTasks } from '../data/publishedProductive';
import { usePracticeDraft } from './usePracticeDraft';
import { useUserStorage } from '../services/account';

type PracticeSource = 'Bài luyện' | 'Kho đề các năm' | 'Đề đã công bố';
export default function Practice({
  exam,
  skill,
  archiveInitiallyOpen,
  onArchiveChange,
}: {
  exam: Exam;
  skill: Skill;
  archiveInitiallyOpen: boolean;
  onArchiveChange: (open: boolean) => void;
}) {
  const storage = useUserStorage();
  const options = lessons[exam].filter((l) => l.skill === skill);
  const { language } = useSettings();
  const [paper, setPaper] = useState<Paper | null>(null),
    [version, bump] = useState(0),
    [session, setSession] = useState(''),
    [preparing, setPreparing] = useState(false);
  const draft = useRef<{ paper: Paper; saved: boolean } | null>(null),
    job = useRef<AbortController | null>(null);
  const [part, setPart] = useState(options[0].part),
    [page, setPage] = useState(0),
    [sampleOpen, setSampleOpen] = useState(false);
  const [source, setSource] = useState<PracticeSource>(
    archiveInitiallyOpen ? 'Kho đề các năm' : 'Bài luyện',
  );
  const [archive, setArchive] = useState<ArchiveEntry | null>(null);
  const [practiceAnswers, setPracticeAnswers] = useState<Record<string, string>>({}),
    [review, setReview] = useState(false),
    [g, setGrade] = useState<Grade | null>(null);
  const [busy, setBusy] = useState(''),
    [error, setError] = useState(''),
    [recording, setRecording] = useState('');
  const recorder = useRecorder(),
    live = useRef(true),
    lock = useRef(false);
  const catalogue = skill === 'Speaking' || skill === 'Writing' ? publishedTasks[exam][skill] : [];
  const [publishedIndex, setPublishedIndex] = useState(0);
  const inArchive = source === 'Kho đề các năm';
  const publication =
    inArchive && archive && 'block' in archive.item
      ? archive.item
      : source === 'Đề đã công bố'
        ? catalogue[publishedIndex]
        : undefined;
  const objective = skill === 'Listening' || skill === 'Reading';
  const draftId =
    publication?.id ??
    (objective || inArchive
      ? undefined
      : 'practice:' + (paper?.code ?? [exam, skill, part].join(':')));
  const saved = usePracticeDraft(draftId);
  const lesson = options.find((l) => l.part === part)!;
  const block = publication?.block ?? paper?.blocks[page] ?? lesson.sample;
  const inExercise = !!publication || !!paper || sampleOpen;
  const previousSample =
    !objective &&
    !paper &&
    (Object.values(saved.draft.answers).some((v) => v.trim()) ||
      Object.keys(saved.draft.clips).length > 0);
  const answers = draftId ? saved.draft.answers : practiceAnswers;
  const clips = saved.draft.clips;
  const canAssess = !publication?.needsContext || !!saved.draft.context.trim();
  function setAnswers(next: Record<string, string>) {
    if (draftId) saved.update({ answers: next });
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
  }
  function leavePaper() {
    clearFeedback();
    setPaper(null);
    setPage(0);
    setSampleOpen(false);
    setPracticeAnswers({});
    draft.current = null;
  }
  async function openPaper(existing?: Paper, retake = false) {
    await run(
      'Đang mở đề…',
      async () => {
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
            await fillPaper(
              storage,
              work.paper,
              practicePlan(exam, lesson),
              progress,
              controller.signal,
            );
            await savePaper(storage, work.paper);
            work.saved = true;
            if (live.current) bump((n) => n + 1);
          }
          const blocks = await readyBlocks(work.paper, progress, controller.signal);
          if (!live.current || controller.signal.aborted) return;
          if (retake && draftId) {
            if (await saved.update({ answers: {}, clips: {} }))
              await Promise.all(Object.values(clips).map(dropClip));
          }
          clearFeedback();
          setPracticeAnswers({});
          setSampleOpen(false);
          setPage(0);
          setPaper({ ...work.paper, blocks });
          setSession(newId());
          draft.current = null;
        } finally {
          if (live.current) setPreparing(false);
        }
      },
      ' Bạn có thể mở một đề đã lưu trong lúc chờ.',
    );
  }
  async function run(label: string, work: () => Promise<void>, quotaHint = '') {
    if (lock.current) return;
    lock.current = true;
    setBusy(label);
    setError('');
    try {
      await work();
    } catch (e) {
      if (live.current) setError(errorText(e) + (e instanceof AIRateLimit ? quotaHint : ''));
    } finally {
      lock.current = false;
      if (live.current) setBusy('');
    }
  }
  async function transcribe(ref: string, id: string) {
    const uri = await readClip(ref);
    let text: string;
    try {
      text = await transcribeAudio(uri);
    } finally {
      releaseUri(uri);
    }
    if (live.current) {
      const complete = { ...answers, [id]: text };
      const remaining = { ...clips };
      delete remaining[id];
      if (await saved.update({ answers: complete, clips: remaining })) await dropClip(ref);
      setGrade(null);
      if (
        canAssess &&
        !Object.keys(remaining).length &&
        block.questions.every((_, i) => complete['0.' + i]?.trim())
      ) {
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
        if (uri) {
          const ref = await keepClip(uri, 'practice/' + newId());
          if ((await saved.update({ clips: { ...clips, [id]: ref } })) && clips[id])
            await dropClip(clips[id]);
          await transcribe(ref, id);
        }
      } else {
        await recorder.start();
        setRecording(id);
      }
    });
  }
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
            <Btn
              label="Làm lại đề này"
              disabled={!!busy}
              onPress={() => void openPaper(paper, true)}
            />
            {!!busy && <Busy text={busy} />}
            <Notice message={error} />
          </>
        )}
        <Btn label="Xem lại bài làm" onPress={() => setGrade(null)} />
        {!publication && <Btn label="Danh sách đề" onPress={leavePaper} disabled={!!busy} />}
      </View>
    );
  return (
    <View style={{ gap: 13 }}>
      <Segments
        items={['Bài luyện', 'Kho đề các năm', 'Đề đã công bố'] as const}
        value={source}
        onChange={(v) => {
          if (lock.current || recording || v === source) return;
          leavePaper();
          setArchive(null);
          setSource(v);
          onArchiveChange(v === 'Kho đề các năm');
        }}
      />
      {(source === 'Bài luyện' || (objective && exam === 'TOEIC')) && (
        <Segments
          items={options.map((l) => l.part)}
          value={part}
          onChange={(p) => {
            if (lock.current || recording || p === part) return;
            setPart(p);
            leavePaper();
            setArchive(null);
          }}
        />
      )}
      {inArchive && (
        <PastPaperShelf
          key={part}
          exam={exam}
          skill={skill}
          part={part}
          selected={archive}
          disabled={!!busy || !!recording}
          select={(entry) => {
            clearFeedback();
            setArchive(entry);
          }}
        />
      )}
      {inArchive && !publication ? (
        archive && (
          <>
            <PublicationDocument key={archive.item.id} item={archive.item} />
            <AnswerSheet key={'sheet-' + archive.item.id} id={archive.item.id} />
          </>
        )
      ) : source === 'Đề đã công bố' && (skill === 'Listening' || skill === 'Reading') ? (
        <Published key={exam + skill + part} exam={exam} skill={skill} part={part} />
      ) : (
        <>
          {publication ? (
            <>
              {!inArchive && (
                <Segments
                  items={catalogue.map((item) => item.label)}
                  value={publication.label}
                  onChange={(label) => {
                    if (lock.current || recording || label === publication.label) return;
                    clearFeedback();
                    setPublishedIndex(catalogue.findIndex((item) => item.label === label));
                  }}
                />
              )}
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
            </>
          ) : (
            <View style={[s.wrap, { justifyContent: 'space-between' }]}>
              <T size={13} color={c.soft}>
                {exam} · {skill}
                {paper ? ' · Mã đề ' + paper.code : ''}
              </T>
              {inExercise ? (
                <Btn
                  small
                  label="Danh sách đề"
                  disabled={!!busy || !!recording}
                  onPress={leavePaper}
                />
              ) : (
                <Btn
                  small
                  icon={Sparkles}
                  label={draft.current ? 'Tiếp tục chuẩn bị bài' : 'Tạo bài mới với AI'}
                  disabled={!!busy || !!recording}
                  onPress={() => void openPaper()}
                />
              )}
            </View>
          )}
          {!inExercise && (
            <PaperShelf
              key={part}
              kind="practice"
              exam={exam}
              mode={skill}
              part={part}
              previousSample={
                previousSample
                  ? {
                      title: 'Tiếp tục bài đã lưu · ' + lesson.sample.title,
                      open: () => setSampleOpen(true),
                    }
                  : undefined
              }
              open={(p) => void openPaper(p)}
              disabled={!!busy || !!recording}
              version={version}
            />
          )}
          {inExercise && !preparing && (
            <>
              {paper && paper.blocks.length > 1 && (
                <View style={[s.wrap, { justifyContent: 'space-between' }]}>
                  <Btn small label="Câu trước" disabled={!page} onPress={() => setPage(page - 1)} />
                  <T weight="strong">
                    Câu {page + 1} / {paper.blocks.length}
                  </T>
                  <Btn
                    small
                    label="Câu sau"
                    disabled={page + 1 === paper.blocks.length}
                    onPress={() => setPage(page + 1)}
                  />
                </View>
              )}
              <Exercise
                key={publication?.id ?? session + part + page}
                hideHeading={!!publication}
                block={block}
                prefix={String(page)}
                sessionId={
                  paper && !publication
                    ? paper.code + '-' + session
                    : 'practice-' + exam + '-' + part
                }
                first={
                  exam === 'IELTS' && skill === 'Listening'
                    ? (Number(part.slice(-1)) - 1) * 10 + 1
                    : 1 +
                      (paper?.blocks.slice(0, page).reduce((n, b) => n + b.questions.length, 0) ??
                        0)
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
                locked={!!busy || (!!draftId && !saved.ready)}
              />
              {review && !publication && paper && (
                <Btn
                  label="Làm lại đề này"
                  onPress={() => void openPaper(paper)}
                  disabled={!!busy}
                />
              )}
              {Object.entries(clips).map(([id, ref]) => (
                <Btn
                  key={id}
                  small
                  label={
                    block.questions.length === 1
                      ? 'Thử chuyển văn bản lại'
                      : 'Chuyển lại bản ghi câu ' + (Number(id.split('.')[1]) + 1)
                  }
                  disabled={!!busy || !!recording}
                  onPress={() => void run('Đang xử lý bản ghi…', () => transcribe(ref, id))}
                />
              ))}
              <Btn
                icon={Check}
                variant="main"
                label={objective ? 'Kiểm tra đáp án' : 'Hoàn thành và xem điểm'}
                disabled={
                  !!busy ||
                  !!recording ||
                  !canAssess ||
                  Object.keys(clips).length > 0 ||
                  !Object.values(answers).some((v) => v.trim())
                }
                onPress={() => {
                  if (objective) setReview(true);
                  else
                    void run(
                      'Đang nhận xét bài làm…',
                      () => assess(answers),
                      ' Bạn có thể mở lại bài này để chấm sau.',
                    );
                }}
              />
            </>
          )}
          {!!busy && <Busy text={busy} />}
          {!!draftId && <Notice message={saved.error} />}
          <Notice message={error} />
        </>
      )}
    </View>
  );
}
