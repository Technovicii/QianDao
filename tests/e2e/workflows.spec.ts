import { test, expect, type Page } from '@playwright/test';

async function login(page: Page, id: string) {
  await page.goto('/');
  await page.getByLabel('演示用户').selectOption(id);
  await page.getByRole('button', { name: '进入系统' }).click();
  await expect(page.getByText('当前身份：')).toBeVisible();
}
function shanghai(time: number) {
  return new Date(time + 8 * 3600000).toISOString().slice(0, 16);
}
test('independent student and admin check-in, leave review, promotion and report', async ({
  browser,
}) => {
  const adminContext = await browser.newContext(),
    studentContext = await browser.newContext(),
    otherContext = await browser.newContext();
  const admin = await adminContext.newPage(),
    student = await studentContext.newPage(),
    other = await otherContext.newPage();
  await login(admin, 'admin');
  await expect(admin.getByRole('heading', { name: '管理中心' })).toBeVisible();
  const now = Date.now();
  await admin.getByLabel('名称').fill('E2E study');
  await admin.getByLabel('开始时间（北京时间）').fill(shanghai(now - 120000));
  await admin.getByLabel('结束时间（北京时间）').fill(shanghai(now + 3600000));
  await admin.getByLabel('签到开始').fill(shanghai(now - 180000));
  await admin.getByLabel('签到截止').fill(shanghai(now + 1800000));
  await admin.getByRole('button', { name: '创建自习' }).click();
  await expect(admin.getByText('自习已创建。')).toBeVisible();
  await admin.getByRole('button', { name: '开启签到' }).click();
  await expect(admin.getByAltText('动态签到二维码')).toBeVisible();
  await login(student, 'student-1');
  await student.getByRole('link', { name: '扫码签到' }).first().click();
  const href = await admin.getByRole('link', { name: '签到链接' }).getAttribute('href');
  expect(href).toBeTruthy();
  await student.getByLabel('签到链接').fill(href!);
  await student.getByRole('button', { name: '确认签到' }).click();
  await expect(student.getByText('签到成功。')).toBeVisible();
  await expect(student.locator('.scan-stage')).toHaveAttribute('data-scan-state', 'success');
  await expect(student.locator('.scan-result')).toBeVisible();
  await expect(admin.getByText('1/5 已到')).toBeVisible();
  await login(other, 'student-2');
  await other.locator('select').first().selectOption({ label: 'E2E study' });
  await other.getByLabel('请假原因').fill('E2E leave');
  await other.getByRole('button', { name: '提交请假' }).click();
  await expect(other.getByText('请假申请已提交。')).toBeVisible();
  await admin.getByRole('button', { name: '请假审批' }).click();
  await expect(admin.getByText('E2E leave')).toBeVisible();
  admin.once('dialog', (dialog) => dialog.accept());
  await admin.getByRole('button', { name: '批准', exact: true }).click();
  await expect(admin.getByText('审批已完成。')).toBeVisible();
  await other.getByRole('button', { name: '刷新' }).click();
  await expect(other.getByText('E2E study · 已批准')).toBeVisible();
  await admin.getByRole('button', { name: '用户管理' }).click();
  admin.once('dialog', (dialog) => dialog.accept());
  await admin.getByRole('button', { name: '授予管理员' }).first().click();
  await expect(admin.getByText('已授予管理员权限。')).toBeVisible();
  await admin.getByRole('button', { name: '历史与导出' }).click();
  await admin.getByRole('checkbox').first().check();
  const download = admin.waitForEvent('download');
  await admin.getByRole('button', { name: '下载 XLSX' }).click();
  expect((await download).suggestedFilename()).toBe('attendance.xlsx');
  await Promise.all([adminContext.close(), studentContext.close(), otherContext.close()]);
});
test('T39: camera failure is visible and navigation is possible', async ({ page }) => {
  await login(page, 'student-3');
  await page.getByRole('link', { name: '扫码签到' }).first().click();
  await page.evaluate(() => {
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      value: async () => {
        throw new DOMException('Denied', 'NotAllowedError');
      },
    });
  });
  await page.getByRole('button', { name: '开启摄像头' }).click();
  await expect(page.getByRole('alert')).toContainText('无法开启摄像头');
  await expect(page.locator('.scan-stage')).toHaveAttribute('data-scan-state', 'error');
  await expect(page.locator('.scan-result')).toHaveCount(0);
  await page.getByRole('link', { name: '我的自习' }).click();
  await expect(page.getByRole('heading', { name: '我的自习' })).toBeVisible();
});
