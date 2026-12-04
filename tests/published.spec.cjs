const { test, expect } = require('@playwright/test');
const { recording } = require('./listening-fixture.cjs');

test('Official materials pair a recording with its paper and preserve answers separately', async ({
  page,
}) => {
  const requested = new Set();
  page.on('request', (request) => requested.add(new URL(request.url()).pathname));
  await page.route('**/engedu-material/**', (route) => route.fulfill({ status: 204 }));
  await page.route('https://www.youtube-nocookie.com/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '' }),
  );
  await page.route('https://assets.cambridge.org/**', (route) => route.fulfill({ status: 204 }));
  await page.goto('/');
  const tab = (label) => page.getByRole('tab', { name: label, exact: true }).click();
  await tab('IELTS');
  await tab('Đề đã công bố');
  await expect(page.locator('iframe')).toHaveAttribute('src', '/engedu-material/form-paper');
  await page.getByRole('button', { name: 'Nghe bài', exact: true }).click();
  await expect.poll(() => requested.has('/engedu-material/form-audio')).toBe(true);
  const sheet = page.getByRole('textbox', { name: 'Đáp án đề đã công bố' });
  await sheet.fill('1. afternoon');
  await tab('Bài 2');
  await expect(page.locator('iframe')).toHaveAttribute('src', '/engedu-material/notes-paper');
  await expect(sheet).toHaveValue('');
  await tab('Bài 1');
  await expect(sheet).toHaveValue('1. afternoon');
  await tab('Reading');
  await tab('Đề đã công bố');
  await expect(page.locator('iframe')).toHaveAttribute('src', /9781009454735_excerpt\.pdf#page=7$/);
  await tab('TOEIC');
  await tab('Đề đã công bố');
  await tab('Part 3');
  await expect(page.locator('iframe')).toHaveAttribute('src', /embed\/zowIrkAdIVY$/);
  await tab('Reading');
  await tab('Đề đã công bố');
  await tab('Part 7');
  await tab('Bài 4');
  await expect(page.getByText('Nhóm nhiều văn bản')).toBeVisible();
  await expect(page.locator('iframe')).toHaveAttribute('src', /embed\/aFIwOA6lsPY$/);
});

test('TOEIC Part 2 generates three spoken alternatives and preserves distinct voices', async ({
  page,
}) => {
  const material = Array.from(
    { length: 10 },
    (_, i) =>
      'Mia: Where is office ' + (i + 1) + '?\nBen: A. On the left. B. Next year. C. It was late.',
  ).join('\n');
  let audioCalls = 0,
    textCalls = 0,
    release;
  const waiting = new Promise((resolve) => {
    release = resolve;
  });
  await page.route('**/v1/chat/completions', (route) => {
    const prompt = route.request().postDataJSON().messages[0].content;
    textCalls++;
    expect(prompt).toContain('exactly 3 alternatives');
    expect(prompt).toContain('Exactly 10 questions');
    return route.fulfill({
      json: {
        choices: [
          {
            message: {
              content: JSON.stringify({
                title: 'Workplace questions',
                material:
                  textCalls === 1 ? material.replace('Mia: Where is office 7?\n', '') : material,
                questions: Array.from({ length: 10 }, (_, i) => ({
                  kind: 'choice',
                  prompt: 'Choose the best response for item ' + (i + 1),
                  options:
                    i === 0
                      ? ['A. On the left.', 'B. Next year.', 'C. It was late.']
                      : ['A', 'B', 'C'],
                  answer: i === 0 ? 'A. On the left.' : 'A',
                  explanation: 'Đáp án nêu vị trí.',
                })),
              }),
            },
          },
        ],
      },
    });
  });
  await page.route('**/v1/audio/speech', async (route) => {
    const body = route.request().postDataJSON();
    expect(body.cast).toEqual(['Mia', 'Ben']);
    expect(body.input).toBe(material);
    audioCalls++;
    if (audioCalls === 1) {
      await waiting;
      return route.fulfill({ contentType: 'application/octet-stream', body: Buffer.alloc(48000) });
    }
    return route.fulfill({ contentType: 'application/octet-stream', body: recording(material) });
  });
  await page.goto('/');
  await page.getByRole('tab', { name: 'TOEIC', exact: true }).click();
  await page.getByRole('tab', { name: 'Part 2', exact: true }).click();
  await expect(page.getByText(/Chưa có đề cho phần này/)).toBeVisible();
  await expect(page.getByRole('radio')).toHaveCount(0);
  await page.getByRole('button', { name: 'Tạo bài mới với AI' }).click();
  await expect(page.getByText(/Đang chuẩn bị audio/)).toBeVisible();
  await expect(page.getByText('Workplace questions', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('radio')).toHaveCount(0);
  release();
  await expect(page.getByText(/Bản đọc quá ngắn/)).toBeVisible();
  await page.getByRole('button', { name: 'Tiếp tục chuẩn bị bài' }).click();
  await expect(page.getByRole('radio')).toHaveCount(30);
  await expect(page.getByText(/Choose the best response|Where is office|On the left/)).toHaveCount(
    0,
  );
  await expect(page.getByRole('button', { name: 'Xem transcript' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Nghe bài', exact: true }).click();
  await expect.poll(() => audioCalls).toBe(2);
  const paperCode = (await page.getByText(/Mã đề TOEIC-P-/).innerText()).split('Mã đề ')[1];
  await page.getByRole('radio', { name: 'Câu 10 · A', exact: true }).click();
  await page.getByRole('button', { name: 'Kiểm tra đáp án' }).click();
  await page.getByRole('button', { name: 'Làm lại đề này' }).click();
  await expect(page.getByRole('button', { name: 'Kiểm tra đáp án' })).toBeDisabled();
  await page.reload();
  await page.getByRole('tab', { name: 'TOEIC', exact: true }).click();
  await expect(page.getByText(/Chưa có đề cho phần này/)).toBeVisible();
  await expect(page.getByRole('button', { name: new RegExp(paperCode) })).toHaveCount(0);
  await page.getByRole('tab', { name: 'Part 2', exact: true }).click();
  await page.getByRole('textbox', { name: 'Tìm mã đề hoặc tên bài' }).fill(paperCode);
  await page.getByRole('button', { name: new RegExp(paperCode) }).click();
  await expect(page.getByRole('radio')).toHaveCount(30);
  await page.getByRole('button', { name: 'Nghe bài', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Tạm dừng bài nghe', exact: true })).toBeVisible();
  expect([textCalls, audioCalls]).toEqual([2, 2]);
});
