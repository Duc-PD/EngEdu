const { test, expect } = require('@playwright/test');
const { seedPaper, seedProductivePaper } = require('./practice-fixture.cjs');
const { recording } = require('./listening-fixture.cjs');
const jsonReply = (value) => ({
  json: { choices: [{ message: { content: JSON.stringify(value) } }] },
});
test.beforeEach(async ({ page }) => {
  await page.route('https://api.openai.com/**', (r) => r.abort());
});
test('Reading matrix, mobile navigation and the Section 4 audio worksheet', async ({
  page,
}, info) => {
  const reading = await seedPaper(page, 'IELTS', 'Reading', {
    part: 'Matching Information',
    title: 'Cooling the city, one roof at a time',
    material:
      'A. Planners chose a school.\nB. Staff measured water.\nC. Trees provided shade.\nD. Schools shared sensors.',
    questions: [
      {
        kind: 'choice',
        prompt: 'Which paragraph mentions sharing equipment?',
        options: ['A', 'B', 'C', 'D'],
        answer: 'D',
        explanation: 'Đoạn D nói về thiết bị.',
      },
    ],
  });
  const words = [
    'shade',
    'bench',
    'dawn',
    'pavement',
    'wind',
    'canopy',
    'tanks',
    'mulch',
    'garden',
    'Friday',
  ];
  const listening = await seedPaper(page, 'IELTS', 'Listening', {
    part: 'Section 4',
    title: 'City observations',
    material: (words.join('. ') + '. ').repeat(10),
    questions: words.map((answer, i) => ({
      kind: 'gap',
      prompt: 'Observation ' + (i + 1) + ': ___',
      options: [],
      answer,
      explanation: 'Học sinh ghi số liệu quan sát được.',
    })),
  });
  await page.route('**/v1/audio/speech', (r) =>
    r.fulfill({
      contentType: 'application/octet-stream',
      body: recording(r.request().postDataJSON().input),
    }),
  );
  await page.goto('/');
  await page.getByRole('tab', { name: 'IELTS', exact: true }).click();
  await page.getByRole('tab', { name: 'Reading', exact: true }).click();
  await page.getByRole('button', { name: new RegExp(reading) }).click();
  await expect(page.getByText('Cooling the city, one roof at a time')).toBeVisible();
  await page.getByRole('radio', { name: 'Câu 1 · D', exact: true }).click();
  await page.getByRole('button', { name: 'Ghi chú', exact: true }).click();
  await page.getByRole('textbox', { name: 'Ghi chú của bạn' }).fill('equipment → paragraph D');
  await page.getByRole('button', { name: 'Ghi chú', exact: true }).click();
  await page.getByRole('button', { name: 'Kiểm tra đáp án' }).click();
  await expect(page.getByText(/Chính xác. Đoạn D/)).toBeVisible();
  await page.screenshot({ path: info.outputPath('reading.png') });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('tab', { name: 'Câu hỏi', exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Câu 1 · D', exact: true })).toBeChecked();
  await page.getByRole('tab', { name: 'Listening', exact: true }).click();
  await page.getByRole('tab', { name: 'Section 4', exact: true }).click();
  await page.getByRole('button', { name: new RegExp(listening) }).click();
  await expect(page.getByText('Questions 31–40')).toBeVisible();
  await page.getByRole('textbox', { name: /Câu 31 ·/ }).fill('shade');
  await page.getByRole('button', { name: 'Nghe bài', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Tạm dừng bài nghe' })).toBeVisible();
  await page.getByRole('button', { name: 'Tiến 5 giây' }).click();
  await page.getByRole('button', { name: 'Tạm dừng bài nghe' }).click();
  await page.getByRole('button', { name: 'Tốc độ 1x' }).click();
  await expect(page.getByRole('button', { name: 'Tốc độ 1.2x' })).toBeVisible();
  await page.getByRole('button', { name: 'Đến câu 40' }).click();
  await page.getByRole('textbox', { name: /Câu 40 ·/ }).fill('Friday');
  await page.getByRole('button', { name: 'Kiểm tra đáp án' }).click();
  await expect(page.getByText(/Chính xác. Học sinh ghi số liệu/)).toHaveCount(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
for (const accent of ['Anh–Mỹ', 'Anh–Anh']) {
  test('Echo plays its local greeting and caches replies in ' + accent, async ({ page }) => {
    let calls = 0;
    const reply = 'What a lovely afternoon. What did you enjoy most?';
    await page.route('**/v1/chat/turn', (r) =>
      r.fulfill({
        json: {
          hearing: 'clear',
          transcript: r.request().postDataJSON().text,
          reply_en: reply,
          translation_vi: 'Bạn thích điều gì nhất?',
          grammar_tip: null,
        },
      }),
    );
    await page.route('**/v1/audio/speech', (r) => {
      const body = r.request().postDataJSON();
      expect(body.model).toBe('gpt-4o-mini-tts');
      expect(body.input).toBe(reply);
      if (accent === 'Anh–Anh') {
        expect(body.voiceProfile).toBe('echo-en-GB');
        expect(body.instructions).toContain('contemporary British English');
      } else {
        expect(body.voiceProfile).toBeUndefined();
      }
      calls++;
      return r.fulfill({ contentType: 'application/octet-stream', body: Buffer.alloc(48000) });
    });
    await page.goto('/');
    if (accent === 'Anh–Anh') {
      await page.getByRole('button', { name: 'Cài đặt âm thanh' }).click();
      await page.getByRole('tab', { name: accent, exact: true }).click();
      await page.getByRole('button', { name: 'Xong', exact: true }).click();
    }
    await page.getByRole('button', { name: 'Nghe lại', exact: true }).click();
    await expect(page.getByText('Echo đang nói')).toBeVisible();
    expect(calls).toBe(0);
    await page.getByRole('button', { name: 'Nhập bằng bàn phím' }).click();
    await page.getByPlaceholder('Viết bằng tiếng Anh…').fill('I enjoyed the walk.');
    await page.getByRole('button', { name: 'Gửi tin nhắn' }).click();
    await expect(page.getByText(reply)).toBeVisible();
    await expect.poll(() => calls).toBe(1);
    await expect(page.getByText('Echo đang nói')).toBeVisible();
    await page.getByRole('button', { name: 'Nghe lại', exact: true }).last().click();
    await expect(page.getByText('Echo đang nói')).toBeVisible();
    expect(calls).toBe(1);
  });
}
test('British chat uses an available natural UK device voice when synthesis is busy', async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'user:test-student:engedu:voice',
      JSON.stringify({ autoSpeak: true, rate: 1, language: 'en-GB' }),
    );
    const deviceVoices = [
      ['en-US', 'Natural US'],
      ['en-GB', 'Standard UK'],
      ['en-GB', 'Natural UK'],
    ].map(([lang, name]) => ({ lang, name, voiceURI: name }));
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: class {} });
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        cancel() {},
        getVoices: () => deviceVoices,
        speak(utterance) {
          window.devicePlayback = [utterance.text, utterance.lang, utterance.voice?.name];
          utterance.onstart?.({});
        },
      },
    });
  });
  const reply = 'Did you enjoy the walk?';
  await page.route('**/v1/chat/turn', (r) =>
    r.fulfill({
      json: {
        hearing: 'clear',
        transcript: 'I went outside.',
        reply_en: reply,
        translation_vi: 'Bạn đi dạo có vui không?',
        grammar_tip: null,
      },
    }),
  );
  await page.route('**/v1/audio/speech', (r) => r.fulfill({ status: 429, json: {} }));
  await page.goto('/');
  await page.getByRole('button', { name: 'Nhập bằng bàn phím' }).click();
  await page.getByPlaceholder('Viết bằng tiếng Anh…').fill('I went outside.');
  await page.getByRole('button', { name: 'Gửi tin nhắn' }).click();
  await expect
    .poll(() => page.evaluate(() => window.devicePlayback))
    .toEqual([reply, 'en-GB', 'Natural UK']);
});

