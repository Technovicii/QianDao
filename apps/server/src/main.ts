import express from 'express';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { createApp } from './app.ts';
import { StudyService } from './domain/study-service.ts';

const origin = process.env.QIANDAO_PUBLIC_ORIGIN;
const demoEnabled = process.env.QIANDAO_DEMO === '1';
const host = process.env.QIANDAO_HOST ?? '127.0.0.1';
const port = Number(process.env.QIANDAO_PORT ?? 3000);
const app = createApp({
  demoEnabled,
  secureCookies: origin?.startsWith('https://'),
  publicOrigin: origin,
  rateLimitPerMinute: Number(process.env.QIANDAO_RATE_LIMIT ?? 300),
  study: new StudyService({
    rotationMs: Number(process.env.QIANDAO_QR_ROTATION_MS ?? 15000),
    tokenLifetimeMs: Number(process.env.QIANDAO_QR_LIFETIME_MS ?? 20000),
    imageBudget: Number(process.env.QIANDAO_IMAGE_BUDGET ?? 128 * 1024 * 1024),
  }),
});
const web = fileURLToPath(new URL('../../web/dist', import.meta.url));
app.use(express.static(web));
app.get('/{*path}', (_req, res) => res.sendFile(resolve(web, 'index.html')));
app.listen(port, host, () =>
  console.log('QianDao listening on ' + host + ':' + port + (demoEnabled ? ' (DEMO ONLY)' : '')),
);
