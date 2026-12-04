const { test, expect } = require('@playwright/test');

const tab = (page, name) => page.getByRole('tab', { name, exact: true });
const button = (page, name) => page.getByRole('button', { name, exact: true });

test('Grammar prefers a female device voice for words, examples and phrases in each accent', async ({
  page,
}) => {
  const requests = [];
  await page.route('**/v1/audio/speech', (route) => {
    requests.push(route.request().url());
    return route.abort();
  });
  await page.addInitScript(() => {
    window.deviceVoices = [
      { lang: 'en-US', voiceURI: 'Microsoft David Natural', localService: true },
      { lang: 'en-US', voiceURI: 'Microsoft Jenny Natural', localService: false },
      { lang: 'en-US', voiceURI: 'Microsoft Zira Desktop', localService: true },
      { lang: 'en-GB', voiceURI: 'UK English Male', localService: true },
      { lang: 'en-GB', voiceURI: 'UK English Female', localService: true },
    ].map((voice) => ({ ...voice, name: voice.voiceURI }));
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      value: class {},
    });
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        cancel() {},
        getVoices: () => window.deviceVoices,
        speak(utterance) {
          const { text, pitch, rate, lang, voice } = utterance;
          window.lastSpeech = { text, pitch, rate, lang, voice: voice?.name };
          utterance.onstart({});
        },
      },
    });
  });
  async function expectSpeech(text, lang = 'en-US', rate = 1, voice = 'Microsoft Zira Desktop') {
    await expect(button(page, 'Dừng đọc')).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => window.lastSpeech))
      .toEqual({
        text,
        lang,
        rate,
        pitch: 1.08,
        voice,
      });
  }
  await page.goto('/');
  await tab(page, 'Grammar').click();
  await tab(page, 'A2').click();
  await page.getByRole('textbox', { name: 'Tìm từ', exact: true }).fill('record');
  for (const pos of ['noun', 'verb']) {
    await page.getByRole('button', { name: new RegExp('^record ' + pos + ' ') }).click();
    await button(page, 'Nghe phát âm').click();
    await expectSpeech('record');
    await button(page, 'Danh sách từ').click();
  }
  await tab(page, 'Ngữ pháp').click();
  await button(page, 'Hiện tại đơn').click();
  await button(page, 'Nghe câu khẳng định').click();
  await expectSpeech('My train leaves at eight every morning.');
  await button(page, 'Nghe câu nghi vấn').click();
  await expectSpeech('Does your train leave at eight?');
  await button(page, 'Dừng đọc').click();
  await expect(button(page, 'Nghe câu nghi vấn')).toBeVisible();
  await button(page, 'Cài đặt âm thanh').click();
  await tab(page, 'Anh–Anh').click();
  await tab(page, '0.8x').click();
  await button(page, 'Xong').click();
  await button(page, 'Nghe câu nghi vấn').click();
  await expectSpeech('Does your train leave at eight?', 'en-GB', 0.8, 'UK English Female');
  await tab(page, 'Cụm từ').click();
  await page.getByRole('textbox', { name: 'Tìm cụm từ' }).fill('khoi sac');
  const item = page.getByText('look up', { exact: true }).locator('..');
  const example = await item.getByText(/The economy is looking up/).textContent();
  await item.getByRole('button', { name: 'Nghe cụm từ' }).click();
  const phrase = 'look up. ' + example.slice(1, -1);
  await expectSpeech(phrase, 'en-GB', 0.8, 'UK English Female');
  // Some devices only have American English installed.
  await button(page, 'Dừng đọc').click();
  await page.evaluate(() => {
    window.deviceVoices = window.deviceVoices.filter((v) => v.lang === 'en-US');
  });
  await item.getByRole('button', { name: 'Nghe cụm từ' }).click();
  await expectSpeech(phrase, 'en-GB', 0.8, 'Microsoft Zira Desktop');
  expect(requests).toEqual([]);
});

