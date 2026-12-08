import { expect, test, type Page } from '@playwright/test';

async function login(page: Page, id: string) {
  await page.goto('/');
  await page.getByLabel('演示用户').selectOption(id);
  await page.getByRole('button', { name: '进入系统' }).click();
  await expect(page.getByText('当前身份：')).toBeVisible();
}

test('T40: leaving the scanner stops every camera track', async ({ page }) => {
  await login(page, 'student-3');
  await page
    .getByRole('navigation', { name: '主要导航' })
    .getByRole('link', { name: '扫码签到' })
    .click();
  await expect(page.getByRole('heading', { name: '扫码签到' })).toBeVisible();

  // A canvas capture stream is a real MediaStream with a real video track, but it
  // needs no camera hardware. Wrapping stop() records every release attempt.
  await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D context unavailable');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, 64, 64);
    const stream = canvas.captureStream(5);
    const state = { called: false, stops: [] as number[] };
    stream.getTracks().forEach((track) => {
      const index = state.stops.push(0) - 1;
      const stop = track.stop.bind(track);
      track.stop = () => {
        state.stops[index] += 1;
        stop();
      };
    });
    (window as unknown as { __camera: typeof state }).__camera = state;
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      configurable: true,
      value: async () => {
        state.called = true;
        return stream;
      },
    });
  });

  await page.getByRole('button', { name: '开启摄像头' }).click();
  await expect(page.getByRole('button', { name: '关闭摄像头' })).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as { __camera?: { called: boolean } }).__camera?.called ?? false,
      ),
    )
    .toBe(true);

  await page
    .getByRole('navigation', { name: '主要导航' })
    .getByRole('link', { name: '我的自习' })
    .click();
  await expect(page.getByRole('heading', { name: '我的自习' })).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const state = (window as unknown as { __camera?: { stops: number[] } }).__camera;
        return !!state && state.stops.length > 0 && state.stops.every((count) => count > 0);
      }),
    )
    .toBe(true);
});

test('leaving the administrator workspace stops polling', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/api/v1/')) requests.push(request.url());
  });
  await login(page, 'admin');
  await expect(page.getByRole('heading', { name: '管理中心' })).toBeVisible();
  await expect
    .poll(() => requests.filter((url) => url.endsWith('/api/v1/sessions')).length, {
      timeout: 10_000,
    })
    .toBeGreaterThan(1);

  await page
    .getByRole('navigation', { name: '主要导航' })
    .getByRole('link', { name: '我的自习' })
    .click();
  await expect(page.getByRole('heading', { name: '我的自习' })).toBeVisible();
  // Let the student workspace finish its one initial load, then confirm that no
  // further request arrives over more than two administrator poll intervals.
  await page.waitForTimeout(1500);
  requests.length = 0;
  await page.waitForTimeout(6500);
  expect(requests).toEqual([]);
});
