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
  await expect(page.getByRole('group', { name: '01 / 自习时间' })).toBeVisible();
  await expect(page.getByRole('group', { name: '02 / 签到窗口' })).toBeVisible();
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

for (const width of [320, 390, 768, 1440]) {
  test(`capture actual visual surfaces at ${width}px`, async ({ browser }, testInfo) => {
    for (const colorScheme of ['light', 'dark'] as const) {
      const context = await browser.newContext({
        viewport: { width, height: 900 },
        colorScheme,
        reducedMotion: 'reduce',
      });
      try {
        const page = await context.newPage();
        const capture = async (name: string) => {
          expect(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= window.innerWidth + 1,
            ),
          ).toBe(true);
          await page.screenshot({
            path: testInfo.outputPath(`${colorScheme}-${name}.png`),
            fullPage: true,
          });
        };
        await page.goto('/');
        await expect(page.getByRole('heading', { name: '选择演示身份' })).toBeVisible();
        await capture('login');
        await page.getByLabel('演示用户').selectOption('student-1');
        await page.getByRole('button', { name: '进入系统' }).click();
        await expect(page.getByRole('heading', { name: '我的自习' })).toBeVisible();
        await expect(page.getByRole('heading', { name: '自习安排' })).toBeVisible();
        await capture('student');
        await page
          .getByRole('navigation', { name: '主要导航' })
          .getByRole('link', { name: '扫码签到' })
          .click();
        await expect(page.getByRole('heading', { name: '扫码签到' })).toBeVisible();
        await capture('scanner');
        await page.getByRole('button', { name: '退出', exact: true }).click();
        await page.getByLabel('演示用户').selectOption('admin');
        await page.getByRole('button', { name: '进入系统' }).click();
        await page
          .getByRole('navigation', { name: '主要导航' })
          .getByRole('link', { name: '管理中心' })
          .click();
        const navigation = page.getByRole('navigation', { name: '管理功能' });
        for (const [name, heading, file] of [
          ['自习与考勤', '动态二维码', 'admin-sessions'],
          ['请假审批', '请假审批', 'admin-leave'],
          ['补自习记录', '补自习记录', 'admin-makeup'],
          ['用户管理', '用户管理', 'admin-users'],
          ['历史与导出', '历史与导出', 'admin-reports'],
        ]) {
          await navigation.getByRole('button', { name }).click();
          await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
          await capture(file);
        }
      } finally {
        await context.close();
      }
    }
  });
}

test('ambient animation can be paused and reduced motion is static', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const fold = page.locator('.silk-fold-front');
  const paused = page.getByRole('button', { name: '暂停背景动画' });
  await expect(fold).toHaveCSS('animation-play-state', 'running');
  await paused.click();
  await expect(paused).toHaveAttribute('aria-pressed', 'true');
  await expect(fold).toHaveCSS('animation-play-state', 'paused');
  await paused.click();
  await expect(fold).toHaveCSS('animation-play-state', 'running');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(fold).toHaveCSS('animation-name', 'none');
  await expect(paused).toBeHidden();
});

test('projection shares the live QR and exits by keyboard without losing focus', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.getByLabel('演示用户').selectOption('admin');
  await page.getByRole('button', { name: '进入系统' }).click();
  await expect(page.getByRole('heading', { name: '管理中心' })).toBeVisible();
  const now = Date.now();
  const shanghai = (time: number) => new Date(time + 8 * 3600000).toISOString().slice(0, 16);
  await page.getByLabel('名称').fill('Projection demonstration');
  await page.getByLabel('开始时间（北京时间）').fill(shanghai(now - 120000));
  await page.getByLabel('结束时间（北京时间）').fill(shanghai(now + 3600000));
  await page.getByLabel('签到开始').fill(shanghai(now - 180000));
  await page.getByLabel('签到截止').fill(shanghai(now + 1800000));
  await page.getByRole('button', { name: '创建自习' }).click();
  await page.getByRole('button', { name: '开启签到' }).click();
  const inlineCode = page.getByAltText('动态签到二维码');
  await expect(inlineCode).toBeVisible();
  await expect(page.locator('.qr-panel .session-switch')).toHaveText('签到开关已开启');
  await expect(page.locator('.qr-metrics')).toContainText('已到 / 应到');
  await expect(page.locator('.qr-attendance-track')).toBeVisible();
  const open = page.getByRole('button', { name: '投影模式' });
  await open.click();
  const projection = page.getByRole('dialog', { name: 'Projection demonstration' });
  await expect(projection).toBeVisible();
  await expect(projection.getByRole('button', { name: '退出投影' })).toBeFocused();
  expect(await projection.getByAltText('投影签到二维码').getAttribute('src')).toBe(
    await inlineCode.getAttribute('src'),
  );
  await page.screenshot({ path: testInfo.outputPath('projection-desktop.png') });
  await page.keyboard.press('Escape');
  await expect(projection).toBeHidden();
  await expect(open).toBeFocused();
  await page.setViewportSize({ width: 390, height: 844 });
  await open.click();
  await expect(projection).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('projection-mobile.png') });
  page.once('dialog', (dialog) => dialog.accept());
  await projection.getByRole('button', { name: '关闭签到' }).click();
  await expect(projection.getByText('签到已关闭')).toBeVisible();
  await expect(projection.getByAltText('投影签到二维码')).toHaveCount(0);
  await projection.getByRole('button', { name: '退出投影' }).click();
  await expect(projection).toBeHidden();
  await expect(page.locator('.qr-panel .session-switch')).toHaveText('签到开关未开启');
});

test('motion indicator aligns after rapid selection, resize and reduced motion', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByLabel('演示用户').selectOption('admin');
  await page.getByRole('button', { name: '进入系统' }).click();
  const nav = page.getByRole('navigation', { name: '管理功能' });
  await expect(nav).toHaveAttribute('data-track-ready', 'true');
  const indicator = nav.locator('.motion-indicator');
  await nav.getByRole('button', { name: '请假审批' }).click();
  await nav.getByRole('button', { name: '用户管理' }).click();
  await nav.getByRole('button', { name: '历史与导出' }).click();
  await expect(nav.getByRole('button', { name: '历史与导出' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('heading', { name: '历史与导出', exact: true })).toBeVisible();
  const aligned = () =>
    nav.evaluate((element) => {
      const active = element.querySelector('button.active')?.getBoundingClientRect();
      const surface = element.querySelector('.motion-indicator')?.getBoundingClientRect();
      return (
        !!active &&
        !!surface &&
        Math.abs(active.x - surface.x) < 2 &&
        Math.abs(active.y - surface.y) < 2 &&
        Math.abs(active.width - surface.width) < 2 &&
        Math.abs(active.height - surface.height) < 2
      );
    });
  await expect.poll(aligned).toBe(true);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect.poll(aligned).toBe(true);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await nav.getByRole('button', { name: '补自习记录' }).click();
  await expect.poll(aligned).toBe(true);
  expect(await indicator.evaluate((element) => element.getAnimations().length)).toBe(0);
  await expect(page.locator('.motion-tab')).toHaveCSS('animation-name', 'none');
});
