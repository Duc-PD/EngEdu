const { test, expect } = require('@playwright/test');
test('Echo asks again, keeps confirmed fragments and continues from a spoken or typed correction', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'user:test-student:engedu:voice',
      JSON.stringify({ autoSpeak: false, rate: 1, language: 'en-US' }),
    ),
  );
  const turns = [];
  await page.route('**/v1/chat/turn', async (route) => {
    const req = route.request(),
      type = req.headers()['content-type'];
    let context;
    if (type.startsWith('multipart/')) {
      const form = await new Response(req.postDataBuffer(), {
        headers: { 'content-type': type },
      }).formData();
      context = JSON.parse(form.get('context'));
    } else context = req.postDataJSON();
    turns.push(context);
    const response = [
      {
        hearing: 'unclear',
        transcript: '',
        reply_en: 'Could you say that again?',
        translation_vi: 'Bạn nói lại nhé?',
      },
      {
        hearing: 'partial',
        transcript: 'I booked the train for',
        reply_en: 'Which day did you book it for?',
        translation_vi: 'Bạn đặt tàu cho ngày nào?',
      },
      {
        hearing: 'clear',
        transcript: 'Friday, not Monday.',
        reply_en: 'Got it, Friday. That gives you the weekend there.',
        translation_vi: 'À, thứ Sáu. Bạn có cả cuối tuần ở đó.',
      },
    ][turns.length - 1];
    await route.fulfill({ json: { ...response, grammar_tip: null } });
  });
  await page.goto('/');
  async function record() {
    await page.getByRole('button', { name: 'Bắt đầu ghi âm' }).click();
    await page.waitForTimeout(650);
    await page.getByRole('button', { name: 'Gửi bản ghi' }).click();
  }
  await record();
  await expect(page.getByText('Could you say that again?', { exact: true })).toBeVisible();
  await expect(page.getByText('Chạm micro để nói lại')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Gửi lại bản ghi' })).toHaveCount(0);
  await expect(page.getByText('Bạn', { exact: true })).toHaveCount(0);
  await record();
  await expect(page.getByText('Which day did you book it for?', { exact: true })).toBeVisible();
  await expect(page.getByText(/Phần Echo nghe rõ: I booked the train for/)).toBeVisible();
  await expect(page.getByText('Bạn', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Nhập bằng bàn phím' }).click();
  await page.getByPlaceholder('Viết bằng tiếng Anh…').fill('Friday, not Monday.');
  await page.getByRole('button', { name: 'Gửi tin nhắn' }).click();
  await expect(page.getByText('Got it, Friday. That gives you the weekend there.')).toBeVisible();
  expect(turns[2].history.at(-1)).toMatchObject({
    role: 'assistant',
    hearing: 'partial',
    fragment: 'I booked the train for',
  });
  expect(turns[2].history.filter((x) => x.role === 'user')).toHaveLength(0);
  await expect(page.getByText('Friday, not Monday.', { exact: true })).toHaveCount(1);
});
