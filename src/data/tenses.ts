export type TenseDetails = {
  negative: [formula: string, example: string];
  question: [formula: string, example: string];
  wh: string;
  signals: string;
  rules: readonly string[];
};

const ing = [
  'Thông thường thêm -ing. Bỏ e câm trước -ing (make → making), giữ ee (see → seeing) và đổi ie thành y (lie → lying).',
  'Gấp đôi phụ âm cuối khi âm tiết cuối mang trọng âm và kết thúc bằng một chữ cái nguyên âm + một chữ cái phụ âm (run → running, begin → beginning). Giữ nguyên w, x, y và thường giữ nguyên phụ âm cuối của âm tiết không mang trọng âm (fix → fixing, visit → visiting).',
];
const regularPast = [
  'Động từ có quy tắc thêm -ed (work → worked). Đã có e thì chỉ thêm -d (live → lived). Phụ âm + y đổi thành -ied (study → studied), còn nguyên âm + y giữ y (play → played).',
  'Gấp đôi phụ âm cuối ở âm tiết mang trọng âm theo mẫu nguyên âm đơn + phụ âm (stop → stopped, prefer → preferred). Không gấp đôi w, x, y (fix → fixed).',
];
const participle =
  'V3 là quá khứ phân từ. Động từ có quy tắc dùng dạng -ed. Động từ bất quy tắc cần nhớ riêng, chẳng hạn go → went → gone và write → wrote → written.';
const sinceFor =
  'Since chỉ mốc bắt đầu (since March). For chỉ khoảng thời gian (for three months). Mốc được nhắc trong câu cho biết khoảng đó kéo đến hiện tại, quá khứ hay tương lai.';

