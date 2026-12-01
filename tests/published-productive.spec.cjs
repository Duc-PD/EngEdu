const { test, expect } = require('@playwright/test');
const answer = 'The committee help me.';
const feedback = {
  summary: 'Có ý chính rõ ràng.',
  criteria: [],
  errors: [],
  plan: [],
  model: '',
  corrections: [
    { original: 'committee help', revised: 'committee helps', reason: 'Chủ ngữ số ít.' },
  ],
};

test.beforeEach(async ({ page }) => {
  await page.route('**/engedu-material/**', (r) => r.fulfill({ status: 204 }));
  await page.route('https://www.ets.org/**', (r) => r.fulfill({ status: 204 }));
  await page.route('https://www.youtube-nocookie.com/**', (r) => r.fulfill({ status: 204 }));
});
const cases = [
  ['IELTS', 'Speaking', 'Part 2', '/engedu-material/speaking-cue-card', 'Part 2', 'origin'],
  [
    'IELTS',
    'Writing',
    'Task 1 · Biểu đồ',
    '/engedu-material/writing-education',
    'Task 1',
    '1970/71',
  ],
  [
    'TOEIC',
    'Speaking',
    'ETS · Nêu ý kiến',
    'https://www.ets.org/pdfs/toeic/toeic-speaking-writing-sample-tests.pdf#page=7',
    'Express an opinion',
    'vacation',
  ],
  [
    'TOEIC',
    'Writing',
    'ETS · Email',
    'https://www.ets.org/pdfs/toeic/toeic-speaking-writing-sample-tests.pdf#page=10',
    'Email phản hồi',
    'welcome committee',
  ],
];
for (const [exam, skill, label, link, part, source] of cases) {
  test(
    exam + ' published ' + skill + ' uses the selected official question and shows corrections',
    async ({ page }) => {
      const score = exam === 'IELTS' ? 6.5 : 140;
      let submitted;
      await page.route('**/v1/audio/transcriptions', (r) => r.fulfill({ json: { text: answer } }));
      await page.route('**/v1/chat/completions', (r) => {
        submitted = JSON.parse(r.request().postDataJSON().messages[1].content);
        return r.fulfill({
          json: { choices: [{ message: { content: JSON.stringify({ ...feedback, score }) } }] },
        });
      });
      const tab = (name) => page.getByRole('tab', { name, exact: true }).click();
      await page.goto('/');
      await tab(exam);
      await tab(skill);
      await tab('Đề đã công bố');
      await tab(label);
      await expect(page.locator('iframe')).toHaveAttribute('src', link);
      await expect(page.getByRole('button', { name: 'Mở phiếu câu hỏi' })).toBeVisible();
      if (skill === 'Speaking') {
        await page.getByRole('button', { name: 'Ghi câu trả lời', exact: true }).click();
        await page.waitForTimeout(650);
        await page.getByRole('button', { name: 'Kết thúc ghi âm' }).click();
      } else {
        await page.getByRole('textbox').fill(answer);
        await page.getByRole('button', { name: 'Hoàn thành và xem điểm' }).click();
      }
      await expect(page.getByText('committee helps', { exact: true })).toBeVisible();
      await expect(
        page.getByText(exam === 'IELTS' ? /Band 6.5/ : /140 .*200 điểm TOEIC/),
      ).toBeVisible();
      expect(submitted.work[0].part).toBe(part);
      expect(submitted.work[0].source).toContain(source);
      expect(submitted.work[0].prompts[0].response).toBe(answer);
      await page.getByRole('button', { name: 'Xem lại bài làm' }).click();
      if (skill === 'Writing') await expect(page.getByRole('textbox')).toHaveValue(answer);
      else await expect(page.getByText(answer, { exact: true })).toBeVisible();
    },
  );
}
test('YBM attaches the chosen question, isolates drafts by video and restores drafts after reload', async ({
  page,
}) => {
  let submitted;
  await page.route('**/v1/chat/completions', (r) => {
    submitted = JSON.parse(r.request().postDataJSON().messages[1].content);
    return r.fulfill({
      json: { choices: [{ message: { content: JSON.stringify({ ...feedback, score: 140 }) } }] },
    });
  });
  const tab = (name) => page.getByRole('tab', { name, exact: true }).click();
  const open = async () => {
    await tab('TOEIC');
    await tab('Writing');
    await tab('Đề đã công bố');
    await tab('YBM · Câu 8');
  };
  await page.goto('/');
  await open();
  await expect(page.locator('iframe')).toHaveAttribute('src', /embed\/YuRUFwFWKWA$/);
  const context = page.getByRole('textbox', { name: 'Câu hỏi trong video' });
  const work = page.getByPlaceholder('Viết câu trả lời bằng tiếng Anh…');
  const finish = page.getByRole('button', { name: 'Hoàn thành và xem điểm' });
  await work.fill(answer);
  await expect(finish).toBeDisabled();
  await context.fill('Question from this video about work schedules.');
  await tab('YBM · Câu 6–7');
  await expect(work).toHaveValue('');
  await expect(context).toHaveValue('');
  await page.reload();
  await open();
  await expect(work).toHaveValue(answer);
  await expect(context).toHaveValue('Question from this video about work schedules.');
  await finish.click();
  await expect(page.getByText('committee helps', { exact: true })).toBeVisible();
  expect(submitted.work[0].source).toContain('Question from this video about work schedules.');
});
