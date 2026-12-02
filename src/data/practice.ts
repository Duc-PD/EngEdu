export type Exam = 'IELTS' | 'TOEIC';
export type Skill = 'Listening' | 'Speaking' | 'Reading' | 'Writing';
export type Kind = 'choice' | 'gap' | 'spoken' | 'essay';
export type Question = {
  group?: string;
  instruction?: string;
  kind: Kind;
  prompt: string;
  options: string[];
  answer: string;
  explanation: string;
};
export type Block = {
  audioRef?: string;
  part: string;
  title: string;
  material: string;
  questions: Question[];
  photo?: number;
};
export type Lesson = { skill: Skill; part: string; guide: string; sample: Block };
export const photos = [
  {
    image: require('../../assets/exam/coffee.png'),
    description: 'A white cup of coffee on a saucer with a spoon.',
  },
  {
    image: require('../../assets/exam/camera.png'),
    description: 'A person standing outdoors operates a camera on a tripod.',
  },
  {
    image: require('../../assets/exam/astronaut.png'),
    description: 'An astronaut in an orange suit poses beside a space helmet.',
  },
  {
    image: require('../../assets/exam/rocket.jpg'),
    description: 'A tall rocket stands upright at a launch site.',
  },
  {
    image: require('../../assets/exam/motorcycle_left.png'),
    description: 'A motorcycle is parked indoors.',
  },
  {
    image: require('../../assets/exam/chelsea.png'),
    description: 'A close-up of a striped cat looking toward the camera.',
  },
];
const q = (prompt: string, options: string[], answer: string, explanation: string): Question => ({
  kind: options.length ? 'choice' : 'gap',
  prompt,
  options,
  answer,
  explanation,
});
const open = (kind: 'spoken' | 'essay', prompt: string): Question => ({
  kind,
  prompt,
  options: [],
  answer: '',
  explanation: '',
});
function lesson(
  skill: Skill,
  part: string,
  guide: string,
  title: string,
  material: string,
  questions: Question[],
  photo?: number,
): Lesson {
  return {
    skill,
    part,
    guide,
    sample: { part, title, material, questions, ...(photo === undefined ? {} : { photo }) },
  };
}
export const lessons: Record<Exam, Lesson[]> = {
  IELTS: [
    lesson(
      'Listening',
      'Section 1',
      'Two people in an everyday social transaction; include form completion and multiple choice.',
      'Booking a pottery class',
      'Receptionist: The Saturday class is full, but we have spaces on Sunday.\nCaller: Sunday works. How much is it?\nReceptionist: Eighteen pounds, including materials.',
      [
        q(
          'Day of the pottery class: ___.',
          [],
          'Sunday',
          'Lớp thứ Bảy đã kín. Người gọi đồng ý học vào Chủ nhật.',
        ),
        q(
          'What does the fee cover?',
          ['Lunch', 'Materials', 'Transport'],
          'Materials',
          'Người tiếp tân nói “including materials”.',
        ),
      ],
    ),
    lesson(
      'Listening',
      'Section 2',
      'One speaker gives information in an everyday setting; include multiple choice and gap fill.',
      'A library tour',
      'Welcome to our library. The quiet study area is upstairs. Computers on the ground floor are free to use, but please book a slot at the desk. Printing costs ten pence per page.',
      [
        q(
          'Where is the quiet study area?',
          ['Upstairs', 'By the entrance', 'Next to the desk'],
          'Upstairs',
          'Người nói nêu rõ khu học yên tĩnh ở tầng trên.',
        ),
      ],
    ),
    lesson(
      'Listening',
      'Section 3',
      'An academic planning conversation with two or three speakers; include gap fill and multiple choice.',
      'Planning a field study',
      'Maya: I think interviews will tell us more than a questionnaire.\nBen: I agree, but we only have a week.\nTutor: Start with six interviews, then decide whether you need any more.',
      [
        q(
          'The tutor suggests starting with ___ interviews.',
          [],
          'six|6',
          'Gia sư đề nghị bắt đầu với sáu cuộc phỏng vấn.',
        ),
      ],
    ),
    lesson(
      'Listening',
      'Section 4',
      'An academic lecture with grouped note completion. Use exactly one ___ blank per prompt and a single-word answer.',
      'Urban shade',
      'Today we will look at how a city measured the effects of planting trees. Its planners started with a map of shade. On each street, volunteers put a sensor beside a bench. They took the first readings at dawn, before the pavements warmed up. During the afternoon, they measured the temperature of the pavement itself. The busiest streets had very little wind. On streets with mature trees, the coolest spot was usually under the widest canopy. Water was important too. The team collected rain in tanks and covered the soil with mulch. A school offered its garden for the next phase of the study. Pupils will record changes every Friday.',
      [
        ...[
          [
            'Field measurements',
            'Planners first mapped the amount of ___ in the city.',
            'shade',
            'Nhóm lập bản đồ bóng mát trước.',
          ],
          [
            'Field measurements',
            'Each volunteer placed a sensor next to a ___.',
            'bench',
            'Cảm biến nằm cạnh ghế dài.',
          ],
          [
            'Field measurements',
            'The first readings were taken at ___.',
            'dawn',
            'Lần đo đầu diễn ra lúc bình minh.',
          ],
          [
            'Field measurements',
            'In the afternoon the team measured the surface of the ___.',
            'pavement',
            'Họ đo nhiệt độ mặt đường.',
          ],
          [
            'Street conditions',
            'Busy streets received very little ___.',
            'wind',
            'Những phố đông ít gió.',
          ],
          [
            'Street conditions',
            'The widest ___ usually provided the coolest spot.',
            'canopy',
            'Nơi mát nhất nằm dưới tán cây rộng nhất.',
          ],
          ['Water and soil', 'Rain was stored in ___.', 'tanks', 'Nhóm thu nước mưa vào bể.'],
          [
            'Water and soil',
            'The soil was protected with ___.',
            'mulch',
            'Người ta phủ đất bằng lớp mùn.',
          ],
          [
            'Next steps',
            'A school offered its ___ for the project.',
            'garden',
            'Trường dành khu vườn cho giai đoạn sau.',
          ],
          [
            'Next steps',
            'Pupils will collect data every ___.',
            'Friday',
            'Học sinh ghi số liệu mỗi thứ Sáu.',
          ],
        ].map(([group, prompt, answer, explanation]) => ({
          ...q(prompt, [], answer, explanation),
          group,
        })),
      ],
    ),
    lesson(
      'Speaking',
      'Part 1',
      'Ask short personal interview questions about familiar topics.',
      'Your neighbourhood',
      'Answer in two or three natural sentences.',
      [open('spoken', 'What do you enjoy about the area where you live?')],
    ),
    lesson(
      'Speaking',
      'Part 2',
      'Create a cue card with three bullet points and an explain-why prompt.',
      'A skill you learned',
      'Describe a skill you learned outside school.\n• What was it?\n• Who helped you?\n• How did you practise?\nExplain why this skill matters to you.',
      [open('spoken', 'Speak about the cue card for up to two minutes.')],
    ),
    lesson(
      'Speaking',
      'Part 3',
      'Ask analytical follow-up questions connected to education and learning.',
      'Learning throughout life',
      'Develop your answer with a reason and an example.',
      [open('spoken', 'Should employers provide time for staff to learn new skills? Why?')],
    ),
    lesson(
      'Reading',
      'Matching Information',
      'Write four or more academic paragraphs labelled A, B, C, D. Ask which paragraph contains each detail using the same letter choices for all rows.',
      'Cooling the city, one roof at a time',
      'A. When the town of Bellford converted a disused factory into a library, the flat roof offered a rare opportunity. Staff planted two neighbouring beds. One contained local meadow plants, while the other was covered with ordinary roof gravel. Both received exactly the same amount of sunlight.\n\nB. Volunteers placed sensors under the surface of each bed. During a heatwave, the planted bed stayed cooler well into the evening. Researchers attributed the difference partly to evaporation from leaves, which used energy that would otherwise have heated the building.\n\nC. The first winter exposed an unexpected problem. Leaves collected around the outlets and prevented rain from draining away. A narrow strip of bare stone around each outlet made it easier for staff to spot blockages during their monthly inspections.\n\nD. Several nearby schools have since asked to join the trial. Rather than buying sensors for every roof, the library will lend each school a set for a fortnight. Pupils will then upload their readings to a shared map.',
      [
        q(
          'a way to share equipment between sites',
          ['A', 'B', 'C', 'D'],
          'D',
          'Đoạn D nói mỗi trường mượn bộ cảm biến trong hai tuần.',
        ),
        q(
          'a condition kept the same for comparison',
          ['A', 'B', 'C', 'D'],
          'A',
          'Hai luống nhận cùng lượng ánh sáng.',
        ),
        q(
          'a change made after a drainage problem',
          ['A', 'B', 'C', 'D'],
          'C',
          'Dải đá trống giúp phát hiện chỗ tắc ở miệng thoát nước.',
        ),
        q(
          'an explanation for a lower temperature',
          ['A', 'B', 'C', 'D'],
          'B',
          'Đoạn B giải thích vai trò của sự bay hơi trên lá.',
        ),
      ],
    ),
    lesson(
      'Reading',
      'True / False / Not Given',
      'Labelled academic passage. Include true, false and not given statements with explicit textual evidence.',
      'Quiet streets',
      'A pilot programme closed three streets to traffic on Saturday mornings. Residents reported less noise. The council has not yet measured air quality or decided whether to extend the programme.',
      [
        q(
          'The council has measured air quality.',
          ['True', 'False', 'Not Given'],
          'False',
          '“Has not yet measured air quality” trực tiếp phủ định nhận định.',
        ),
        q(
          'Most shopkeepers supported the programme.',
          ['True', 'False', 'Not Given'],
          'Not Given',
          'Đoạn văn không cung cấp ý kiến của chủ cửa hàng.',
        ),
      ],
    ),
    lesson(
      'Reading',
      'Matching Headings',
      'Label paragraphs A, B, C etc. Match each to a heading chosen from a shared bank with distractors.',
      'Water in the city',
      'A. Gardens on rooftops can catch rainfall before it reaches drains.\n\nB. Keeping these gardens healthy requires regular inspection and replacement of damaged plants.',
      [
        q(
          'Choose a heading for paragraph B.',
          ['Reducing flood risk', 'Maintaining rooftop gardens', 'Building taller offices'],
          'Maintaining rooftop gardens',
          'Đoạn B nói về kiểm tra và thay cây để duy trì vườn.',
        ),
      ],
    ),
    lesson(
      'Reading',
      'Multiple Choice',
      'Academic passage with multiple choice questions and evidence in Vietnamese.',
      'Memory and practice',
      'Students who spaced their practice over several days remembered more vocabulary a week later than those who studied in one sitting. Both groups studied for the same total time.',
      [
        q(
          'What differed between the groups?',
          ['Study duration', 'Timing of practice', 'Number of words'],
          'Timing of practice',
          'Tổng thời gian bằng nhau, cách phân bổ buổi học khác nhau.',
        ),
      ],
    ),
    lesson(
      'Writing',
      'Task 1',
      'Academic Task 1; provide a complete labelled table, units and dates; ask for overview and comparisons in at least 150 words.',
      'Commuting choices',
      'Share of commutes in Brookton (%)\nMode                 2010      2020\nCar                         65          49\nBus                         25          31\nBicycle                   10          20',
      [
        open(
          'essay',
          'Summarise the main features of the table and make comparisons where relevant. Write at least 150 words.',
        ),
      ],
    ),
    lesson(
      'Writing',
      'Task 2',
      'Academic essay question. Require at least 250 words, reasons and examples.',
      'Cities and public space',
      'Some people think city centres should be closed to private cars. Others believe that this would make life more difficult for residents.',
      [open('essay', 'Discuss both views and give your own opinion. Write at least 250 words.')],
    ),
  ],
  TOEIC: [
    lesson(
      'Listening',
      'Part 1',
      'Photograph descriptions: provide four spoken statements, exactly one matches the supplied photograph.',
      'At a café',
      'A. A cup is resting on a saucer.\nB. A woman is pouring milk.\nC. Several glasses are on a shelf.\nD. Someone is clearing a table.',
      [
        q(
          'Which statement describes the photograph?',
          ['A', 'B', 'C', 'D'],
          'A',
          'Chiếc tách đang đặt trên đĩa. Các hành động rót sữa và dọn bàn không xuất hiện.',
        ),
      ],
      0,
    ),
    lesson(
      'Listening',
      'Part 2',
      'Question–response in a workplace. Put the stimulus and all lettered spoken replies in material, with letter-only answer options.',
      'A meeting room',
      'Mia: Where will the briefing take place?\nBen: A. At half past eight.\nBen: B. In the small conference room.\nBen: C. Yes, it was brief.',
      [
        q(
          'Choose the best response.',
          ['A', 'B', 'C'],
          'B',
          'Where hỏi địa điểm. “At half past eight” là bẫy trả lời thời gian.',
        ),
      ],
    ),
    lesson(
      'Listening',
      'Part 3',
      'A workplace conversation between two or three speakers followed by multiple choice questions with four options.',
      'An urgent delivery',
      "Mia: The printer paper hasn't arrived.\nLeo: I'll call the supplier. Meanwhile, there are two boxes in the training room.\nMia: Thanks, I'll get those now.",
      [
        q(
          'What will Mia do next?',
          ['Call a customer', 'Move a printer', 'Collect some paper', 'Order two boxes'],
          'Collect some paper',
          'Leo gọi nhà cung cấp. Mia nói sẽ đi lấy giấy, nên chú ý đúng người thực hiện.',
        ),
      ],
    ),
    lesson(
      'Listening',
      'Part 4',
      'Single-speaker workplace announcement with four-option questions.',
      'A platform change',
      'Attention passengers. The nine fifteen train to Lakewood will depart from platform four instead of platform two. Its departure time is unchanged.',
      [
        q(
          'What has changed?',
          ['The destination', 'The fare', 'The departure time', 'The platform'],
          'The platform',
          'Thông báo đổi sân ga từ số 2 sang số 4, giờ tàu giữ nguyên.',
        ),
      ],
    ),
    lesson(
      'Reading',
      'Part 5',
      'Independent incomplete business sentences with four grammar or vocabulary options.',
      'Office updates',
      'Choose the option that best completes the sentence.',
      [
        q(
          'The revised timetable will take ____ on Monday.',
          ['place', 'effect', 'time', 'action'],
          'effect',
          'Take effect là cụm cố định nghĩa là bắt đầu có hiệu lực.',
        ),
      ],
    ),
    lesson(
      'Reading',
      'Part 6',
      'A business passage with numbered blanks, four alternatives per blank including sentence insertion.',
      'A new supplier',
      'Dear colleagues,\nOur new supplier starts on Monday. Please send all orders to Ms Tran, who will [1] incoming requests.\nBest,\nOperations',
      [
        q(
          'Choose the word for [1].',
          ['manage', 'management', 'managed', 'manager'],
          'manage',
          'Sau will dùng động từ nguyên mẫu.',
        ),
      ],
    ),
    lesson(
      'Reading',
      'Part 7',
      'One or more realistic emails, notices or business documents; four options; cite evidence.',
      'An office notice',
      'To all staff: The main entrance will be painted on Thursday. Use the east door until Friday morning. Deliveries should continue to use the loading bay.',
      [
        q(
          'Where should staff enter on Thursday?',
          ['The main entrance', 'The east door', 'The loading bay', 'The south gate'],
          'The east door',
          'Thông báo nêu “Use the east door”. Loading bay chỉ dành cho giao hàng.',
        ),
      ],
    ),
    lesson(
      'Speaking',
      'Read aloud',
      'Provide a workplace announcement of 45–70 words to read aloud.',
      'A welcome announcement',
      'Welcome to the Riverside Business Centre. Please collect your visitor pass at reception before entering the exhibition hall. Our staff will be happy to answer questions about the schedule.',
      [open('spoken', 'Read the announcement aloud clearly.')],
    ),
    lesson(
      'Speaking',
      'Respond to questions',
      'Ask a workplace or survey question requiring a spoken reply.',
      'Business travel',
      'A travel agency is interviewing clients about work trips.',
      [open('spoken', 'How often do you travel for work, and what transport do you use?')],
    ),
    lesson(
      'Speaking',
      'Express an opinion',
      'Ask for an opinion on a workplace issue with supporting reasons.',
      'Working from home',
      'Your company is considering one remote working day each week.',
      [open('spoken', 'Do you support this change? Give reasons for your opinion.')],
    ),
    lesson(
      'Writing',
      'Viết câu',
      'Provide two keywords and a photograph. Ask for one accurate sentence using both words.',
      'A photograph',
      'Keywords: cup / on',
      [open('essay', 'Write one sentence about the picture using both keywords.')],
      0,
    ),
    lesson(
      'Writing',
      'Email phản hồi',
      'Provide a realistic incoming business email and two or three specific instructions for the reply.',
      'A booking request',
      'From: Liz Park\nSubject: Workshop venue\nCould you tell me if your training room is available on 12 May for a group of 20? We would also like to know about equipment.',
      [open('essay', 'Reply to Liz. Give two details about the room and ask one question.')],
    ),
  ],
};