export const tenseDetails: Record<string, TenseDetails | undefined> = {
  'Hiện tại đơn': {
    negative: ['S + do/does not + V', 'My train doesn’t leave at eight on Sundays.'],
    question: ['Do/Does + S + V?', 'Does your train leave at eight?'],
    wh: 'What time does your train leave?',
    signals:
      'Every morning, on Mondays, once a week thường đi với thói quen hoặc lịch trình. Always, usually, often, sometimes, rarely, never thường đứng trước động từ thường và sau be.',
    rules: [
      'I, you, we, they và chủ ngữ số nhiều dùng V nguyên mẫu. He, she, it và chủ ngữ số ít ngôi thứ ba thêm -s ở câu khẳng định (read → reads, leave → leaves).',
      'Thường thêm -es sau -s, -ss, -sh, -ch, -x, -z (pass → passes, watch → watches, fix → fixes, buzz → buzzes). Go → goes và do → does.',
      'Phụ âm + y đổi y thành -ies (study → studies). Nguyên âm + y giữ y và thêm -s (enjoy → enjoys). Have → has.',
      'Với I, you, we, they dùng do hoặc don’t. Với he, she, it dùng does hoặc doesn’t. Động từ theo sau giữ nguyên mẫu. Ví dụ, She studies trở thành Does she study? hoặc She doesn’t study.',
      'Khi hỏi về chủ ngữ, who hoặc what đứng ngay trước động từ (Who works here?). Khi hỏi về thời gian, nơi chốn hoặc đối tượng, đặt từ hỏi trước do/does (Where does she work?).',
      'Với be, dùng I am, he/she/it is, you/we/they are. Phủ định thêm not sau be. Câu hỏi đưa be lên đầu (She is ready. → She isn’t ready. → Is she ready?).',
      'Đuôi -s/-es đọc /s/ sau âm vô thanh như /p, t, k, f, θ/ (works), /ɪz/ sau âm xuýt như /s, z, ʃ, ʒ, tʃ, dʒ/ (watches), và /z/ sau các âm còn lại (plays).',
    ],
  },
  'Hiện tại tiếp diễn': {
    negative: ['S + am/is/are not + V-ing', 'We aren’t preparing dinner right now.'],
    question: ['Am/Is/Are + S + V-ing?', 'Are you preparing dinner right now?'],
    wh: 'What are you preparing for dinner?',
    signals:
      'Now, right now, at the moment thường đi với việc đang xảy ra. This week có thể chỉ một việc tạm thời. Một mốc tương lai có thể đi với thì này khi đã có sắp xếp cụ thể.',
    rules: [
      'Chia be theo chủ ngữ (I am, she is, they are), rồi thêm -ing vào động từ chính. Các động từ chỉ trạng thái như know, believe thường dùng ở thì đơn.',
      ...ing,
    ],
  },
  'Hiện tại hoàn thành': {
    negative: ['S + have/has not + V3', 'She hasn’t sent the report yet.'],
    question: ['Have/Has + S + V3?', 'Has she sent the report yet?'],
    wh: 'Which reports has she sent so far?',
    signals:
      'Already, just, yet, ever, never, so far, up to now thường gắn với trải nghiệm hoặc kết quả đến hiện tại. Với một thời điểm quá khứ đã kết thúc như yesterday, thường dùng quá khứ đơn.',
    rules: [
      'He, she, it dùng has. Các ngôi còn lại dùng have. Dạng rút gọn phủ định là hasn’t và haven’t.',
      participle,
      sinceFor,
    ],
  },
  'Hiện tại hoàn thành tiếp diễn': {
    negative: [
      'S + have/has not + been + V-ing',
      'They haven’t been learning English for very long.',
    ],
    question: ['Have/Has + S + been + V-ing?', 'Have they been learning English since March?'],
    wh: 'How long have they been learning English?',
    signals:
      'How long, all morning, lately, for và since thường xuất hiện khi nhấn mạnh một quá trình kéo đến hiện tại hoặc vừa kết thúc và còn dấu hiệu hiện tại.',
    rules: [
      'Chia have/has theo chủ ngữ, giữ nguyên been và chia động từ chính ở dạng V-ing.',
      sinceFor,
      ...ing,
    ],
  },
  'Quá khứ đơn': {
    negative: ['S + did not + V', 'I didn’t visit my grandparents last Sunday.'],
    question: ['Did + S + V?', 'Did you visit your grandparents last Sunday?'],
    wh: 'When did you visit your grandparents?',
    signals:
      'Yesterday, last Sunday, two weeks ago, in 2019 gợi ý một thời điểm đã kết thúc. Một chuỗi sự việc hoàn tất trong lời kể cũng thường dùng quá khứ đơn.',
    rules: [
      ...regularPast,
      'Động từ bất quy tắc dùng V2 trong câu khẳng định (go → went). Sau did/didn’t dùng nguyên mẫu (Did she go?).',
      'Với be, I/he/she/it dùng was, you/we/they dùng were. Phủ định dùng wasn’t/weren’t. Đảo was/were lên đầu để hỏi (Were they at home?).',
      'Đuôi -ed đọc /ɪd/ sau /t, d/ (wanted, needed), /t/ sau các âm vô thanh còn lại (worked), và /d/ sau các âm hữu thanh còn lại (played).',
    ],
  },
  'Quá khứ tiếp diễn': {
    negative: ['S + was/were not + V-ing', 'I wasn’t reading when the lights went out.'],
    question: ['Was/Were + S + V-ing?', 'Were you reading when the lights went out?'],
    wh: 'What were you reading when the lights went out?',
    signals:
      'At eight last night và at that moment gợi một mốc đang diễn ra trong quá khứ. While thường giới thiệu hoạt động đang tiếp diễn. Với when, cần xác định đâu là hoạt động nền và đâu là sự việc xen vào.',
    rules: [
      'I/he/she/it dùng was, còn you/we/they dùng were. Thêm not sau was/were hoặc đưa was/were lên đầu câu hỏi.',
      ...ing,
    ],
  },
  'Quá khứ hoàn thành': {
    negative: ['S + had not + V3', 'The bus hadn’t left when we arrived.'],
    question: ['Had + S + V3?', 'Had the bus left before you arrived?'],
    wh: 'How many buses had left by the time you arrived?',
    signals:
      'By the time, by then, already và before có thể đi với thì này khi nhìn từ một mốc quá khứ về một việc xảy ra trước đó. Chọn thì dựa vào thứ tự hai sự việc.',
    rules: [
      'Mọi chủ ngữ đều dùng had. Phủ định rút gọn thành hadn’t. Sự việc sau thường dùng quá khứ đơn.',
      participle,
    ],
  },
  'Quá khứ hoàn thành tiếp diễn': {
    negative: ['S + had not + been + V-ing', 'He hadn’t been waiting long when she called.'],
    question: ['Had + S + been + V-ing?', 'Had he been waiting for an hour when she called?'],
    wh: 'How long had he been waiting when she called?',
    signals:
      'For an hour, since dawn, all day đi cùng một mốc quá khứ như when she called. Thì này nhấn vào quá trình trước mốc đó hoặc nguyên nhân của một kết quả trong quá khứ.',
    rules: [
      'Dùng had been cho mọi chủ ngữ. Phủ định đặt not sau had, rồi giữ nguyên been và V-ing.',
      ...ing,
    ],
  },
  'Tương lai đơn': {
    negative: ['S + will not + V', 'I won’t carry that bag tomorrow.'],
    question: ['Will + S + V?', 'Will you carry that bag for me?'],
    wh: 'Which bag will you carry?',
    signals:
      'Tomorrow, next week, soon là các mốc tương lai. I think, probably, I promise thường đi với will khi dự đoán, hứa hẹn hoặc quyết định ngay lúc nói.',
    rules: [
      'Mọi chủ ngữ dùng will + nguyên mẫu, kể cả he/she/it (She will go). Will not rút gọn thành won’t.',
      'Sau when hoặc as soon as trong mệnh đề thời gian chỉ tương lai, thường dùng hiện tại đơn (I’ll call when I arrive).',
    ],
  },
  'Tương lai tiếp diễn': {
    negative: ['S + will not + be + V-ing', 'At nine tomorrow I won’t be travelling to Huế.'],
    question: ['Will + S + be + V-ing?', 'Will you be travelling to Huế at nine tomorrow?'],
    wh: 'Where will you be travelling at nine tomorrow?',
    signals:
      'This time tomorrow, at nine tomorrow, this time next week đặt người nói vào một thời điểm tương lai để miêu tả việc sẽ đang diễn ra.',
    rules: ['Giữ nguyên be sau will ở mọi ngôi và thêm -ing vào động từ chính.', ...ing],
  },
  'Tương lai hoàn thành': {
    negative: ['S + will not + have + V3', 'We won’t have finished the course by Friday.'],
    question: ['Will + S + have + V3?', 'Will you have finished the course by Friday?'],
    wh: 'How many units will you have finished by Friday?',
    signals:
      'By Friday, by the end of next month và by the time you arrive xác định hạn chót tương lai. Sự việc sẽ hoàn tất trước hoặc vào mốc này.',
    rules: [
      'Will luôn đi với have, kể cả khi chủ ngữ là he/she/it (She will have finished).',
      participle,
    ],
  },
  'Tương lai hoàn thành tiếp diễn': {
    negative: [
      'S + will not + have been + V-ing',
      'By June she won’t have been teaching for ten years yet.',
    ],
    question: [
      'Will + S + have been + V-ing?',
      'Will she have been teaching for ten years by June?',
    ],
    wh: 'How long will she have been teaching by June?',
    signals:
      'By June hoặc by this time next year kết hợp với for + khoảng thời gian để tính độ dài của một quá trình đến mốc tương lai.',
    rules: ['Mọi chủ ngữ dùng will have been. Động từ chính ở dạng V-ing.', ...ing],
  },
};
