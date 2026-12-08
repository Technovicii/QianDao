import { expect, test } from '@playwright/test';

for (const width of [320, 390, 768, 1440]) {
  test(`responsive student and scanner shell at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: '选择演示身份' })).toBeVisible();
    const theme = page.getByRole('button', { name: '深色模式' });
    await expect(theme).toHaveAttribute('aria-pressed', 'false');
    await theme.click();
    await expect(theme).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.app-shell')).toHaveAttribute('data-theme', 'dark');
    await page.getByLabel('演示用户').selectOption('student-1');
    await page.getByRole('button', { name: '进入系统' }).click();
    await expect(page.getByRole('heading', { name: '我的自习' })).toBeVisible();
    const fitsViewport = () =>
      page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    expect(await fitsViewport()).toBe(true);
    await page
      .getByRole('navigation', { name: '主要导航' })
      .getByRole('link', { name: '扫码签到' })
      .click();
    await expect(page.getByRole('heading', { name: '扫码签到' })).toBeVisible();
    await expect(page.getByRole('button', { name: '开启摄像头' })).toBeVisible();
    expect(await fitsViewport()).toBe(true);
    await theme.click();
    await expect(page.locator('.app-shell')).toHaveAttribute('data-theme', 'light');
  });
}

test('administrator navigation preserves all five workspaces on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByLabel('演示用户').selectOption('admin');
  await page.getByRole('button', { name: '进入系统' }).click();
  await expect(page.getByRole('heading', { name: '管理中心' })).toBeVisible();
  const navigation = page.getByRole('navigation', { name: '管理功能' });
  for (const [name, heading] of [
    ['自习与考勤', '动态二维码'],
    ['请假审批', '请假审批'],
    ['补自习记录', '补自习记录'],
    ['用户管理', '用户管理'],
    ['历史与导出', '历史与导出'],
  ]) {
    const button = navigation.getByRole('button', { name });
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);
  }
});
