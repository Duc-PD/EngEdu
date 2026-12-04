const { test, expect } = require('@playwright/test');
const { recording } = require('./listening-fixture.cjs');

test('TOEIC photo practice prepares all six distinct photos and tracks, and retakes the saved paper', async ({
  page,
}) => {
  const photos = [],
    audio = [];
  await page.route('**/v1/chat/completions', (route) => {
    const data = JSON.parse(route.request().postDataJSON().messages[1].content);
    photos.push(data.photograph);
    const block = {
      title: 'Photograph ' + photos.length,
      material:
        'A. ' +
        data.photograph +
        '\nB. A bell is ringing.\nC. A desk is empty.\nD. A shelf is full.',
      questions: [
        {
          kind: 'choice',
          prompt: 'Which statement describes the photograph?',
          options: ['A', 'B', 'C', 'D'],
          answer: 'A',
          explanation: 'Mô tả A khớp với ảnh.',
        },
      ],
    };
    return route.fulfill({ json: { choices: [{ message: { content: JSON.stringify(block) } }] } });
  });
  await page.route('**/v1/audio/speech', (route) => {
    const text = route.request().postDataJSON().input;
    audio.push(text);
    return route.fulfill({ contentType: 'application/octet-stream', body: recording(text) });
  });
  const btn = (name) => page.getByRole('button', { name, exact: true });
  await page.goto('/');
  await page.getByRole('tab', { name: 'TOEIC', exact: true }).click();
  await btn('Tạo bài mới với AI').click();
  const images = new Set();
  for (let i = 1; i <= 6; i++) {
    await expect(page.getByText('Câu ' + i + ' / 6', { exact: true })).toBeVisible();
    const photo = page.getByRole('img', { name: 'Ảnh cho câu hỏi' });
    images.add(await photo.getAttribute('src'));
    await page.getByRole('radio', { name: i === 1 ? 'B' : 'A', exact: true }).click();
    if (i < 6) await btn('Câu sau').click();
  }
  expect(images.size).toBe(6);
  expect(new Set(photos).size).toBe(6);
  expect(new Set(audio).size).toBe(6);
  await btn('Kiểm tra đáp án').click();
  await expect(page.getByText(/Chính xác. Mô tả A/)).toBeVisible();
  for (let i = 0; i < 5; i++) await btn('Câu trước').click();
  await expect(page.getByRole('radio', { name: 'B', exact: true })).toBeChecked();
  await expect(page.getByText(/Đáp án: A/)).toBeVisible();
  await btn('Làm lại đề này').click();
  await expect(btn('Kiểm tra đáp án')).toBeDisabled();
  await btn('Danh sách đề').click();
  await expect(page.getByRole('button', { name: /^TOEIC-P-/ })).toHaveCount(1);
  expect([photos.length, audio.length]).toEqual([6, 6]);
});

test('A new TOEIC paper retries incomplete keys and repeated questions, then archives the distinct version', async ({
  page,
}) => {
  const tab = (name) => page.getByRole('tab', { name, exact: true }).click();
  const create = () => page.getByRole('button', { name: 'Tạo bài mới với AI' }).click();
  let calls = 0;
  await page.route('**/v1/chat/completions', async (route) => {
    calls++;
    const second = calls >= 4;
    const items = second
      ? [
          ['The editor ___ the proofs yesterday.', 'checked'],
          ['The author ___ the draft tomorrow.', 'will submit'],
          ['The editor is ___ the next volume.', 'preparing'],
        ]
      : [
          ['Our shop ___ at eight.', 'opens'],
          ['The clerk ___ two receipts yesterday.', 'printed'],
          ['We are ___ a replacement.', 'ordering'],
        ];
    const body = {
      title: second
        ? 'Publishing schedule'
        : calls === 3
          ? 'Same questions with a new title'
          : 'Inside the shop',
      material: 'Choose the correct word.',
      questions: items.map(([prompt, answer], i) => ({
        kind: 'choice',
        prompt,
        options: [answer, 'distant', 'slowly', 'without'],
        answer: calls === 1 && i === 0 ? '' : answer,
        explanation: 'Chọn dạng động từ phù hợp.',
      })),
    };
    await route.fulfill({ json: { choices: [{ message: { content: JSON.stringify(body) } }] } });
  });
  await page.goto('/');
  await tab('TOEIC');
  await tab('Reading');
  await tab('Part 5');
  await create();
  await expect(page.getByText('Inside the shop', { exact: true })).toBeVisible();
  const originalCode = (await page.getByText(/Mã đề TOEIC-P-/).innerText()).split('Mã đề ')[1];
  await page.getByRole('button', { name: 'Danh sách đề', exact: true }).click();
  await create();
  await expect(page.getByText('Publishing schedule', { exact: true })).toBeVisible();
  const nextCode = (await page.getByText(/Mã đề TOEIC-P-/).innerText()).split('Mã đề ')[1];
  expect(nextCode).not.toBe(originalCode);
  expect(calls).toBe(4);
  await page.getByRole('button', { name: 'Danh sách đề', exact: true }).click();
  await expect(page.getByRole('button', { name: /^TOEIC-P-/ })).toHaveCount(2);
  await page.getByRole('button', { name: new RegExp(originalCode) }).click();
  await expect(page.getByText('Inside the shop', { exact: true })).toBeVisible();
  expect(calls).toBe(4);
});

