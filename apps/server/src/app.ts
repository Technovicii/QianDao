import express, { type Request, type Response, type NextFunction } from 'express';
import multer from 'multer';
import { fileTypeFromBuffer } from 'file-type';
import { z } from 'zod';
import {
  id,
  userId,
  sessionInput,
  loginInput,
  checkInInput,
  leaveInput,
  reviewInput,
  correctionInput,
  reportInput,
  promotionInput,
} from '@qiandao/contracts';
import { StudyService } from './domain/study-service.ts';
import { DemoSessions } from './auth/demo-sessions.ts';
import type { IdentityProvider } from './auth/identity-provider.ts';
import { DomainError, requireRule } from './domain/errors.ts';
import { exportWorkbook } from './modules/reports/workbook.ts';

const imageSize = 5 * 1024 * 1024;
const cookieName = 'qiandao_session';
const parseCookie = (req: Request) =>
  req.headers.cookie
    ?.split(';')
    .map((x) => x.trim())
    .find((x) => x.startsWith(cookieName + '='))
    ?.slice(cookieName.length + 1);
const success = (res: Response, data: unknown, status = 200) =>
  res.status(status).json({ data, error: null });
const param = (req: Request, name: string) => id.parse(req.params[name]);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: imageSize, files: 3, fields: 0, parts: 4, fieldNameSize: 64 },
}).array('photos', 3);

