const { test, expect } = require('@playwright/test');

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
  const material =
    'Mia: Where is the office?\nBen: A. On the left.\nBen: B. Next year.\nBen: C. It was late.';
  let audioCalls = 0;
  await page.route('**/v1/chat/completions', (route) => {
    const prompt = route.request().postDataJSON().messages[0].content;
    expect(prompt).toContain('exactly 3 alternatives');
    return route.fulfill({
      json: {
        choices: [
          {
            message: {
              content: JSON.stringify({
                title: 'Workplace questions',
                material,
                questions: Array.from({ length: 3 }, (_, i) => ({
                  kind: 'choice',
                  prompt: 'Choose the best response for item ' + (i + 1),
                  options: ['A', 'B', 'C'],
                  answer: 'A',
                  explanation: 'Đáp án nêu vị trí.',
                })),
              }),
            },
          },
        ],
      },
    });
  });
  await page.route('**/v1/audio/speech', (route) => {
    const body = route.request().postDataJSON();
    expect(body.cast).toEqual(['Mia', 'Ben']);
    expect(body.input).toBe(material);
    audioCalls++;
    return route.fulfill({ contentType: 'application/octet-stream', body: Buffer.alloc(48000) });
  });
  await page.goto('/');
  await page.getByRole('tab', { name: 'TOEIC', exact: true }).click();
  await page.getByRole('tab', { name: 'Part 2', exact: true }).click();
  await expect(page.getByRole('radio')).toHaveCount(3);
  await page.getByRole('button', { name: 'Tạo bài mới với AI' }).click();
  await expect(page.getByText('Workplace questions')).toBeVisible();
  await expect(page.getByRole('radio')).toHaveCount(9);
  await page.getByRole('button', { name: 'Nghe bài', exact: true }).click();
  await expect.poll(() => audioCalls).toBe(1);
});