test('An IELTS Listening test resumes missing tracks after reload and starts with four complete sections', async ({
  page,
}) => {
  let texts = 0,
    sounds = 0,
    fail = true;
  const lines = [
    'The pottery workshop in March costs forty pounds per person and includes lunch and a handbook.',
    'Our community gallery opens every Saturday afternoon and local guides discuss landscape paintings before tea.',
    'The students counted red squirrels at dawn in three parks and compared each set of observations.',
    'Coastal erosion is measured with sensors placed beside granite cliffs throughout the winter months.',
  ];
  await page.route('**/v1/chat/completions', (route) => {
    const { part } = JSON.parse(route.request().postDataJSON().messages[1].content);
    const index = Number(part.slice(-1)) - 1;
    texts++;
    const script = Array.from(
      { length: 30 },
      (_, i) => (index === 0 || index === 2 ? (i % 2 ? 'Alex: ' : 'Mia: ') : '') + lines[index],
    ).join('\n');
    const questionWords = lines[index].replace(/\./g, '').split(' ').slice(0, 10);
    return route.fulfill({
      json: {
        choices: [
          {
            message: {
              content: JSON.stringify({
                title: 'Listening set ' + (index + 1),
                material: script,
                questions: questionWords.map((word, i) => ({
                  kind: 'gap',
                  prompt: 'Note ' + (i + 1) + ' ___',
                  options: [],
                  answer: word,
                  explanation: 'Từ này xuất hiện trong bản ghi.',
                })),
              }),
            },
          },
        ],
      },
    });
  });
  await page.route('**/v1/audio/speech', (route) => {
    const { input } = route.request().postDataJSON();
    if (fail && input.includes('community gallery'))
      return route.fulfill({ status: 503, json: {} });
    if (input.includes('pottery workshop')) sounds++;
    return route.fulfill({ contentType: 'application/octet-stream', body: recording(input) });
  });
  const room = async () => {
    await page.getByRole('tab', { name: 'IELTS', exact: true }).click();
    await page.getByRole('tab', { name: 'Kiểm tra', exact: true }).click();
  };
  await page.goto('/');
  await room();
  await page.getByRole('button', { name: 'Tạo đề và bắt đầu' }).click();
  await expect(page.getByText(/tạm thời quá tải/)).toBeVisible({ timeout: 30000 });
  await expect(page.getByRole('button', { name: 'Nộp bài', exact: true })).toHaveCount(0);
  const firstSectionCalls = sounds;
  expect(firstSectionCalls).toBeGreaterThan(0);
  fail = false;
  await page.reload();
  await room();
  await page.getByRole('button', { name: 'Đề đã lưu' }).click();
  await page.getByRole('button', { name: /^IELTS-T-/ }).click();
  await expect(page.getByText('Listening set 1', { exact: true })).toBeVisible({ timeout: 30000 });
  const attempt = await page.evaluate(
    () => JSON.parse(localStorage.getItem('user:test-student:engedu:exams:v1:IELTS')).attempt,
  );
  expect(attempt.blocks).toHaveLength(4);
  expect(attempt.blocks.every((b) => b.audioRef && b.questions.length === 10)).toBe(true);
  expect(attempt.end - attempt.start).toBe(30 * 60000);
  expect([texts, sounds]).toEqual([4, firstSectionCalls]);
});