for (const [exam, skill, score] of [
  ['IELTS', 'Speaking', 7.5],
  ['TOEIC', 'Writing', 160],
]) {
  test(
    exam + ' ' + skill + ' displays a score, a quoted correction and the reason after completion',
    async ({ page }) => {
      const answer = 'She go to work every day.';
      const code = await seedProductivePaper(page, exam, skill);
      const feedback = {
        score,
        summary: 'Ý chính rõ ràng.',
        criteria: [{ name: 'Grammar', score: '7', feedback: 'Chú ý hòa hợp chủ ngữ và động từ.' }],
        corrections: [
          {
            original: 'She go',
            revised: 'She goes',
            reason: 'Chủ ngữ ngôi ba số ít cần động từ thêm -s.',
          },
        ],
        errors: [],
        plan: ['Ôn hiện tại đơn.'],
        model: 'She goes to work every day.',
      };
      await page.route('**/v1/chat/completions', (r) => {
        const payload = JSON.parse(r.request().postDataJSON().messages[1].content);
        expect(payload.work[0].prompts[0].response).toBe(answer);
        return r.fulfill(jsonReply(feedback));
      });
      await page.route('**/v1/audio/transcriptions', (r) => r.fulfill({ json: { text: answer } }));
      await page.goto('/');
      await page.getByRole('tab', { name: exam, exact: true }).click();
      await page.getByRole('tab', { name: skill, exact: true }).click();
      await page.getByRole('button', { name: new RegExp(code) }).click();
      if (skill === 'Speaking') {
        await page.getByRole('button', { name: 'Ghi câu trả lời' }).click();
        await page.waitForTimeout(700);
        await page.getByRole('button', { name: 'Kết thúc ghi âm' }).click();
      } else {
        await page.getByRole('textbox').fill(answer);
        await page.getByRole('button', { name: 'Hoàn thành và xem điểm' }).click();
      }
      await expect(
        page.getByText(exam === 'IELTS' ? /Band 7.5/ : /160 .*200 điểm TOEIC/),
      ).toBeVisible();
      await expect(page.getByText('She go', { exact: true })).toBeVisible();
      await expect(page.getByText('She goes', { exact: true })).toBeVisible();
      await expect(page.getByText(feedback.corrections[0].reason)).toBeVisible();
    },
  );
}
