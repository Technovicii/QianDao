import { expect, test, type Page } from '@playwright/test';

async function login(page: Page, id: string) {
  await page.goto('/');
  await page.getByLabel('演示用户').selectOption(id);
  await page.getByRole('button', { name: '进入系统' }).click();
  await expect(page.getByText('当前身份：')).toBeVisible();
}
function shanghai(time: number) {
  return new Date(time + 8 * 3600000).toISOString().slice(0, 16);
}
type Correction = {
  sessionId: string;
  userId: string;
  operatorId: string;
  previousStatus: string;
  newStatus: string;
  reason: string;
};

test('T32: administrator correction updates the participant row and audit trail', async ({
  page,
}) => {
  const baseUrl = test.info().project.use.baseURL ?? 'http://127.0.0.1:3000';
  await login(page, 'admin');
  await expect(page.getByRole('heading', { name: '管理中心' })).toBeVisible();

  const now = Date.now();
  await page.getByLabel('名称').fill('T32 correction');
  await page.getByLabel('开始时间（北京时间）').fill(shanghai(now - 120000));
  await page.getByLabel('结束时间（北京时间）').fill(shanghai(now + 3600000));
  await page.getByLabel('签到开始').fill(shanghai(now - 180000));
  await page.getByLabel('签到截止').fill(shanghai(now + 1800000));
  await page.getByRole('button', { name: '创建自习' }).click();
  await expect(page.getByText('自习已创建。')).toBeVisible();

  const sessions = await page.request.get(baseUrl + '/api/v1/sessions');
  expect(sessions.status()).toBe(200);
  const list = (await sessions.json()) as { data: { id: string; title: string }[] };
  const session = list.data.find((value) => value.title === 'T32 correction');
  expect(session).toBeTruthy();

  const participant = page.getByLabel('参与者');
  await expect(participant.locator('option[value="student-1"]')).toHaveCount(1);
  await participant.selectOption('student-1');
  await page.getByLabel('状态').selectOption('present');
  await page.getByLabel('原因').fill('T32 UI correction');
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: '更正' }).click();
  await expect(page.getByText('考勤已更正。')).toBeVisible();

  const row = page.getByRole('row').filter({ hasText: '演示学生 1' });
  await expect(row).toContainText('已到');

  const trail = page.getByRole('list', { name: '更正审计记录' });
  await expect(trail).toContainText('演示学生 1');
  await expect(trail).toContainText('操作人：演示管理员');
  await expect(trail).toContainText('待定');
  await expect(trail).toContainText('已到');
  await expect(trail).toContainText('原因：T32 UI correction');

  const auditResponse = await page.request.get(
    baseUrl + '/api/v1/sessions/' + session!.id + '/corrections',
  );
  expect(auditResponse.status()).toBe(200);
  const audit = (await auditResponse.json()) as { data: Correction[] };
  expect(audit.data).toHaveLength(1);
  expect(audit.data[0]).toMatchObject({
    sessionId: session!.id,
    userId: 'student-1',
    operatorId: 'admin',
    previousStatus: 'pending',
    newStatus: 'present',
    reason: 'T32 UI correction',
  });
});
