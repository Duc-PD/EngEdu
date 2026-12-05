import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  Switch,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { GoogleAccount } from './src/GoogleAccount';
import { useUserStorage } from './src/services/account';
import { useFonts } from 'expo-font';
import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_500Medium } from '@expo-google-fonts/dm-sans/500Medium';
import { DMSans_700Bold } from '@expo-google-fonts/dm-sans/700Bold';
import {
  BookOpen,
  CalendarDays,
  GraduationCap,
  Headphones,
  MessageCircle,
  Settings2,
  BriefcaseBusiness,
  Volume2,
  X,
} from 'lucide-react-native';
import Chat from './src/Chat';
import Grammar from './src/Grammar';
import { Logo } from './src/Art';
import Practice from './src/exams/Practice';
import TestPanel from './src/exams/TestPanel';
import { Btn, c, Heading, IconBtn, s, Segments, Settings, T } from './src/ui';
import { stopSpeech } from './src/services/voice';
import type { Exam, Skill } from './src/data/practice';

type Tab = 'Chat' | 'Grammar' | Exam;
const tabs = [
  { name: 'Chat', icon: MessageCircle },
  { name: 'Grammar', icon: BookOpen },
  { name: 'IELTS', icon: GraduationCap },
  { name: 'TOEIC', icon: BriefcaseBusiness },
] as const;
const defaultPrefs = { autoSpeak: true, rate: 1, language: 'en-US' };
const examTabs: Record<Exam, readonly (Skill | 'Kiểm tra')[]> = {
  IELTS: ['Listening', 'Speaking', 'Reading', 'Writing', 'Kiểm tra'],
  TOEIC: ['Listening', 'Reading', 'Speaking', 'Writing', 'Kiểm tra'],
};
export default function App() {
  const [loaded, fontError] = useFonts({
    DMRegular: DMSans_400Regular,
    DMMedium: DMSans_500Medium,
    DMBold: DMSans_700Bold,
  });
  return (
    <SafeAreaProvider>
      {loaded || fontError ? (
        <GoogleAccount>
          {(email, logout, connect) => <Studio email={email} logout={logout} connect={connect} />}
        </GoogleAccount>
      ) : (
        <SafeAreaView
          style={{ flex: 1, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}
        >
          <Logo size={52} />
        </SafeAreaView>
      )}
    </SafeAreaProvider>
  );
}
function Studio({
  email,
  logout,
  connect,
}: {
  email: string;
  logout: () => void;
  connect?: () => void;
}) {
  const storage = useUserStorage();
  const [tab, setTab] = useState<Tab>('Chat'),
    [settings, setSettings] = useState(false),
    [prefs, setPrefs] = useState(defaultPrefs);
  const [skills, setSkills] = useState<Record<Exam, Skill | 'Kiểm tra'>>({
    IELTS: 'Listening',
    TOEIC: 'Listening',
  });
  const [prefsReady, setPrefsReady] = useState(false);
  const [browsingArchive, setBrowsingArchive] = useState(false);
  const [date, setDate] = useState(() => new Date());
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null),
    { width } = useWindowDimensions(),
    wide = width >= 810;
  useEffect(() => {
    storage
      .getItem('engedu:voice')
      .then((v) => {
        if (v) {
          const x = JSON.parse(v);
          setPrefs({
            autoSpeak: typeof x.autoSpeak === 'boolean' ? x.autoSpeak : true,
            rate: [0.8, 1, 1.2].includes(x.rate) ? x.rate : 1,
            language: x.language === 'en-GB' ? 'en-GB' : 'en-US',
          });
        }
      })
      .catch(() => {})
      .finally(() => setPrefsReady(true));
    const timer = setInterval(() => setDate(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (prefsReady) void storage.setItem('engedu:voice', JSON.stringify(prefs)).catch(() => {});
  }, [prefs, prefsReady]);
  function navigate(v: Tab) {
    if (v === tab) return;
    void stopSpeech();
    setTab(v);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }
  const exam = tab === 'IELTS' || tab === 'TOEIC' ? tab : null;
  return (
    <Settings.Provider value={prefs}>
      <SafeAreaView style={{ flex: 1, backgroundColor: 'white' }}>
        <StatusBar barStyle="dark-content" />
        <View style={{ backgroundColor: 'white', borderBottomWidth: 1, borderColor: c.border }}>
          <View
            style={[
              s.row,
              {
                width: '100%',
                maxWidth: 1180,
                alignSelf: 'center',
                height: wide ? 72 : 59,
                paddingHorizontal: wide ? 32 : 18,
                justifyContent: 'space-between',
              },
            ]}
          >
            <View style={[s.row, { gap: 10 }]}>
              <Logo size={wide ? 38 : 33} />
              <T size={wide ? 25 : 22} weight="strong" style={{ letterSpacing: -1.4 }}>
                Eng
                <T size={wide ? 25 : 22} color={c.teal} weight="strong">
                  Edu
                </T>
              </T>
            </View>
            <View style={[s.row, { gap: wide ? 19 : 10 }]}>
              {wide && (
                <View
                  style={[s.row, { borderRightWidth: 1, borderColor: c.border, paddingRight: 18 }]}
                >
                  <CalendarDays size={16} color={c.muted} />
                  <T size={13} color={c.muted}>
                    {date.toLocaleDateString('vi-VN', {
                      weekday: 'long',
                      day: 'numeric',
                      month: 'long',
                    })}
                  </T>
                </View>
              )}
              <IconBtn
                label="Cài đặt âm thanh"
                icon={Settings2}
                onPress={() => setSettings(true)}
              />
            </View>
          </View>
        </View>
        <KeyboardAvoidingView
          style={{ flex: 1, backgroundColor: c.bg }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={{ display: tab === 'Chat' ? 'flex' : 'none', flex: 1 }}>
            <Chat visible={tab === 'Chat'} />
          </View>
          <ScrollView
            style={{ display: tab === 'Chat' ? 'none' : 'flex' }}
            ref={scroll}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              alignItems: 'center',
              paddingHorizontal: wide ? 32 : 16,
              paddingTop: wide ? 28 : 18,
              paddingBottom: wide ? 30 : 22,
            }}
          >
            <View style={{ width: '100%', maxWidth: 1116 }}>
              {tab === 'Grammar' && <Grammar />}
              {exam && (
                <View style={{ gap: 16, marginBottom: 14 }}>
                  <Heading
                    title={'Luyện thi ' + exam}
                    subtitle={
                      exam === 'IELTS'
                        ? 'Rèn bốn kỹ năng và theo dõi band điểm qua từng bài thi thử.'
                        : 'Luyện tiếng Anh công sở và thực hành theo từng phần của bài thi.'
                    }
                  />
                  <Segments
                    items={examTabs[exam]}
                    value={skills[exam]}
                    onChange={(v) => {
                      void stopSpeech();
                      setSkills((p) => ({ ...p, [exam]: v }));
                    }}
                  />
                  {skills[exam] !== 'Kiểm tra' && (
                    <Practice
                      key={exam + skills[exam]}
                      exam={exam}
                      skill={skills[exam] as Skill}
                      archiveInitiallyOpen={browsingArchive}
                      onArchiveChange={setBrowsingArchive}
                    />
                  )}
                </View>
              )}
              <TestPanel exam="IELTS" visible={tab === 'IELTS' && skills.IELTS === 'Kiểm tra'} />
              <TestPanel exam="TOEIC" visible={tab === 'TOEIC' && skills.TOEIC === 'Kiểm tra'} />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
        <View
          style={{
            backgroundColor: 'white',
            borderTopWidth: 1,
            borderColor: c.border,
            alignItems: 'center',
          }}
        >
          <View
            accessibilityRole="tablist"
            style={[
              s.row,
              {
                width: '100%',
                maxWidth: wide ? 700 : 490,
                gap: wide ? 12 : 3,
                paddingHorizontal: 12,
                paddingVertical: wide ? 10 : 6,
              },
            ]}
          >
            {tabs.map(({ name, icon: Icon }) => (
              <Pressable
                key={name}
                accessibilityRole="tab"
                accessibilityState={{ selected: tab === name }}
                onPress={() => navigate(name)}
                style={({ pressed }) => ({
                  flex: 1,
                  minHeight: wide ? 43 : 48,
                  flexDirection: wide ? 'row' : 'column',
                  justifyContent: 'center',
                  alignItems: 'center',
                  gap: wide ? 9 : 1,
                  borderRadius: 13,
                  backgroundColor: tab === name ? c.pale : pressed ? '#F0F4F4' : 'transparent',
                })}
              >
                <Icon
                  size={wide ? 19 : 20}
                  strokeWidth={tab === name ? 2.3 : 1.8}
                  color={tab === name ? c.teal : c.soft}
                />
                <T
                  size={wide ? 14 : 11}
                  weight={tab === name ? 'strong' : 'medium'}
                  color={tab === name ? c.teal : c.muted}
                >
                  {name}
                </T>
              </Pressable>
            ))}
          </View>
        </View>
        <Modal
          visible={settings}
          transparent
          animationType="fade"
          onRequestClose={() => setSettings(false)}
        >
          <View
            style={{
              flex: 1,
              backgroundColor: 'rgba(19,42,39,.35)',
              justifyContent: 'center',
              alignItems: 'center',
              padding: 22,
            }}
          >
            <View style={[s.card, { width: '100%', maxWidth: 430, padding: 23, gap: 20 }]}>
              <View style={[s.row, { justifyContent: 'space-between' }]}>
                <View style={s.row}>
                  <Headphones size={21} color={c.teal} />
                  <T weight="strong" size={21}>
                    Cài đặt âm thanh
                  </T>
                </View>
                <IconBtn icon={X} label="Đóng cài đặt" onPress={() => setSettings(false)} />
              </View>
              <View style={[s.row, { justifyContent: 'space-between' }]}>
                <T>Tự đọc câu trả lời của Echo</T>
                <Switch
                  accessibilityLabel="Tự đọc câu trả lời"
                  value={prefs.autoSpeak}
                  onValueChange={(v) => {
                    setPrefs((p) => ({ ...p, autoSpeak: v }));
                    if (!v) void stopSpeech();
                  }}
                />
              </View>
              <View style={{ gap: 7 }}>
                <T weight="medium">Giọng tiếng Anh</T>
                <Segments
                  items={['Anh–Mỹ', 'Anh–Anh']}
                  value={prefs.language === 'en-US' ? 'Anh–Mỹ' : 'Anh–Anh'}
                  onChange={(v) =>
                    setPrefs((p) => ({ ...p, language: v === 'Anh–Mỹ' ? 'en-US' : 'en-GB' }))
                  }
                />
              </View>
              <View style={{ gap: 7 }}>
                <T weight="medium">Tốc độ đọc</T>
                <Segments
                  items={['0.8x', '1.0x', '1.2x']}
                  value={prefs.rate.toFixed(1) + 'x'}
                  onChange={(v) => setPrefs((p) => ({ ...p, rate: parseFloat(v) }))}
                />
              </View>
              <Btn label="Xong" variant="main" icon={Volume2} onPress={() => setSettings(false)} />
              <T size={13} color={c.muted}>
                {email}
              </T>
              {connect && <Btn small label="Kết nối Gemini" onPress={connect} />}
              <Btn small label="Đăng xuất" onPress={logout} />
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </Settings.Provider>
  );
}
