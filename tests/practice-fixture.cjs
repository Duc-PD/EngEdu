exports.seedPaper = async (page, exam, mode, block) => {
  const code = exam + '-P-FIXTURE-' + mode + '-' + block.part;
  await page.addInitScript(
    (paper) => {
      const key = 'user:test-student:engedu:paper:v1:' + paper.code;
      localStorage.setItem(key, JSON.stringify(paper));
    },
    { code, exam, mode, kind: 'practice', created: 1, language: 'en-US', blocks: [block] },
  );
  return code;
};

exports.seedProductivePaper = (page, exam, skill) =>
  exports.seedPaper(page, exam, skill, {
    part: skill === 'Speaking' ? 'Part 1' : 'Viết câu',
    title: 'Travel to work',
    material: 'Discuss your daily commute.',
    questions: [
      {
        kind: skill === 'Speaking' ? 'spoken' : 'essay',
        prompt: 'How do you travel to work?',
        options: [],
        answer: 'I normally walk to work.',
        explanation: 'Dùng thì hiện tại đơn.',
      },
    ],
  });
