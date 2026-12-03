import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, View } from 'react-native';
import { useUserStorage } from '../services/account';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  History,
  Play,
} from 'lucide-react-native';
import { Btn, Busy, c, Notice, s, Segments, T, useSettings } from '../ui';
import type { Exam } from '../data/practice';
import { AIRateLimit, errorText, transcribeAudio } from '../services/openai';
import { dropClip, keepClip, readClip } from '../services/examAudio';
import { releaseUri, stopSpeech, useRecorder } from '../services/voice';
import {
  duration,
  explainObjective,
  grade,
  makePlan,
  modes,
  objective,
  phase,
  type Attempt,
  type Grade,
} from './engine';
import { Exercise, Result } from './Exercise';
import {
  draftPaper,
  fillPaper,
  newId,
  readPaper,
  readyBlocks,
  savePaper,
  type Paper,
} from './papers';
import { AnswerKey, PaperShelf } from './PaperShelf';

type Session = Attempt & { clips: Record<string, string>; paperCode?: string };
type Past = {
  id: string;
  mode: string;
  date: number;
  result: Grade;
  paperCode?: string;
  raw?: NonNullable<ReturnType<typeof objective>>['groups'];
};
type Store = { attempt: Session | null; history: Past[]; pending?: Record<string, Paper> };
const empty: Store = { attempt: null, history: [] };
const clock = (ms: number) => {
  const n = Math.max(0, Math.ceil(ms / 1000));
  return String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
};

