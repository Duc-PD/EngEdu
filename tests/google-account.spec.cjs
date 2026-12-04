const { test, expect } = require('@playwright/test');

test('requires login before study, provisions the selected project and logs out', async ({
  page,
}) => {
  let logged = false,
    ready = false,
    project;
  await page.route('**/v1/auth/session', (r) =>
    r.fulfill({
      json: logged
        ? { user: { id: 'learner', email: 'hoc@example.test' }, ready, canProvision: true }
        : { user: null, callback: 'http://127.0.0.1:8098/engedu-api/v1/auth/callback' },
    }),
  );
  await page.route('**/v1/auth/login', (r) => {
    logged = true;
    return r.fulfill({ status: 303, headers: { location: '/' } });
  });
  await page.route('**/v1/auth/projects', (r) =>
    r.fulfill({
      json: { projects: [{ number: '1234', label: 'Dự án học', id: 'study-project' }] },
    }),
  );
  await page.route('**/v1/auth/provision', (r) => {
    project = r.request().postDataJSON().project;
    ready = true;
    return r.fulfill({
      json: { user: { id: 'learner', email: 'hoc@example.test' }, ready, project },
    });
  });
  await page.route('**/v1/auth/logout', (r) => {
    logged = false;
    return r.fulfill({ json: { user: null } });
  });
  await page.goto('/');
  await expect(page.getByRole('tab', { name: 'IELTS', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Đăng nhập với Google' }).click();
  await page.getByRole('button', { name: 'Vào học trước' }).click();
  await expect(page.getByRole('tab', { name: 'Grammar', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Cài đặt âm thanh' }).click();
  await page.getByRole('button', { name: 'Kết nối Gemini', exact: true }).click();
  const field = page.getByRole('textbox', { name: 'Project ID hoặc Project number' });
  await expect(field).toHaveValue('1234');
  await field.fill(' study-project ');
  await page.getByRole('button', { name: 'Kết nối dự án và tạo khóa' }).click();
  await expect(page.getByRole('tab', { name: 'IELTS', exact: true })).toBeVisible();
  expect(project).toBe('1234');
  await page.getByRole('button', { name: 'Cài đặt âm thanh' }).click();
  await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Đăng nhập với Google' })).toBeVisible();
});

test('connects with a pasted project ID when the project list is unavailable', async ({ page }) => {
  const user = { id: 'learner', email: 'hoc@example.test' };
  let submitted;
  await page.route('**/v1/auth/session', (r) => r.fulfill({ json: { user, canProvision: true } }));
  await page.route('**/v1/auth/projects', (r) => r.fulfill({ status: 403, json: {} }));
  await page.route('**/v1/auth/provision', (r) => {
    submitted = r.request().postDataJSON().project;
    return r.fulfill({ json: { user, ready: true, project: '1234' } });
  });
  await page.goto('/');
  const connect = page.getByRole('button', { name: 'Kết nối dự án và tạo khóa' });
  await expect(connect).toBeDisabled();
  await page
    .getByRole('textbox', { name: 'Project ID hoặc Project number' })
    .fill('  study-project  ');
  await expect(connect).toBeEnabled();
  await connect.click();
  await expect(page.getByRole('tab', { name: 'Chat', exact: true })).toBeVisible();
  expect(submitted).toBe('study-project');
});
