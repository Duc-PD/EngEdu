const { test, expect } = require('@playwright/test');

test('shared archive opens live-source materials without Gemini and keeps each learner’s answers private', async ({
  page,
}) => {
  let learner = 'first';
  const aiCalls = [],
    audio = [];
  await page.route('**/v1/auth/session', (r) =>
    r.fulfill({ json: { user: { id: learner, email: learner + '@example.test' }, ready: false } }),
  );
  page.on('request', (r) => {
    if (/\/v1\/(chat|audio|responses)\//.test(r.url())) aiCalls.push(r.url());
  });
  await page.route('https://cdn.ielts.org/**', (r) => {
    if (r.request().url().endsWith('.mp3')) audio.push(r.request().url());
    return r.fulfill({ status: 204 });
  });
  await page.route('https://assets.cambridge.org/**', (r) => r.fulfill({ status: 204 }));
  await page.route('https://www.youtube-nocookie.com/**', (r) => r.fulfill({ status: 204 }));
  const tab = (name) => page.getByRole('tab', { name, exact: true }).click();
  const button = (name) => page.getByRole('button', { name });
  const sheet = page.getByRole('textbox', { name: 'Đáp án đề đã công bố' });
  const enter = async () => {
    await page.goto('/');
    await button('Vào học trước').click();
    await tab('IELTS');
    await tab('Kho đề các năm');
    await tab('2023');
  };
  await enter();
  await expect(page.locator('iframe')).toHaveCount(0);
  await expect(page.getByText('8 bài', { exact: true })).toBeVisible();
  await button(/Part 2 · Map labelling/).click();
  await expect(page.locator('iframe')).toHaveAttribute(
    'src',
    /ielts-listening-sample-tasks-2023\.pdf#page=26$/,
  );
  await button('Nghe bài').click();
  await expect
    .poll(() => audio.some((url) => url.endsWith('7-plan-map-diagram-labelling.mp3')))
    .toBe(true);
  await expect(button('Xem đáp án từ nguồn')).toBeVisible();
  await sheet.fill('1. museum');
  await button('Về kho đề').click();
  await expect(page.getByRole('tab', { name: '2023' })).toHaveAttribute('aria-selected', 'true');
  await tab('Reading');
  await tab('2006');
  await button(/Johnson’s Dictionary/).click();
  await expect(page.locator('iframe')).toHaveAttribute('src', /9780521677011_excerpt\.pdf#page=7$/);
  await expect(sheet).toHaveValue('');
  await tab('TOEIC');
  await tab('Part 2');
  await tab('2024');
  await expect(page.getByText('2 bài', { exact: true })).toBeVisible();
  await button(/Nửa đầu · Part 2/).click();
  await expect(page.locator('iframe')).toHaveAttribute('src', /embed\/KYTKvJWmUXw$/);
  await tab('Part 3');
  await expect(page.locator('iframe')).toHaveCount(0);
  await expect(button(/Part 2 ·/)).toHaveCount(0);
  await tab('Reading');
  await tab('Part 7');
  await tab('2025');
  await expect(page.getByText('4 bài', { exact: true })).toBeVisible();
  await button(/Nửa cuối · Part 7 .*Video 2/).click();
  await expect(page.locator('iframe')).toHaveAttribute('src', /embed\/lBaULR-Tfj4$/);
  await enter();
  await button(/Part 2 · Map labelling/).click();
  await expect(sheet).toHaveValue('1. museum');
  learner = 'second';
  await enter();
  await button(/Part 2 · Map labelling/).click();
  await expect(sheet).toBeEditable();
  await expect(sheet).toHaveValue('');
  expect(aiCalls).toEqual([]);
});

test('dated speaking and writing entries open their own tasks and share matching drafts with the existing catalogue', async ({
  page,
}) => {
  await page.route('https://www.youtube-nocookie.com/**', (r) => r.fulfill({ status: 204 }));
  await page.route('https://cdn.ielts.org/**', (r) => r.fulfill({ status: 204 }));
  await page.route('https://takeielts.britishcouncil.org/**', (r) => r.fulfill({ status: 204 }));
  await page.goto('/');
  const tab = (name) => page.getByRole('tab', { name, exact: true }).click();
  const button = (name) => page.getByRole('button', { name });
  await tab('TOEIC');
  await tab('Writing');
  await tab('Kho đề các năm');
  await tab('2025');
  await button(/Câu 8 · Write an opinion essay/).click();
  const work = page.getByPlaceholder('Viết câu trả lời bằng tiếng Anh…');
  await work.fill('My response to the 2025 paper.');
  await tab('Đề đã công bố');
  await tab('YBM · Câu 8');
  await expect(work).toHaveValue('My response to the 2025 paper.');
  await tab('Kho đề các năm');
  await tab('2021');
  await button(/Câu 8 · Write an opinion essay/).click();
  await expect(work).toBeEditable();
  await expect(work).toHaveValue('');
  await expect(page.locator('iframe')).toHaveAttribute('src', /embed\/x2NJi7SbB4s$/);
  await tab('IELTS');
  await tab('Speaking');
  await button(/Part 2 · A possession you value/).click();
  await expect(button('Ghi câu trả lời')).toBeVisible();
  await expect(page.locator('iframe')).toHaveAttribute(
    'src',
    /ielts-speaking-sample-tasks-2023\.pdf#page=5$/,
  );
  await tab('Writing');
  await button(/International tourism/).click();
  await expect(page.locator('iframe')).toHaveAttribute(
    'src',
    /ielts-academic-writing-sample-tasks-2023\.pdf#page=7$/,
  );
  await expect(work).toBeEditable();
});
