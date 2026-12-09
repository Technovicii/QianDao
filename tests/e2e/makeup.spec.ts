import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';

async function login(page: Page, id: string) {
  await page.goto('/');
  await page.getByLabel('演示用户').selectOption(id);
  await page.getByRole('button', { name: '进入系统' }).click();
  await expect(page.getByText('当前身份：')).toBeVisible();
}
const iso = (ms: number) => new Date(ms).toISOString();
const fixture = (name: string) => path.resolve('tests/fixtures', name);

test('browser makeup evidence workflow', async ({ browser }) => {
  test.setTimeout(60_000);
  const baseUrl = test.info().project.use.baseURL ?? 'http://127.0.0.1:3000';
  const adminContext = await browser.newContext(),
    studentContext = await browser.newContext();
  const admin = await adminContext.newPage(),
    student = await studentContext.newPage();
  await login(admin, 'admin');
  await expect(admin.getByRole('heading', { name: '管理中心' })).toBeVisible();

  // Makeup eligibility needs a session that ends within seconds. The administrator
  // form only accepts minute-precision datetime-local values, so create the session
  // through the same authenticated admin API the form calls instead of waiting up
  // to a minute for the next boundary.
  const now = Date.now();
  const endAt = now + 10_000;
  const created = await adminContext.request.post(baseUrl + '/api/v1/sessions', {
    headers: { 'X-QianDao-Request': '1' },
    data: {
      title: 'E2E makeup',
      startAt: iso(now - 60_000),
      endAt: iso(endAt),
      checkInStartAt: iso(now - 60_000),
      checkInEndAt: iso(endAt - 1_000),
    },
  });
  expect(created.status()).toBe(201);
  const session = ((await created.json()) as { data: { id: string } }).data;

  await admin.reload();
  await expect(admin.getByRole('heading', { name: '管理中心' })).toBeVisible();
  const option = admin.getByLabel('自习').locator('option[value="' + session.id + '"]');
  await expect(option).toHaveCount(1);
  await admin.getByLabel('自习').selectOption(session.id);
  await admin.getByRole('button', { name: '开启签到' }).click();
  await expect(admin.getByText('已开启签到。')).toBeVisible();
  await expect(admin.getByAltText('动态签到二维码')).toBeVisible();

  await login(student, 'student-1');
  // The select is wrapped in its label, so the accessible name also includes the
  // option text; a prefix match keeps this unambiguous.
  const leaveSession = student.getByLabel(/^自习/);
  await expect(leaveSession.locator('option[value="' + session.id + '"]')).toHaveCount(1);
  await leaveSession.selectOption(session.id);
  await student.getByLabel('请假原因').fill('E2E makeup leave');
  await student.getByRole('button', { name: '提交请假' }).click();
  await expect(student.getByText('请假申请已提交。')).toBeVisible();

  await admin.getByRole('button', { name: '请假审批' }).click();
  const leaveArticle = admin.getByRole('article').filter({ hasText: 'E2E makeup' });
  await expect(leaveArticle).toContainText('演示学生 1');
  await expect(leaveArticle).toContainText('待审批');
  admin.once('dialog', (dialog) => dialog.accept());
  await leaveArticle.getByRole('button', { name: '批准', exact: true }).click();
  await expect(admin.getByText('审批已完成。')).toBeVisible();
  await expect(leaveArticle).toContainText('已批准');

  // Close the administrator page while waiting for the session to end. Its
  // three-second polling keeps sending requests otherwise, and this suite shares
  // one process-wide per-IP request budget. The context keeps the admin cookie.
  await admin.close();
  const remaining = endAt - Date.now() + 500;
  if (remaining > 0) await student.waitForTimeout(remaining);
  await student.getByRole('button', { name: '刷新' }).click();
  const makeupSession = student.getByLabel(/已结束且请假获批的自习/);
  await expect(makeupSession.locator('option[value="' + session.id + '"]')).toHaveCount(1);
  await makeupSession.selectOption(session.id);
  await student
    .locator('input[type="file"]')
    .setInputFiles([fixture('evidence.png'), fixture('evidence-2.png')]);
  await expect(student.getByAltText('待上传照片预览')).toHaveCount(2);
  await student.getByRole('button', { name: '提交凭证' }).click();
  await expect(student.getByText('补自习凭证已收到，尚不代表实际完成已获核验。')).toBeVisible();

  // The effective submission removes the session from the eligible list, so a
  // second submission is impossible through the interface.
  await expect(student.getByText('暂无符合条件的自习。')).toBeVisible();
  await expect(student.getByRole('button', { name: '提交凭证' })).toHaveCount(0);
  const studentRecord = student.getByRole('article').filter({ hasText: '凭证已收到' });
  await expect(studentRecord).toContainText('E2E makeup');
  await expect(studentRecord.getByAltText('补自习凭证')).toHaveCount(2);

  const inspector = await adminContext.newPage();
  await inspector.goto('/admin');
  await expect(inspector.getByRole('heading', { name: '管理中心' })).toBeVisible();
  await inspector.getByRole('button', { name: '补自习记录' }).click();
  const adminRecord = inspector.getByRole('article').filter({ hasText: 'E2E makeup' });
  await expect(adminRecord).toContainText('演示学生 1');
  await expect(adminRecord).toContainText('凭证已收到（未经核验）');
  const photos = adminRecord.getByAltText('查看补自习照片');
  await expect(photos).toHaveCount(2);
  await expect
    .poll(() => photos.first().evaluate((img) => (img as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0);
  const link = adminRecord.getByRole('link', { name: '查看补自习照片' }).first();
  const href = await link.getAttribute('href');
  expect(href).toBeTruthy();
  const image = await adminContext.request.get(new URL(href!, baseUrl).toString());
  expect(image.status()).toBe(200);
  expect(image.headers()['content-type']).toContain('image/png');
  expect((await image.body()).byteLength).toBeGreaterThan(0);

  await Promise.all([adminContext.close(), studentContext.close()]);
});
