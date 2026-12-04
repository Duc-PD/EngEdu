const { test, expect } = require('@playwright/test');
const { recording } = require('./listening-fixture.cjs');
const ai = (body) => ({ json: { choices: [{ message: { content: JSON.stringify(body) } }] } });
const grade = {
  score: 7,
  summary: 'Nhận xét bài làm mẫu.',
  criteria: [{ name: 'Coherence and cohesion', score: '7', feedback: 'Ý chính rõ ràng.' }],
  errors: [],
  corrections: [],
  plan: ['Phát triển thêm dẫn chứng.'],
  model: 'A revised model response.',
};
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'user:test-student:engedu:voice',
      JSON.stringify({ autoSpeak: false, rate: 1, language: 'en-US' }),
    ),
  );
  await page.route('https://api.openai.com/**', (route) => route.abort());
});
test('Chat handles typed and recorded turns, translation and topic changes', async ({
  page,
}, info) => {
  let voice = false,
    history;
  await page.route('**/v1/chat/turn', async (route) => {
    const req = route.request();
    voice = req.headers()['content-type'].startsWith('multipart/');
    let learner;
    if (voice) {
      const form = await new Response(req.postDataBuffer(), {
        headers: { 'content-type': req.headers()['content-type'] },
      }).formData();
      expect(form.get('file').size).toBeGreaterThan(0);
      history = JSON.parse(form.get('context'));
      learner = 'I went to the park.';
    } else {
      history = req.postDataJSON();
      learner = history.text;
    }
    await route.fulfill({
      json: {
        hearing: 'clear',
        transcript: learner,
        reply_en: 'That sounds lovely. What did you see?',
        translation_vi: 'Nghe hay đấy. Bạn đã thấy gì?',
        grammar_tip: learner.includes('go yesterday') ? 'Dùng went cho hành động hôm qua.' : null,
      },
    });
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Trò chuyện với AI' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('desktop.png') });
  await page.getByRole('button', { name: 'Nhập bằng bàn phím' }).click();
  await page.getByPlaceholder('Viết bằng tiếng Anh…').fill('I go yesterday.');
  await page.getByRole('button', { name: 'Gửi tin nhắn' }).click();
  await expect(page.getByText('Dùng went cho hành động hôm qua.')).toBeVisible();
  await page.getByRole('button', { name: 'Dịch', exact: true }).last().click();
  await expect(page.getByText('Nghe hay đấy. Bạn đã thấy gì?')).toBeVisible();
  await page.getByRole('button', { name: 'Bắt đầu ghi âm' }).click();
  await expect(page.getByText('Đang lắng nghe bạn')).toBeVisible();
  await page.waitForTimeout(1150);
  await page.getByRole('button', { name: 'Gửi bản ghi' }).click();
  await expect(page.getByText('I went to the park.', { exact: true })).toBeVisible();
  expect(voice).toBe(true);
  expect(history.history.length).toBeGreaterThan(1);
  await page.getByRole('button', { name: /Du lịch & khám phá/ }).click();
  await expect(page.getByText(/Where would you love to go next/)).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: info.outputPath('mobile.png') });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
test('Oxford, grammar quiz and practice are reachable on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/v1/chat/completions', (r) =>
    r.fulfill(
      ai({
        examples: [],
        questions: Array.from({ length: 5 }, (_, i) => ({
          prompt: 'Choose the verb ' + i,
          options: ['works', 'work', 'worked', 'working'],
          answer: 0,
          explanation: 'Chủ ngữ số ít.',
        })),
      }),
    ),
  );
  await page.goto('/');
  await page.getByRole('tab', { name: 'Grammar', exact: true }).click();
  await page.getByRole('tab', { name: 'Oxford 5000' }).click();
  await page.getByRole('tab', { name: 'C1' }).click();
  await page.getByRole('textbox', { name: 'Tìm từ' }).fill('allegedly');
  await page.getByRole('button', { name: /allegedly/ }).click();
  await expect(page.getByText('theo lời cáo buộc', { exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Ngữ pháp', exact: true }).click();
  await page.getByRole('button', { name: 'Hiện tại đơn', exact: true }).click();
  await page.getByRole('button', { name: 'Tạo 5 câu trắc nghiệm' }).click();
  await page.getByRole('button', { name: 'works', exact: true }).first().click();
  await expect(page.getByText(/Chính xác. Chủ ngữ số ít/)).toBeVisible();
  await page.getByRole('tab', { name: 'IELTS', exact: true }).click();
  await expect(page.getByText(/Chưa có đề cho phần này/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tạo bài mới với AI' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Xem transcript' })).toHaveCount(0);
  await page.getByRole('tab', { name: 'TOEIC', exact: true }).click();
  await expect(page.getByText(/Chưa có đề cho phần này/)).toBeVisible();
  await expect(page.getByRole('img', { name: 'Ảnh cho câu hỏi' })).toHaveCount(0);
  await page.getByRole('tab', { name: 'Kiểm tra', exact: true }).click();
  await page.getByRole('tab', { name: 'Full-Format L&R' }).click();
  await expect(page.getByText('120 phút · 200 câu')).toBeVisible();
});
test('An expired writing test locks, retries grading after reload and saves one result', async ({
  page,
}) => {
  let submitted,
    fail = true;
  await page.route('**/v1/chat/completions', async (r) => {
    const req = r.request().postDataJSON(),
      sys = req.messages[0].content;
    if (sys.startsWith('Create an original')) {
      const spec = JSON.parse(req.messages[1].content);
      await r.fulfill(
        ai({
          title: 'Test ' + spec.part,
          material: 'Sample writing material.',
          questions: [
            {
              kind: 'essay',
              prompt: 'Write your response.',
              options: [],
              answer: 'The survey shows a shift toward public transport.',
              explanation: 'Nêu xu hướng chính của số liệu.',
            },
          ],
        }),
      );
    } else {
      submitted = JSON.parse(req.messages[1].content);
      if (fail) await r.fulfill({ status: 503, json: {} });
      else await r.fulfill(ai(grade));
    }
  });
  await page.goto('/');
  await page.getByRole('tab', { name: 'IELTS', exact: true }).click();
  await page.getByRole('tab', { name: 'Kiểm tra', exact: true }).click();
  await page.getByRole('tab', { name: 'Writing', exact: true }).last().click();
  await page.getByRole('button', { name: 'Tạo đề và bắt đầu' }).click();
  await page.getByRole('textbox').fill('My first task response.');
  await page.getByRole('button', { name: 'Tiếp', exact: true }).click();
  await page.getByRole('textbox').fill('My second task response.');
  await page.getByRole('tab', { name: 'Chat', exact: true }).click();
  await page.clock.install();
  await page.clock.fastForward(3601000);
  await page.getByRole('tab', { name: 'IELTS', exact: true }).click();
  await expect(page.getByText('Bài thi đã nộp', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Chấm lại bài đã lưu' })).toBeVisible();
  expect(submitted.work[1].prompts[0].response).toBe('My second task response.');
  fail = false;
  await page.reload();
  await page.getByRole('tab', { name: 'IELTS', exact: true }).click();
  await page.getByRole('tab', { name: 'Kiểm tra', exact: true }).click();
  await expect(page.getByText('Nhận xét bài làm mẫu.')).toBeVisible();
  await page.getByRole('button', { name: 'Về phòng thi' }).click();
  await expect(page.getByRole('button', { name: /Writing · .*7\/9/ })).toHaveCount(1);
  await page.getByRole('button', { name: /Writing · .*7\/9/ }).click();
  await page.getByRole('button', { name: 'Xem đáp án và bài mẫu' }).click();
  await expect(page.getByText(/Bài mẫu · The survey shows/)).toBeVisible();
  const original = await page.evaluate(
    () => JSON.parse(localStorage.getItem('user:test-student:engedu:exams:v1:IELTS')).history[0],
  );
  await page.getByRole('button', { name: 'Làm lại đề này' }).click();
  await expect(page.getByRole('textbox')).toHaveValue('');
  const restarted = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('user:test-student:engedu:exams:v1:IELTS')),
  );
  expect(restarted.attempt.paperCode).toBe(original.paperCode);
  expect(restarted.attempt.id).not.toBe(original.id);
  expect(restarted.history).toHaveLength(1);
});
test('IELTS speaking enforces preparation and timed parts', async ({ page }) => {
  let lastTranscript = '';
  await page.route('**/v1/audio/transcriptions', (r) =>
    r.fulfill({ json: { text: 'I learned to swim with a friend.' } }),
  );
  await page.route('**/v1/chat/completions', async (r) => {
    const req = r.request().postDataJSON(),
      data = JSON.parse(req.messages[1].content),
      part = data.part;
    if (data.work) {
      lastTranscript = data.work[1].prompts[0].response;
      await r.fulfill(ai(grade));
      return;
    }
    await r.fulfill(
      ai({
        title: 'Topic ' + part,
        material: 'Describe a skill.',
        questions: Array.from({ length: part === 'Part 2' ? 1 : 4 }, () => ({
          kind: 'spoken',
          prompt: 'What did you learn?',
          options: [],
          answer: 'I learned how to cycle with my brother.',
          explanation: 'Trả lời bằng một trải nghiệm riêng.',
        })),
      }),
    );
  });
  await page.goto('/');
  await page.getByRole('tab', { name: 'IELTS', exact: true }).click();
  await page.getByRole('tab', { name: 'Kiểm tra', exact: true }).click();
  await page.getByRole('tab', { name: 'Speaking', exact: true }).last().click();
  await page.clock.install();
  await page.getByRole('button', { name: 'Tạo đề và bắt đầu' }).click();
  await expect(page.getByText('Topic Part 1')).toBeVisible();
  await page.clock.fastForward(240100);
  await expect(page.getByText('Part 2 · Chuẩn bị')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ghi câu trả lời' })).toBeDisabled();
  await page.clock.fastForward(60000);
  await expect(page.getByText('Part 2 · Trình bày')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ghi câu trả lời' })).toBeEnabled();
  await page.getByRole('button', { name: 'Ghi câu trả lời' }).click();
  await expect(page.getByRole('button', { name: 'Kết thúc ghi âm' })).toBeVisible();
  await page.waitForTimeout(1100);
  await page.clock.fastForward(120000);
  await expect(page.getByText('Topic Part 3')).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          Object.keys(JSON.parse(localStorage.getItem('user:test-student:engedu:exams:v1:IELTS')).attempt.clips)
            .length,
      ),
    )
    .toBe(1);
  await page.clock.fastForward(300100);
  await expect(page.getByText('Nhận xét bài làm mẫu.')).toBeVisible();
  expect(lastTranscript).toBe('I learned to swim with a friend.');
});

test('TOEIC Full-Format locks Listening at 45 minutes and persists the scaled result', async ({
  page,
}) => {
  let raw,
    audioCount = 0,
    releaseAudio;
  const lastAudio = new Promise((resolve) => {
    releaseAudio = resolve;
  });
  await page.route('**/v1/audio/speech', async (route) => {
    audioCount++;
    if (audioCount === 34) await lastAudio;
    return route.fulfill({
      contentType: 'application/octet-stream',
      body: recording(route.request().postDataJSON().input),
    });
  });
  await page.route('**/v1/chat/completions', async (r) => {
    const req = r.request().postDataJSON(),
      sys = req.messages[0].content,
      data = JSON.parse(req.messages[1].content);
    if (data.raw) {
      raw = data.raw;
      await r.fulfill(ai(grade));
      return;
    }
    const count = Number(sys.match(/Exactly (\d+) questions/)[1]);
    const options = data.part === 'Part 2' ? ['A', 'B', 'C'] : ['A', 'B', 'C', 'D'];
    const block = JSON.parse(data.context).block;
    const source = Array.from({ length: count }, (_, i) =>
      (data.part === 'Part 2' ? 'Mia: Who delivered parcel ' + i + '?\nBen: ' : '') +
        options.map((label) => label + '. ' + block + 'parcel' + i + label).join(' '),
    ).join('\n');
    await r.fulfill(
      ai({
        title: 'Mock ' + data.part,
        material: data.part === 'Part 6' ? 'Message ' + block + ' [1] [2] [3] [4]' : source,
        questions: Array.from({ length: count }, (_, i) => ({
          kind: 'choice',
          prompt:
            data.part === 'Part 5'
              ? 'Team ' + block + ' ___ in room ' + i + '.'
              : 'Pick option [' + (i + 1) + '] for case ' + block,
          options,
          answer: 'A',
          explanation: 'A là đáp án.',
        })),
      }),
    );
  });
  await page.goto('/');
  await page.getByRole('tab', { name: 'TOEIC', exact: true }).click();
  await page.getByRole('tab', { name: 'Kiểm tra', exact: true }).click();
  await page.getByRole('tab', { name: 'Full-Format L&R' }).click();
  await page.clock.install();
  await page.getByRole('button', { name: 'Tạo đề và bắt đầu' }).click();
  await expect.poll(() => audioCount, { timeout: 30000 }).toBe(34);
  await expect(page.getByRole('button', { name: 'Nộp bài', exact: true })).toHaveCount(0);
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem('user:test-student:engedu:exams:v1:TOEIC'))?.attempt ?? null,
    ),
  ).toBeNull();
  await page.clock.fastForward(60000);
  releaseAudio();
  await expect(page.getByText('Mock Part 1')).toBeVisible({ timeout: 30000 });
  expect(audioCount).toBe(34);
  await page.getByRole('radio', { name: 'A', exact: true }).first().click();
  await page.clock.fastForward(45 * 60000 + 100);
  await expect(page.getByText('Mock Part 5')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Trước', exact: true })).toBeDisabled();
  await page.getByRole('radio', { name: 'A', exact: true }).first().click();
  await page.getByRole('button', { name: 'Nộp bài', exact: true }).click();
  await page.getByRole('button', { name: 'Xác nhận nộp' }).click();
  await expect(page.getByText('Bạn làm đúng 2 / 200 câu theo đáp án của đề.')).toBeVisible();
  expect(raw).toBeUndefined();
  await page.getByRole('button', { name: 'Nhận thêm nhận xét AI' }).click();
  await expect(page.getByText('Nhận xét bài làm mẫu.')).toBeVisible();
  expect(raw['Part 2'].total).toBe(25);
  expect(raw['Part 7'].total).toBe(54);
  await page.reload();
  await page.getByRole('tab', { name: 'TOEIC', exact: true }).click();
  await page.getByRole('tab', { name: 'Kiểm tra', exact: true }).click();
  await expect(page.getByRole('button', { name: /Full-Format L&R · .*20\/990/ })).toBeVisible();
});
