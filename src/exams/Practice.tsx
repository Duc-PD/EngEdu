import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Check, Sparkles } from 'lucide-react-native';
import { Btn, Busy, c, Field, Notice, s, Segments, T } from '../ui';
import { lessons, type Block, type Exam, type Skill } from '../data/practice';
import { errorText, transcribeAudio } from '../services/openai';
import { releaseUri, stopSpeech, useRecorder } from '../services/voice';
import { generate, grade, type Grade } from './engine';
import { Exercise, Result } from './Exercise';
import Published, { PublicationDocument } from './Published';
import { publishedTasks } from '../data/publishedProductive';
import { usePublishedDraft } from './usePublishedDraft';

export default function Practice({ exam, skill }: { exam: Exam; skill: Skill }) {
  const options = lessons[exam].filter((l) => l.skill === skill);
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
              </T>
              <Btn
                small
                icon={Sparkles}
                label="Tạo bài mới với AI"
                disabled={!!busy || !!recording}
                onPress={() =>
                  void run('Đang soạn bài…', async () => {
                    const l = options.find((v) => v.part === part)!;
                    const b = await generate(exam, {
                      lesson: l,
                      count:
                        !objective || part === 'Part 1'
                          ? 1
                          : exam === 'IELTS' && skill === 'Listening'
                            ? 10
                            : part === 'Part 6'
                              ? 4
                              : 3,
                    });
                    if (live.current) reset(b);
                  })
                }
              />
            </View>
          )}
          <Exercise
            key={publication?.id ?? part + block.title}
            hideHeading={!!publication}
            block={block}
            prefix="0"
            sessionId={'practice-' + exam + '-' + part}
            first={
              exam === 'IELTS' && skill === 'Listening' ? (Number(part.slice(-1)) - 1) * 10 + 1 : 1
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
          {clip && (
            <Btn
              small
              label="Thử chuyển văn bản lại"
              onPress={() => void run('Đang xử lý bản ghi…', () => transcribe(clip.uri, clip.id))}
            />
          )}
          <Btn
            icon={Check}
            variant="main"
            label={objective ? 'Kiểm tra đáp án' : 'Hoàn thành và xem điểm'}
            disabled={
              !!busy || !!recording || !canAssess || !Object.values(answers).some((v) => v.trim())
            }
            onPress={() => {
              if (objective) setReview(true);
              else void run('Đang nhận xét bài làm…', () => assess(answers));
            }}
          />
          {!!busy && <Busy text={busy} />}
          <Notice message={error} />
        </>
      )}
    </View>
  );
}
