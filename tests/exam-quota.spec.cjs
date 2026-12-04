const { test, expect } = require('@playwright/test');
const { seedProductivePaper } = require('./practice-fixture.cjs');
const tab = (p, name) => p.getByRole('tab', { name, exact: true }).last().click();
const btn = (p, name) => p.getByRole('button', { name, exact: true });
const reply = (data) => ({ json: { choices: [{ message: { content: JSON.stringify(data) } }] } });
const limited = {
  status: 429,
  headers: { 'Retry-After': '90' },
  json: { error: 'rate_limit', kind: 'rate' },
};

test('interrupted IELTS paper resumes after reload and productive grading retains both responses', async ({
  page,
}) => {
  const calls = [];
  let retry = false;
  let gradeCalls = 0;
  await page.route('**/v1/chat/completions', (r) => {
    const data = JSON.parse(r.request().postDataJSON().messages[1].content);
    if (data.work) {
      gradeCalls++;
      expect(data.work.map((b) => b.prompts[0].response)).toEqual([
        'My first response.',
        'My second response.',
      ]);
      return r.fulfill(
        gradeCalls === 1
          ? limited
          : reply({
              score: 6,
              summary: 'Đã nhận xét cả hai bài.',
              criteria: [],
              corrections: [],
              errors: [],
              plan: [],
              model: '',
            }),
      );
    }
    calls.push([data.part, JSON.parse(data.context).paper]);
    if (data.part === 'Task 2' && !retry) return r.fulfill(limited);
    return r.fulfill(
      reply({
        title: 'Quota test ' + data.part,
        material: 'Information about public transport in a town.',
        questions: [
          {
            kind: 'essay',
            prompt: 'Write about transport in ' + data.part + '.',
            options: [],
            answer: 'A sample answer in English.',
            explanation: 'Đề cập đến giao thông công cộng.',
          },
        ],
      }),
    );
  });
  async function room() {
    await page.goto('/');
    await tab(page, 'IELTS');
    await tab(page, 'Kiểm tra');
    await tab(page, 'Writing');
  }
  await room();
  await btn(page, 'Tạo đề và bắt đầu').click();
  await expect(page.getByText(/thử lại sau 2 phút/)).toBeVisible();
  retry = true;
  await room();
  await btn(page, 'Tiếp tục tạo đề').click();
  await page.getByRole('textbox').fill('My first response.');
  await btn(page, 'Tiếp').click();
  await page.getByRole('textbox').fill('My second response.');
  expect(calls.map(([part]) => part)).toEqual(['Task 1', 'Task 2', 'Task 2']);
  expect(new Set(calls.map(([, code]) => code)).size).toBe(1);
  await btn(page, 'Nộp bài').click();
  await btn(page, 'Xác nhận nộp').click();
  await expect(page.getByText(/Bài đã nộp được giữ lại/)).toBeVisible();
  await btn(page, 'Chấm lại bài đã lưu').click();
  await expect(page.getByText('Đã nhận xét cả hai bài.')).toBeVisible();
});

test('TOEIC writing practice restores the answer after a quota error and reload', async ({
  page,
}) => {
  const sentence = 'The visitors are waiting in a line.';
  const code = await seedProductivePaper(page, 'TOEIC', 'Writing');
  await page.route('**/v1/chat/completions', (r) => r.fulfill(limited));
  async function practice() {
    await page.goto('/');
    await tab(page, 'TOEIC');
    await tab(page, 'Writing');
    await page.getByRole('button', { name: new RegExp(code) }).click();
  }
  await practice();
  await page.getByRole('textbox').fill(sentence);
  await btn(page, 'Hoàn thành và xem điểm').click();
  await expect(page.getByText(/mở lại bài này để chấm sau/)).toBeVisible();
  await practice();
  await expect(page.getByRole('textbox')).toHaveValue(sentence);
});

test('a saved speaking recording can be transcribed and graded after quota returns', async ({
  page,
}) => {
  let available = false;
  await page.addInitScript(() => {
    const key = 'user:test-student:engedu:published:work:practice:IELTS:Speaking:Part 1';
    if (!localStorage.getItem(key))
      localStorage.setItem(
        key,
        JSON.stringify({
          context: '',
          answers: { '0.0': 'My earlier draft.' },
          clips: {},
        }),
      );
  });
  await page.route('**/v1/audio/transcriptions', (r) =>
    r.fulfill(available ? { json: { text: 'I enjoy cycling.' } } : limited),
  );
  await page.route('**/v1/chat/completions', (r) => {
    const data = JSON.parse(r.request().postDataJSON().messages[1].content);
    expect(data.work[0].prompts[0].response).toBe('I enjoy cycling.');
    return r.fulfill(
      reply({
        score: 6.5,
        summary: 'Đã chấm bản ghi cũ.',
        criteria: [],
        corrections: [],
        errors: [],
        plan: [],
        model: '',
      }),
    );
  });
  async function practice() {
    await page.goto('/');
    await tab(page, 'IELTS');
    await tab(page, 'Speaking');
    await page.getByRole('button', { name: /Tiếp tục bài đã lưu/ }).click();
  }
  await practice();
  await btn(page, 'Ghi lại').click();
  await page.waitForTimeout(600);
  await btn(page, 'Kết thúc ghi âm').click();
  await expect(page.getByText(/thử lại sau 2 phút/)).toBeVisible();
  await practice();
  available = true;
  await btn(page, 'Thử chuyển văn bản lại').click();
  await expect(page.getByText('Đã chấm bản ghi cũ.')).toBeVisible();
});
