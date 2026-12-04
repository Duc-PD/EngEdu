import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Linking, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LogIn } from 'lucide-react-native';
import { Logo } from './Art';
import { Btn, Busy, c, Field, Heading, Notice, s, T } from './ui';
import {
  accountRequest,
  endpoint,
  onExpiry,
  StorageContext,
  storageFor,
  setAccountSession,
  type AccountState,
} from './services/account';
import { stopSpeech } from './services/voice';

type Project = { number: string; label: string; id: string };
type Device = { id: string; proof: string; url: string };
export function GoogleAccount({
  children,
}: {
  children: (email: string, logout: () => void, connect?: () => void) => React.ReactNode;
}) {
  const [info, setInfo] = useState<AccountState | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState('');
  const [list, setList] = useState<Project[]>([]),
    [next, setNext] = useState(''),
    [project, setProject] = useState('');
  const [device, setDevice] = useState<Device | null>(null),
    [code, setCode] = useState('');
  const [studyFirst, setStudyFirst] = useState(false);
  const subject = useRef(''),
    revision = useRef(0);
  const accept = useCallback((value: AccountState, token?: string) => {
    revision.current++;
    const id = value.user?.id || '';
    if (id !== subject.current) {
      setStudyFirst(false);
      setProject(value.project || '');
      setList([]);
      setNext('');
      void stopSpeech();
    }
    subject.current = id;
    setAccountSession(id, value.user ? token : '');
    setInfo(value);
    setError('');
  }, []);
  const refresh = useCallback(async () => {
    const version = ++revision.current;
    try {
      const state = await accountRequest<AccountState>('session');
      if (version === revision.current) accept(state);
    } catch (e) {
      if (version === revision.current)
        setError(e instanceof Error ? e.message : 'Không thể mở phiên học.');
    }
  }, [accept]);
  useEffect(() => {
    void refresh();
    const expired = () => {
      accept({ user: null }, '');
      setDevice(null);
      setError('Phiên học đã hết hạn. Hãy đăng nhập lại.');
    };
    onExpiry(expired);
    const visibility = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    return () => {
      onExpiry(undefined);
      visibility.remove();
    };
  }, [refresh, accept]);
  const id = info?.user?.id;
  const storage = useMemo(() => (id ? storageFor(id) : null), [id]);
  const selecting = !!id && !info?.ready && !!info?.canProvision;
  const reference = project.trim();
  const selectedProject = list.find((p) => p.id === reference || p.number === reference);
  useEffect(() => {
    let live = true;
    setList([]);
    setNext('');
    if (selecting)
      accountRequest<{ projects: Project[]; next?: string }>('projects')
        .then((r) => {
          if (live) {
            setList(r.projects);
            setNext(r.next || '');
            if (r.projects.length === 1 && !r.next)
              setProject((current) => current || r.projects[0].number);
          }
        })
        .catch(() => {
          if (live)
            setError(
              'Chưa tải được danh sách dự án. Bạn có thể nhập Project number trong Google Cloud để kết nối.',
            );
        });
    return () => {
      live = false;
    };
  }, [id, selecting]);
  async function run(label: string, job: () => Promise<void>) {
    if (busy) return;
    setBusy(label);
    setError('');
    try {
      await job();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Chưa hoàn thành kết nối Google.');
    } finally {
      setBusy('');
    }
  }
  function login() {
    void run('Đang mở Google…', async () => {
      if (Platform.OS === 'web') {
        const status = await accountRequest<AccountState>('session');
        if (status.setup) throw Error(status.setup);
        window.location.assign(
          (
            status.callback || new URL(endpoint() + '/auth/callback', window.location.href).href
          ).replace(/\/callback$/, '/login'),
        );
      } else {
        const link = await accountRequest<Device>('device', {});
        setDevice(link);
        setCode('');
        await Linking.openURL(link.url);
      }
    });
  }
  const logout = () =>
    void run('Đang đăng xuất…', async () => {
      await accountRequest('logout', {});
      accept({ user: null }, '');
      setDevice(null);
      setList([]);
      setCode('');
      void stopSpeech();
    });
  if (info?.user && (info.ready || studyFirst) && storage)
    return (
      <StorageContext.Provider key={id} value={storage}>
        {children(info.user.email, logout, info.ready ? undefined : () => setStudyFirst(false))}
        {!!error && <Notice message={error} />}
      </StorageContext.Provider>
    );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: 'center',
          alignItems: 'center',
          padding: 20,
        }}
      >
        <View style={[s.card, { width: '100%', maxWidth: 520, gap: 16 }]}>
          <Logo size={42} />
          <Heading
            title={info?.user ? 'Kết nối Gemini' : 'Đăng nhập EngEdu'}
            subtitle={
              info?.user
                ? info.user.email
                : 'Đăng nhập bằng Google để lưu bài học và sử dụng AI với dự án của bạn.'
            }
          />
          {!info ? (
            error ? (
              <Btn label="Thử lại" onPress={() => void refresh()} />
            ) : (
              <Busy text="Đang mở phiên học…" />
            )
          ) : device ? (
            <>
              <Field
                accessibilityLabel="Mã xác nhận"
                placeholder="Mã trên trình duyệt"
                value={code}
                onChangeText={setCode}
                autoCapitalize="characters"
              />
              <Btn
                label="Xác nhận đăng nhập"
                disabled={!!busy || !code.trim()}
                onPress={() =>
                  void run('Đang xác nhận…', async () => {
                    const value = await accountRequest<AccountState & { token: string }>(
                      'exchange',
                      { id: device.id, proof: device.proof, code },
                    );
                    accept(value, value.token);
                    setDevice(null);
                  })
                }
              />
              <Btn small label="Đăng nhập lại" onPress={login} />
            </>
          ) : selecting ? (
            <>
              <T>
                Chọn dự án Google Cloud của bạn. EngEdu sẽ bật các API cần thiết và tạo một khóa
                giới hạn cho Gemini. Hạn mức sử dụng tính theo dự án bạn chọn.
              </T>
              {list.map((p) => (
                <Btn
                  key={p.number}
                  small
                  label={p.label + ' · ' + p.id}
                  variant={selectedProject?.number === p.number ? 'soft' : 'neutral'}
                  disabled={!!busy}
                  onPress={() => setProject(p.number)}
                />
              ))}
              {!!next && (
                <Btn
                  small
                  label="Xem thêm dự án"
                  disabled={!!busy}
                  onPress={() =>
                    void run('Đang tải dự án…', async () => {
                      const r = await accountRequest<{ projects: Project[]; next?: string }>(
                        'projects?pageToken=' + encodeURIComponent(next),
                      );
                      setList((old) => [...old, ...r.projects]);
                      setNext(r.next || '');
                    })
                  }
                />
              )}
              <Field
                accessibilityLabel="Project ID hoặc Project number"
                placeholder="Project ID hoặc Project number"
                autoCapitalize="none"
                autoCorrect={false}
                value={project}
                onChangeText={setProject}
                editable={!busy}
              />
              <Btn
                small
                label="Xem dự án trong Google AI Studio"
                onPress={() => void Linking.openURL('https://aistudio.google.com/projects')}
              />
              <Btn
                variant="main"
                label="Kết nối dự án và tạo khóa"
                disabled={!!busy || !reference}
                onPress={() =>
                  void run('Đang chuẩn bị khóa Gemini…', async () =>
                    accept(
                      await accountRequest<AccountState>('provision', {
                        project: selectedProject?.number ?? reference,
                      }),
                    ),
                  )
                }
              />
            </>
          ) : (
            <>
              <T>Google sẽ hỏi quyền xác nhận tài khoản và quản lý khóa trong dự án bạn chọn.</T>
              <Btn
                variant="main"
                icon={LogIn}
                label="Đăng nhập với Google"
                disabled={!!busy}
                onPress={login}
              />
              {!!info.setup && <Notice message={info.setup} />}
            </>
          )}
          {info?.user && (
            <>
              <Btn
                small
                label="Vào học trước"
                disabled={!!busy}
                onPress={() => setStudyFirst(true)}
              />
              <Btn small label="Đăng xuất" disabled={!!busy} onPress={logout} />
            </>
          )}
          {!!busy && <Busy text={busy} />}
          <Notice message={error} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
