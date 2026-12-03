const { test, expect } = require('@playwright/test');
const { recording } = require('./listening-fixture.cjs');

const tab = (page, name) => page.getByRole('tab', { name, exact: true });
const button = (page, name) => page.getByRole('button', { name, exact: true });

test('Grammar reads the selected word sense, phrase and question in the chosen accent', async ({
  page,
}) => {
  const requests = [];
  await page.route('**/v1/audio/speech', (route) => {
    const body = route.request().postDataJSON();
    requests.push(body);
    return route.fulfill({ contentType: 'application/octet-stream', body: recording(body.input) });
  });
  await page.goto('/');
  await tab(page, 'Grammar').click();
  await tab(page, 'A2').click();
  await page.getByRole('textbox', { name: 'Tìm từ', exact: true }).fill('record');
  for (const pos of ['noun', 'verb']) {
    await page.getByRole('button', { name: new RegExp('^record ' + pos + ' ') }).click();
    await button(page, 'Nghe phát âm').click();
    await expect(button(page, 'Dừng đọc')).toBeVisible();
    expect(requests.at(-1)).toMatchObject({ input: 'record', voiceProfile: 'grammar-en-US' });
    expect(requests.at(-1).instructions).toContain('as a ' + pos);
    await button(page, 'Danh sách từ').click();
  }
  await tab(page, 'Ngữ pháp').click();
  await button(page, 'Hiện tại đơn').click();
  await button(page, 'Nghe câu khẳng định').click();
  await expect(button(page, 'Dừng đọc')).toBeVisible();
  expect(requests).toHaveLength(2);
  await button(page, 'Nghe câu nghi vấn').click();
  await expect(button(page, 'Dừng đọc')).toBeVisible();
  expect(requests.at(-1).input).toBe('Does your train leave at eight?');
  await button(page, 'Dừng đọc').click();
  await button(page, 'Nghe câu nghi vấn').click();
  await expect(button(page, 'Dừng đọc')).toBeVisible();
  expect(requests).toHaveLength(3);
  await button(page, 'Cài đặt âm thanh').click();
  await tab(page, 'Anh–Anh').click();
  await button(page, 'Xong').click();
  await button(page, 'Nghe câu nghi vấn').click();
  await expect(button(page, 'Dừng đọc')).toBeVisible();
  expect(requests).toHaveLength(3);
  await button(page, 'Nghe câu khẳng định').click();
  await expect(button(page, 'Dừng đọc')).toBeVisible();
  expect(requests.at(-1).voiceProfile).toBe('grammar-en-GB');
  await tab(page, 'Cụm từ').click();
  await page.getByRole('textbox', { name: 'Tìm cụm từ' }).fill('khoi sac');
  const item = page.getByText('look up', { exact: true }).locator('..');
  const example = await item.getByText(/The economy is looking up/).textContent();
  await item.getByRole('button', { name: 'Nghe cụm từ' }).click();
  await expect(button(page, 'Dừng đọc')).toBeVisible();
  expect(requests.at(-1).input).toBe('look up. ' + example.slice(1, -1));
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