test('All twelve tenses explain questions, negatives, time clues and verb forms', async ({
  page,
}) => {
  await page.goto('/');
  await tab(page, 'Grammar').click();
  await tab(page, 'Ngữ pháp').click();
  for (const time of ['Hiện tại', 'Quá khứ', 'Tương lai']) {
    for (const aspect of ['đơn', 'tiếp diễn', 'hoàn thành', 'hoàn thành tiếp diễn']) {
      const title = time + ' ' + aspect;
      await button(page, title).click();
      for (const section of [
        'Khẳng định',
        'Phủ định',
        'Nghi vấn',
        'Câu hỏi có từ để hỏi',
        'Dấu hiệu nhận biết',
        'Quy tắc chia động từ',
      ]) {
        await expect(page.getByText(section, { exact: true })).toBeVisible();
      }
      if (title === 'Hiện tại đơn') {
        await expect(page.getByText(/study → studies/)).toBeVisible();
        await expect(page.getByText(/pass → passes/)).toBeVisible();
        await expect(
          page.getByText('What time does your train leave?', { exact: true }),
        ).toBeVisible();
        await expect(page.getByText(/Is she ready\?/)).toBeVisible();
      }
      if (title === 'Quá khứ đơn') await expect(page.getByText(/Đuôi -ed đọc/)).toBeVisible();
      if (title === 'Tương lai hoàn thành tiếp diễn')
        await expect(
          page.getByText('Will + S + have been + V-ing?', { exact: true }),
        ).toBeVisible();
      await button(page, 'Các chủ điểm').click();
    }
  }
  await button(page, 'Câu bị động').click();
  await expect(page.getByText(/The museum was designed/)).toBeVisible();
});

test('Phrase lookup on a phone supports Vietnamese, multiple senses, topics and paging', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await tab(page, 'Grammar').click();
  await tab(page, 'Cụm từ').click();
  const search = page.getByRole('textbox', { name: 'Tìm cụm từ' });
  await expect(tab(page, 'Mọi loại')).toHaveAttribute('aria-selected', 'true');
  await search.fill('heavy rain');
  await expect(page.getByText('heavy rain', { exact: true })).toBeVisible();
  await search.fill('');
  await tab(page, 'Phrasal Verbs').click();
  await expect(button(page, 'Trang trước')).toBeDisabled();
  await button(page, 'Trang sau').click();
  await expect(button(page, 'Trang trước')).toBeEnabled();
  await search.fill('look up');
  await expect(page.getByText('tra cứu', { exact: true })).toBeVisible();
  const lookUp = page.getByText('look up', { exact: true }).locator('..');
  await lookUp.getByRole('button', { name: /Xem thêm/ }).click();
  await expect(lookUp.getByText('Khởi sắc.', { exact: true })).toBeVisible();
  await lookUp.getByRole('button', { name: 'Thu gọn' }).click();
  await search.fill('khoi sac');
  await expect(lookUp.getByText(/The economy is looking up/)).toBeVisible();
  await expect(lookUp.getByRole('button', { name: 'Nghe cụm từ' })).toBeVisible();
  await search.fill('');
  await tab(page, 'Từ điển mở rộng').click();
  await expect(button(page, 'Trang trước')).toBeDisabled();
  await tab(page, 'Collocations').click();
  await tab(page, 'Học thuật').click();
  await search.fill('ket luan');
  await expect(page.getByText('draw a conclusion', { exact: true })).toBeVisible();
  await tab(page, 'Công việc').click();
  await expect(page.getByText('Không tìm thấy cụm từ trong bộ lọc này.')).toBeVisible();
  await tab(page, 'Idioms').click();
  await tab(page, 'Đời sống').click();
  await search.fill('under the weather');
  await expect(page.getByText('thấy trong người không khỏe', { exact: true })).toBeVisible();
  await tab(page, 'Ngữ pháp').click();
  await tab(page, 'Cụm từ').click();
  await expect(search).toHaveValue('under the weather');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