export default function TestPanel({ exam, visible }: { exam: Exam; visible: boolean }) {
  const storage = useUserStorage();
  const key = 'engedu:exams:v1:' + exam;
  const { language } = useSettings();
  const [pastPaper, setPastPaper] = useState<Paper | null>(null),
    [version, bump] = useState(0);
  const [store, setStore] = useState<Store>(empty),
    latest = useRef<Store>(empty),
    writes = useRef(Promise.resolve());
  const [ready, setReady] = useState(false),
    [mode, setMode] = useState(modes[exam][0]),
    [busy, setBusy] = useState(''),
    [error, setError] = useState('');
  const [now, setNow] = useState(Date.now()),
    [page, setPage] = useState(0),
    [past, setPast] = useState<Past | null>(null),
    [confirm, setConfirm] = useState(false);
  const [recording, setRecording] = useState(''),
    [micBusy, setMicBusy] = useState(false);
  const recorder = useRecorder(),
    owner = useRef(''),
    recordEdge = useRef(0),
    micJob = useRef<Promise<void> | null>(null);
  const building = useRef(false),
    submitted = useRef(false),
    grading = useRef(false),
    attempted = useRef('');
  const prepared = useRef<{ paper: Paper; saved: boolean } | null>(null);
  const job = useRef<AbortController | null>(null);
  useEffect(() => () => job.current?.abort(), []);
  useEffect(() => {
    let live = true;
    setPastPaper(null);
    if (past?.paperCode)
      readPaper(storage, past.paperCode)
        .then((p) => {
          if (live) setPastPaper(p);
        })
        .catch((e) => {
          if (live) setError(errorText(e));
        });
    return () => {
      live = false;
    };
  }, [past]);
  const commit = useCallback(
    (fn: (s: Store) => Store) => {
      const next = fn(latest.current);
      latest.current = next;
      setStore(next);
      writes.current = writes.current
        .catch(() => {})
        .then(() => storage.setItem(key, JSON.stringify(next)))
        .catch(() => setError('Không thể lưu bài trên thiết bị. Hãy kiểm tra dung lượng lưu trữ.'));
    },
    [key],
  );
  useEffect(() => {
    let live = true;
    storage
      .getItem(key)
      .then((raw) => {
        if (!live) return;
        const saved = raw ? (JSON.parse(raw) as Store) : empty;
        if (!Array.isArray(saved.history)) throw Error();
        latest.current = saved;
        setStore(saved);
        setReady(true);
      })
      .catch(() => {
        if (live) setError('Không đọc được dữ liệu thi đã lưu. Hãy mở lại ứng dụng.');
      });
    return () => {
      live = false;
    };
  }, [key]);
  const update = (fn: (v: Session) => Session) =>
    commit((s) => (s.attempt ? { ...s, attempt: fn(s.attempt) } : s));
  const a = store.attempt;
  async function finishClip() {
    const id = owner.current;
    if (!id) return;
    owner.current = '';
    setRecording('');
    const uri = await recorder.stop();
    if (!uri) return;
    const attemptId = latest.current.attempt?.id;
    if (!attemptId) {
      releaseUri(uri);
      return;
    }
    const clip = await keepClip(uri, attemptId + '/' + id);
    update((v) => (v.id === attemptId ? { ...v, clips: { ...v.clips, [id]: clip } } : v));
  }
  async function seal() {
    if (submitted.current || !latest.current.attempt || latest.current.attempt.locked) return;
    submitted.current = true;
    setConfirm(false);
    void stopSpeech();
    // Persist the lock before waiting for the final recording to flush.
    update((v) => ({ ...v, locked: true }));
    setBusy('Đang khóa bài…');
    try {
      await micJob.current;
      await finishClip();
    } catch (e) {
      setError(errorText(e));
    } finally {
      submitted.current = false;
      setBusy('');
    }
  }
  async function evaluate() {
    if (grading.current || submitted.current) return;
    const snap = latest.current.attempt;
    if (!snap?.locked) return;
    grading.current = true;
    attempted.current = snap.id;
    setBusy('Đang chấm bài đã nộp…');
    setError('');
    try {
      for (const [id, ref] of Object.entries(snap.clips)) {
        const uri = await readClip(ref);
        let text: string;
        try {
          text = await transcribeAudio(uri);
        } finally {
          releaseUri(uri);
        }
        update((v) => {
          const clips = { ...v.clips };
          delete clips[id];
          return { ...v, clips, answers: { ...v.answers, [id]: text } };
        });
        await writes.current;
        await dropClip(ref);
      }
      const done = latest.current.attempt!;
      const stats = objective(done);
      const result = await grade(done, stats);
      const record: Past = {
        id: done.id,
        paperCode: done.paperCode,
        mode: done.mode,
        date: Math.min(Date.now(), done.end),
        result,
        raw: stats?.groups,
      };
      commit((s) => ({
        ...s,
        attempt: null,
        history: [record, ...s.history.filter((x) => x.id !== record.id)],
      }));
      setPast(record);
    } catch (e) {
      setError(
        errorText(e) + (e instanceof AIRateLimit ? ' Bài đã nộp được giữ lại để chấm sau.' : ''),
      );
    } finally {
      grading.current = false;
      setBusy('');
    }
  }
  async function explain(record: Past) {
    if (grading.current || !record.raw) return;
    grading.current = true;
    setError('');
    setBusy('Đang nhận xét bài làm…');
    try {
      const result = await explainObjective(exam, record.mode, record.result, record.raw);
      const updated = { ...record, result, raw: undefined };
      commit((s) => ({ ...s, history: s.history.map((r) => (r.id === record.id ? updated : r)) }));
      setPast(updated);
    } catch (e) {
      setError(errorText(e));
    } finally {
      grading.current = false;
      setBusy('');
    }
  }
  // Read the clock again on foreground and before accepting every answer.
  useEffect(() => {
    if (!a || a.locked) return;
    const tick = () => {
      const t = Date.now();
      setNow(t);
      if (t >= a.end) {
        void seal();
        return;
      }
      if (owner.current && t >= recordEdge.current && !micJob.current) trackMic(finishClip);
    };
    tick();
    const timer = setInterval(tick, 300);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') tick();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [a?.id, a?.locked]);
  useEffect(() => {
    if (a?.locked && !busy && !submitted.current && attempted.current !== a.id) void evaluate();
  }, [a?.id, a?.locked, busy]);
  useEffect(() => {
    if (!visible) {
      setConfirm(false);
      if (owner.current && !micJob.current) trackMic(finishClip);
    }
  }, [visible]);
  function trackMic(work: () => Promise<void>) {
    if (micJob.current) return;
    setMicBusy(true);
    const job = work()
      .catch((e) => setError(errorText(e)))
      .finally(() => {
        setMicBusy(false);
        micJob.current = null;
      });
    micJob.current = job;
  }
  function record(id: string) {
    trackMic(async () => {
      if (owner.current) {
        await finishClip();
        return;
      }
      const session = latest.current.attempt,
        t = Date.now();
      if (!session || session.locked || t >= session.end) return;
      const section = phase(session, t);
      if (section.prep || !section.indices.includes(Number(id.split('.')[0]))) return;
      await recorder.start(section.edge);
      owner.current = id;
      recordEdge.current = section.edge;
      setRecording(id);
      if (Date.now() >= section.edge || latest.current.attempt?.locked) await finishClip();
    });
  }
  function answer(id: string, text: string) {
    const v = latest.current.attempt,
      t = Date.now();
    if (!v || v.locked) return;
    if (t >= v.end) {
      void seal();
      return;
    }
    if (!phase(v, t).indices.includes(Number(id.split('.')[0]))) return;
    update((x) => ({ ...x, answers: { ...x.answers, [id]: text } }));
  }
  async function begin(existing?: Paper) {
    if (building.current || !ready || latest.current.attempt) return;
    building.current = true;
    setError('');
    const controller = new AbortController();
    job.current = controller;
    try {
      setBusy('Đang mở đề…');
      if (existing) prepared.current = { paper: existing, saved: true };
      else if (prepared.current?.paper.mode !== mode) {
        const interrupted = latest.current.pending?.[mode];
        const saved = interrupted && (await readPaper(storage, interrupted.code));
        prepared.current = {
          paper:
            saved ||
            (interrupted && { ...interrupted, blocks: [...interrupted.blocks] }) ||
            draftPaper(exam, 'test', mode, language),
          saved: !!saved,
        };
      }
      const work = prepared.current!;
      if (!work.saved) {
        await fillPaper(
          storage,
          work.paper,
          makePlan(exam, work.paper.mode),
          setBusy,
          controller.signal,
          (partial) =>
            commit((s) => ({ ...s, pending: { ...s.pending, [partial.mode]: partial } })),
        );
        await savePaper(storage, work.paper);
        work.saved = true;
        bump((v) => v + 1);
      }
      const blocks = await readyBlocks(work.paper, setBusy, controller.signal);
      if (controller.signal.aborted) return;
      const start = Date.now();
      const session: Session = {
        id: newId(),
        paperCode: work.paper.code,
        exam,
        mode: work.paper.mode,
        start,
        end: start + duration(exam, work.paper.mode) * 60000,
        blocks,
        answers: {},
        clips: {},
        locked: false,
      };
      attempted.current = '';
      prepared.current = null;
      setPage(0);
      setPast(null);
      setNow(start);
      commit((s) => {
        const pending = { ...s.pending };
        if (pending[session.mode]?.code === session.paperCode) delete pending[session.mode];
        return { ...s, pending, attempt: session };
      });
    } catch (e) {
      const partial = prepared.current?.paper;
      const hint = partial?.blocks.length
        ? ' Chọn Tiếp tục tạo đề để dùng lại các phần đã chuẩn bị.'
        : ' Bạn có thể mở đề đã lưu trong lúc chờ.';
      setError(errorText(e) + (e instanceof AIRateLimit ? hint : ''));
    } finally {
      building.current = false;
      setBusy('');
    }
  }
  if (!visible) return null;
  if (!ready)
    return (
      <View>
        <Busy text="Đang mở phòng thi…" />
        <Notice message={error} />
      </View>
    );
  if (a) {
    const current = phase(a, now),
      i = current.indices.includes(page) ? page : current.indices[0],
      position = current.indices.indexOf(i),
      block = a.blocks[i];
    if (a.locked) {
      const stats = objective(a);
      return (
        <View style={s.card}>
          <T weight="strong" size={22}>
            Bài thi đã nộp
          </T>
          <T color={c.muted}>{a.mode} · Đã khóa câu trả lời.</T>
          {a.paperCode && <T>Mã đề · {a.paperCode}</T>}
          {stats && (
            <T>
              {stats.right} / {stats.total} câu đúng · Điểm ước lượng {stats.score}
            </T>
          )}
          {busy && <Busy text={busy} />}
          <Notice message={error} />
          {!busy && <Btn label="Chấm lại bài đã lưu" onPress={() => void evaluate()} />}
          {!busy && a.paperCode && <AnswerKey blocks={a.blocks} />}
        </View>
      );
    }
    return (
      <View style={{ gap: 12 }}>
        <View style={[s.card, { padding: 14 }]}>
          {a.paperCode && (
            <T size={13} color={c.muted}>
              Mã đề · {a.paperCode}
            </T>
          )}
          <View style={[s.wrap, { justifyContent: 'space-between' }]}>
            <View style={s.row}>
              <Clock3 size={19} color={c.teal} />
              <T weight="strong">{current.label}</T>
            </View>
            <T size={23} weight="strong" color={a.end - now < 60000 ? '#AF4637' : c.teal}>
              {clock(a.end - now)}
            </T>
          </View>
          {current.edge !== a.end && (
            <T size={13} color={c.muted}>
              Thời gian còn lại của phần này: {clock(current.edge - now)}
            </T>
          )}
        </View>
        {block && (
          <Exercise
            key={a.id + i + current.label}
            block={block}
            prefix={String(i)}
            first={1 + a.blocks.slice(0, i).reduce((n, b) => n + b.questions.length, 0)}
            sessionId={a.id}
            answers={a.answers}
            change={answer}
            listening={a.mode === 'Listening' || current.label === 'Listening'}
            exam
            prep={current.prep}
            locked={current.prep || now >= a.end}
            record={record}
            recording={recording}
            busy={micBusy}
            clips={a.clips}
          />
        )}
        <View style={[s.wrap, { justifyContent: 'space-between' }]}>
          <Btn
            small
            label="Trước"
            icon={ChevronLeft}
            disabled={position === 0 || !!recording || micBusy}
            onPress={() => {
              void stopSpeech();
              setPage(current.indices[position - 1]);
            }}
          />
          <T size={12}>
            {position + 1} / {current.indices.length} phần
          </T>
          <Btn
            small
            label="Tiếp"
            icon={ChevronRight}
            disabled={position >= current.indices.length - 1 || !!recording || micBusy}
            onPress={() => {
              void stopSpeech();
              setPage(current.indices[position + 1]);
            }}
          />
        </View>
        {confirm ? (
          <View style={s.card}>
            <T weight="strong">Nộp bài và kết thúc lượt thi này?</T>
            <View style={s.wrap}>
              <Btn label="Tiếp tục làm" onPress={() => setConfirm(false)} />
              <Btn variant="main" label="Xác nhận nộp" onPress={() => void seal()} />
            </View>
          </View>
        ) : (
          <Btn variant="main" icon={Check} label="Nộp bài" onPress={() => setConfirm(true)} />
        )}
        <Notice message={error} />
      </View>
    );
  }
  if (past)
    return (
      <View style={{ gap: 12 }}>
        <Btn
          small
          icon={ArrowLeft}
          label="Về phòng thi"
          disabled={!!busy}
          onPress={() => setPast(null)}
        />
        <T size={13} color={c.muted}>
          {exam} · {past.mode} · {new Date(past.date).toLocaleDateString('vi-VN')}
        </T>
        {past.paperCode && <T>Mã đề · {past.paperCode}</T>}
        <Result grade={past.result} />
        {past.raw && (
          <Btn label="Nhận thêm nhận xét AI" disabled={!!busy} onPress={() => void explain(past)} />
        )}
        {pastPaper?.code === past.paperCode && pastPaper && (
          <>
            <AnswerKey blocks={pastPaper.blocks} />
            <Btn label="Làm lại đề này" disabled={!!busy} onPress={() => void begin(pastPaper)} />
          </>
        )}
        {!!busy && <Busy text={busy} />}
        <Notice message={error} />
      </View>
    );
  const specs = makePlan(exam, mode);
  return (
    <View style={{ gap: 15 }}>
      <View style={s.card}>
        <View style={s.row}>
          <Clock3 size={21} color={c.teal} />
          <T weight="strong" size={21}>
            Thi thử bấm giờ
          </T>
        </View>
        <Segments
          items={modes[exam]}
          value={mode}
          onChange={(v) => {
            if (!building.current) {
              setMode(v);
              setError('');
            }
          }}
        />
        <T weight="medium">
          {duration(exam, mode)} phút · {specs.reduce((n, p) => n + p.count, 0)} câu
        </T>
        <T size={14} color={c.muted}>
          {mode === 'Speaking' && exam === 'IELTS'
            ? 'Part 1 có 4 phút. Part 2 có 1 phút chuẩn bị và 2 phút nói. Part 3 có 5 phút. '
            : mode.endsWith('L&R')
              ? mode.startsWith('Full')
                ? 'Listening 45 phút, Reading 75 phút. '
                : 'Listening 17 phút, Reading 28 phút. '
              : ''}
          Đồng hồ bắt đầu khi đề đã sẵn sàng, tiếp tục chạy khi rời ứng dụng và tự nộp khi hết giờ.
        </T>
        <Btn
          variant="main"
          icon={Play}
          label={
            prepared.current?.paper.mode === mode || store.pending?.[mode]
              ? 'Tiếp tục tạo đề'
              : 'Tạo đề và bắt đầu'
          }
          disabled={!!busy}
          onPress={() => void begin()}
        />
        {!!busy && <Busy text={busy} />}
        <Notice message={error} />
      </View>
      <PaperShelf
        exam={exam}
        kind="test"
        mode={mode}
        disabled={!!busy}
        open={(p) => void begin(p)}
        version={version}
      />
      <View style={s.card}>
        <View style={s.row}>
          <History size={19} color={c.teal} />
          <T weight="strong">Lịch sử điểm</T>
        </View>
        {!store.history.length ? (
          <T size={14} color={c.muted}>
            Các bài thi đã chấm sẽ xuất hiện ở đây.
          </T>
        ) : (
          store.history.map((x) => (
            <Btn
              key={x.id}
              label={
                x.mode +
                ' · ' +
                new Date(x.date).toLocaleDateString('vi-VN') +
                ' · ' +
                x.result.score +
                '/' +
                x.result.max +
                (x.paperCode ? ' · ' + x.paperCode : '')
              }
              onPress={() => setPast(x)}
            />
          ))
        )}
      </View>
    </View>
  );
}