export type AppOptions = {
  study?: StudyService;
  demoEnabled?: boolean;
  secureCookies?: boolean;
  publicOrigin?: string;
  /** Requests per minute per client address; raise it for trusted shared-address testing. */
  rateLimitPerMinute?: number;
};
export function createApp(options: AppOptions = {}) {
  const study = options.study ?? new StudyService();
  // Demonstration credential issuance stays a demo-only concern; current-user
  // resolution goes through the replaceable IdentityProvider boundary.
  const auth = new DemoSessions((id) => study.user(id), study.clock, options.demoEnabled ?? false);
  const identity: IdentityProvider = auth;
  const app = express();
  app.disable('x-powered-by');
  const api = express.Router();
  const rateLimit = options.rateLimitPerMinute ?? 300;
  requireRule(
    Number.isFinite(rateLimit) && rateLimit > 0,
    500,
    'INVALID_CONFIG',
    'Invalid rate limit',
  );
  const rate = new Map<string, { start: number; count: number }>();
  api.use((req, res, next) => {
    res.set({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    const now = study.clock();
    for (const [key, entry] of rate) if (now - entry.start >= 60000) rate.delete(key);
    const key = req.ip ?? 'unknown';
    let entry = rate.get(key);
    if (!entry) {
      requireRule(rate.size < 10000, 429, 'RATE_LIMIT', 'Too many clients');
      entry = { start: now, count: 0 };
      rate.set(key, entry);
    }
    requireRule(++entry.count <= rateLimit, 429, 'RATE_LIMIT', 'Too many requests');
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      requireRule(
        req.get('X-QianDao-Request') === '1',
        403,
        'CSRF',
        'Required request header missing',
      );
      const expected = options.publicOrigin ?? req.protocol + '://' + req.get('host');
      const origin = req.get('origin');
      requireRule(!origin || origin === expected, 403, 'CSRF', 'Cross-origin request rejected');
      requireRule(
        req.get('sec-fetch-site') !== 'cross-site',
        403,
        'CSRF',
        'Cross-site request rejected',
      );
    }
    next();
  });
  api.use(express.json({ limit: '64kb' }));
  const cookies = {
    httpOnly: true,
    secure: options.secureCookies ?? false,
    sameSite: 'strict' as const,
    path: '/',
  };
  api.get('/auth/demo-users', (_req, res) => {
    requireRule(auth.enabled, 403, 'DEMO_DISABLED', 'Demonstration login disabled');
    success(res, study.demoUsers());
  });
  api.post('/auth/demo-login', (req, res) => {
    const { userId: actor } = loginInput.parse(req.body);
    const token = auth.login(actor, parseCookie(req));
    res.cookie(cookieName, token, { ...cookies, maxAge: 8 * 60 * 60 * 1000 });
    success(res, identity.resolve(token));
  });
  api.post('/auth/logout', (req, res) => {
    auth.logout(parseCookie(req));
    res.clearCookie(cookieName, cookies);
    success(res, {});
  });
  api.use((req, res, next) => {
    res.locals.actor = identity.resolve(parseCookie(req)).id;
    next();
  });
  const actor = (res: Response): string => String(res.locals.actor);
  api.get('/auth/me', (_req, res) => success(res, study.user(actor(res))));
  api.get('/sessions', (_req, res) =>
    success(
      res,
      study.listSessions().map((session) => ({
        ...session,
        participantIds:
          study.user(actor(res))?.role === 'admin'
            ? session.participantIds
            : session.participantIds.filter((value) => value === actor(res)),
      })),
    ),
  );
  api.get('/sessions/:id', (req, res) => {
    const session = study.session(param(req, 'id'));
    if (study.user(actor(res))?.role !== 'admin')
      session.participantIds = session.participantIds.filter((value) => value === actor(res));
    success(res, session);
  });
  api.post('/sessions', (req, res) =>
    success(res, study.createSession(actor(res), sessionInput.parse(req.body)), 201),
  );
  api.post('/sessions/:id/check-in/open', (req, res) =>
    success(res, study.setCheckIn(actor(res), param(req, 'id'), true)),
  );
  api.post('/sessions/:id/check-in/close', (req, res) =>
    success(res, study.setCheckIn(actor(res), param(req, 'id'), false)),
  );
  api.get('/sessions/:id/check-in/token', (req, res) => {
    const sessionId = param(req, 'id');
    const result = study.token(actor(res), sessionId);
    success(res, { ...result, publicOrigin: options.publicOrigin ?? null });
  });
  api.post('/sessions/:id/check-in', (req, res) =>
    success(res, study.checkIn(actor(res), param(req, 'id'), checkInInput.parse(req.body).token)),
  );
  api.get('/attendance/me', (_req, res) => success(res, study.myAttendance(actor(res))));
  api.get('/sessions/:id/attendance', (req, res) =>
    success(res, study.sessionAttendance(actor(res), param(req, 'id'))),
  );
  api.get('/sessions/:id/corrections', (req, res) =>
    success(res, study.sessionCorrections(actor(res), param(req, 'id'))),
  );
  api.patch('/sessions/:id/attendance/:userId', (req, res) => {
    const input = correctionInput.parse(req.body);
    success(
      res,
      study.correct(
        actor(res),
        param(req, 'id'),
        userId.parse(req.params.userId),
        input.status,
        input.reason,
      ),
    );
  });
  api.post('/leave-requests', (req, res) => {
    const input = leaveInput.parse(req.body);
    success(res, study.submitLeave(actor(res), input.sessionId, input.reason), 201);
  });
  api.get('/leave-requests/me', (_req, res) => success(res, study.listLeaves(actor(res))));
  api.get('/leave-requests', (_req, res) => success(res, study.listLeaves(actor(res), true)));
  api.post('/leave-requests/:id/review', (req, res) => {
    const input = reviewInput.parse(req.body);
    success(res, study.review(actor(res), param(req, 'id'), input.decision, input.comment));
  });
  api.post('/makeups', (req, res, next) => {
    const sessionId = id.parse(req.query.sessionId);
    // Check eligibility before buffering; repeat after asynchronous format detection.
    const attendance = study.myAttendance(actor(res)).find((r) => r.sessionId === sessionId);
    const approved = study
      .listLeaves(actor(res))
      .some((l) => l.sessionId === sessionId && l.effective);
    requireRule(
      attendance?.status === 'leave' &&
        approved &&
        study.clock() >= Date.parse(study.session(sessionId).endAt),
      409,
      'MAKEUP_INELIGIBLE',
      'Effective approved leave for an ended session required',
    );
    requireRule(
      !study.listMakeups(actor(res)).some((m) => m.sessionId === sessionId && m.effective),
      409,
      'MAKEUP_EXISTS',
      'Evidence already received',
    );
    const length = Number(req.get('content-length'));
    requireRule(
      Number.isFinite(length) && length > 0 && length <= 3 * imageSize + 16384,
      413,
      'REQUEST_SIZE',
      'Bounded content length required',
    );
    // Multer concatenates incoming chunks into buffers; reserve twice the body
    // size for transient copies in addition to retained images.
    const release = study.reserveUpload(length * 2);
    upload(req, res, (error: unknown) => {
      if (error) {
        release();
        next(error);
        return;
      }
      void (async () => {
        try {
          const files = req.files;
          requireRule(
            Array.isArray(files) && files.length > 0,
            400,
            'IMAGE_COUNT',
            'Provide photos',
          );
          const photos = await Promise.all(
            files.map(async (file) => {
              const detected = await fileTypeFromBuffer(file.buffer).catch(() => undefined);
              requireRule(
                detected && ['image/jpeg', 'image/png', 'image/webp'].includes(detected.mime),
                415,
                'IMAGE_FORMAT',
                'Unsupported image contents',
              );
              return { bytes: file.buffer, mime: detected.mime };
            }),
          );
          const current = identity.resolve(parseCookie(req));
          requireRule(current.id === actor(res), 401, 'AUTH_REQUIRED', 'Session changed');
          requireRule(!req.aborted && !res.destroyed, 409, 'UPLOAD_ABORTED', 'Upload aborted');
          success(res, study.submitMakeup(current.id, sessionId, photos), 201);
        } catch (error) {
          next(error);
        } finally {
          release();
        }
      })();
    });
  });
  api.get('/makeups/me', (_req, res) => success(res, study.listMakeups(actor(res))));
  api.get('/makeups', (_req, res) => success(res, study.listMakeups(actor(res), true)));
  api.get('/makeups/:id/images/:imageId', (req, res) => {
    const photo = study.image(actor(res), param(req, 'id'), param(req, 'imageId'));
    res.type(photo.mime).set('Content-Disposition', 'inline').send(photo.bytes);
  });
  api.get('/users', (_req, res) => success(res, study.listUsers(actor(res))));
  api.patch('/users/:id/role', (req, res) => {
    promotionInput.parse(req.body);
    success(res, study.promote(actor(res), userId.parse(req.params.id)));
  });
  api.post('/reports/export', async (req, res) => {
    const input = reportInput.parse(req.body);
    const report = study.report(actor(res), input.sessionIds);
    const bytes = await exportWorkbook(report);
    const current = identity.resolve(parseCookie(req));
    requireRule(
      current.id === actor(res) && current.role === 'admin',
      403,
      'FORBIDDEN',
      'Administrator required',
    );
    res
      .type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      .attachment('attendance.xlsx')
      .send(bytes);
  });
  api.use((_req, _res, next) => next(new DomainError(404, 'NOT_FOUND', 'Endpoint not found')));
  app.use('/api/v1', api);
  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const result =
      error instanceof DomainError
        ? error
        : error instanceof z.ZodError
          ? new DomainError(400, 'INVALID_INPUT', error.issues.map((i) => i.message).join('; '))
          : error instanceof multer.MulterError
            ? new DomainError(413, 'UPLOAD_LIMIT', 'Upload limit exceeded')
            : typeof error === 'object' &&
                error !== null &&
                'status' in error &&
                error.status === 413
              ? new DomainError(413, 'REQUEST_SIZE', 'Request too large')
              : error instanceof SyntaxError
                ? new DomainError(400, 'INVALID_JSON', 'Invalid JSON')
                : new DomainError(500, 'INTERNAL_ERROR', 'Unexpected server error');
    if (!res.headersSent)
      res
        .status(result.status)
        .json({ data: null, error: { code: result.code, message: result.message } });
  });
  return app;
}
