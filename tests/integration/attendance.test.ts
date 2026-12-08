import { beforeEach, describe, expect, it } from 'vitest';
import supertest from 'supertest';
import ExcelJS from 'exceljs';
import { createApp } from '../../apps/server/src/app.ts';
import { StudyService } from '../../apps/server/src/domain/study-service.ts';
import type {
  AttendanceRecord,
  LeaveRequest,
  MakeupRecord,
  StudySession,
} from '@qiandao/contracts';

const start = Date.parse('2026-12-08T10:00:00Z');
const iso = (ms: number) => new Date(ms).toISOString();
const header = ['X-QianDao-Request', '1'] as const;
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX9kAAAAASUVORK5CYII=',
  'base64',
);
const input = {
  title: '=A1',
  startAt: iso(start),
  endAt: iso(start + 600000),
  checkInStartAt: iso(start - 60000),
  checkInEndAt: iso(start + 300000),
};
let now: number, study: StudyService, app: ReturnType<typeof createApp>;
let admin: ReturnType<typeof supertest.agent>, student: typeof admin, other: typeof admin;
const path = '/api/v1';
async function login(agent: typeof admin, userId: string) {
  await agent
    .post(path + '/auth/demo-login')
    .set(...header)
    .send({ userId })
    .expect(200);
}
async function create(overrides: Partial<typeof input> = {}) {
  const r = await admin
    .post(path + '/sessions')
    .set(...header)
    .send({ ...input, ...overrides })
    .expect(201);
  return r.body.data as StudySession;
}
async function open(id: string) {
  await admin
    .post(path + '/sessions/' + id + '/check-in/open')
    .set(...header)
    .expect(200);
  const r = await admin.get(path + '/sessions/' + id + '/check-in/token').expect(200);
  return r.body.data.token as string;
}
const check = (agent: typeof admin, id: string, token: string) =>
  agent
    .post(path + '/sessions/' + id + '/check-in')
    .set(...header)
    .send({ token });
async function leave(id: string, agent = student) {
  const r = await agent
    .post(path + '/leave-requests')
    .set(...header)
    .send({ sessionId: id, reason: '=2+2' })
    .expect(201);
  return r.body.data as LeaveRequest;
}
const review = (id: string, decision: 'approved' | 'rejected', comment?: string) =>
  admin
    .post(path + '/leave-requests/' + id + '/review')
    .set(...header)
    .send({ decision, comment });
async function records(id: string) {
  const r = await admin.get(path + '/sessions/' + id + '/attendance').expect(200);
  return r.body.data as AttendanceRecord[];
}
const upload = (agent: typeof admin, id: string, bytes = png) =>
  agent
    .post(path + '/makeups?sessionId=' + id)
    .set(...header)
    .attach('photos', bytes, 'evidence.png');
const correct = (id: string, status: 'present' | 'leave' | 'absent') =>
  admin
    .patch(path + '/sessions/' + id + '/attendance/student-1')
    .set(...header)
    .send({ status, reason: 'Correction' });
async function eligible() {
  const s = await create(),
    l = await leave(s.id);
  await review(l.id, 'approved').expect(200);
  now += 600001;
  return s;
}
beforeEach(async () => {
  now = start;
  study = new StudyService({ clock: () => now });
  app = createApp({ study, demoEnabled: true });
  admin = supertest.agent(app);
  student = supertest.agent(app);
  other = supertest.agent(app);
  await login(admin, 'admin');
  await login(student, 'student-1');
  await login(other, 'student-2');
});
describe('session and QR API', () => {
  it('T01–T03: enforces role and validates session windows', async () => {
    await student
      .post(path + '/sessions')
      .set(...header)
      .send(input)
      .expect(403);
    const session = await create();
    expect(session.participantIds).toHaveLength(5);
    await admin
      .post(path + '/sessions')
      .set(...header)
      .send({ ...input, endAt: input.startAt })
      .expect(400);
  });
  it('T04, T08, T09, T37: shared token, duplicate and concurrent requests', async () => {
    const s = await create(),
      token = await open(s.id);
    const results = await Promise.all([
      check(student, s.id, token),
      check(student, s.id, token),
      check(other, s.id, token),
    ]);
    expect(results.map((r) => r.status)).toEqual([200, 200, 200]);
    expect(results[0].body.data.checkedInAt).toEqual(results[1].body.data.checkedInAt);
    expect((await records(s.id)).filter((r) => r.status === 'present')).toHaveLength(2);
    expect(await records(s.id)).toHaveLength(5);
  });
  it('T05–T07: expiry, forged and cross-session tokens', async () => {
    const a = await create(),
      b = await create(),
      token = await open(a.id);
    await open(b.id);
    await check(student, a.id, '0'.repeat(64)).expect(409);
    await check(student, b.id, token).expect(409);
    now += 20001;
    await check(student, a.id, token).expect(409);
  });
  it('T10–T12: closure, old generation, window and participation', async () => {
    const s = await create(),
      token = await open(s.id);
    await check(admin, s.id, token).expect(403);
    await student.get(path + '/sessions/' + s.id + '/check-in/token').expect(403);
    await admin
      .post(path + '/sessions/' + s.id + '/check-in/close')
      .set(...header)
      .expect(200);
    await check(student, s.id, token).expect(409);
    const fresh = await open(s.id);
    expect(fresh).not.toEqual(token);
    await check(student, s.id, token).expect(409);
    now += 300001;
    await check(student, s.id, fresh).expect(409);
  });
  it('T13–T14, T32: settlement preserves corrected records', async () => {
    const s = await create();
    expect((await records(s.id)).every((r) => r.status === 'pending')).toBe(true);
    await correct(s.id, 'present').expect(200);
    now += 600001;
    const all = await records(s.id);
    expect(all.find((r) => r.userId === 'student-1')?.status).toBe('present');
    expect(all.filter((r) => r.status === 'absent')).toHaveLength(4);
    const audit = await admin.get(path + '/sessions/' + s.id + '/corrections').expect(200);
    expect(audit.body.data[0]).toMatchObject({
      operatorId: 'admin',
      previousStatus: 'pending',
      newStatus: 'present',
      reason: 'Correction',
    });
  });
});
describe('leave API', () => {
  it('T15–T17, T19–T20, T22: submit and approve, deny duplicates and conflicts', async () => {
    const s = await create(),
      l = await leave(s.id);
    expect(l.status).toBe('pending');
    expect((await records(s.id))[0].status).toBe('pending');
    await student
      .post(path + '/leave-requests')
      .set(...header)
      .send({ sessionId: s.id, reason: 'duplicate' })
      .expect(409);
    await student
      .post(path + '/leave-requests/' + l.id + '/review')
      .set(...header)
      .send({ decision: 'approved' })
      .expect(403);
    await review(l.id, 'approved').expect(200);
    await review(l.id, 'rejected', 'conflict').expect(409);
    expect((await records(s.id))[0].status).toBe('leave');
    const token = await open(s.id);
    await check(student, s.id, token).expect(409);
  });
  it('T18: rejection needs reason and does not fabricate attendance', async () => {
    const s = await create(),
      l = await leave(s.id);
    await review(l.id, 'rejected').expect(400);
    await review(l.id, 'rejected', 'Not approved').expect(200);
    expect((await records(s.id))[0].status).toBe('pending');
    await leave(s.id);
  });
  it('T21: check-in cancels a pending request', async () => {
    const s = await create(),
      l = await leave(s.id),
      token = await open(s.id);
    await check(student, s.id, token).expect(200);
    const response = await student.get(path + '/leave-requests/me').expect(200);
    expect(response.body.data[0].status).toBe('cancelled');
    await review(l.id, 'approved').expect(409);
  });
  it('T38 and late approval: only one concurrent decision is accepted', async () => {
    const s = await create(),
      l = await leave(s.id);
    now += 600001;
    expect((await records(s.id))[0].status).toBe('absent');
    const results = await Promise.all([review(l.id, 'approved'), review(l.id, 'approved')]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await records(s.id))[0].status).toBe('leave');
  });
});
describe('makeup API', () => {
  it('T23–T29, T43: upload, ownership, size, signatures, duplicate, and invalidation', async () => {
    const s = await eligible();
    await upload(other, s.id).expect(409);
    await upload(student, s.id, Buffer.alloc(5 * 1024 * 1024 + 1)).expect(413);
    await upload(student, s.id, Buffer.from('<html>not an image</html>')).expect(415);
    const result = await upload(student, s.id).expect(201);
    const m = result.body.data as MakeupRecord;
    const imagePath = path + '/makeups/' + m.id + '/images/' + m.imageIds[0];
    await other.get(imagePath).expect(404);
    await admin
      .get(imagePath)
      .expect('Content-Type', /image\/png/)
      .expect(200);
    await student.get(imagePath).expect(200);
    await upload(student, s.id).expect(409);
    expect((await records(s.id))[0].status).toBe('leave');
    await correct(s.id, 'absent').expect(200);
    const history = await admin.get(path + '/makeups').expect(200);
    expect(history.body.data[0].effective).toBe(false);
    await admin.get(imagePath).expect(200);
  });
  it('T45: budget and failed reservations preserve retained evidence', async () => {
    const constrained = new StudyService({ clock: () => now, imageBudget: 4096 });
    const limited = createApp({ study: constrained, demoEnabled: true });
    admin = supertest.agent(limited);
    student = supertest.agent(limited);
    other = supertest.agent(limited);
    await login(admin, 'admin');
    await login(student, 'student-1');
    await login(other, 'student-2');
    const s = await create(),
      l1 = await leave(s.id),
      l2 = await leave(s.id, other);
    await review(l1.id, 'approved').expect(200);
    await review(l2.id, 'approved').expect(200);
    now += 600001;
    await upload(student, s.id, Buffer.from('invalid')).expect(415);
    const m = (await upload(student, s.id).expect(201)).body.data as MakeupRecord;
    await upload(other, s.id, Buffer.alloc(3000)).expect(413);
    await admin.get(path + '/makeups/' + m.id + '/images/' + m.imageIds[0]).expect(200);
  });
  it('concurrent makeup submissions cannot duplicate evidence', async () => {
    const s = await eligible();
    const responses = await Promise.all([upload(student, s.id), upload(student, s.id)]);
    expect(responses.map((r) => r.status).sort()).toEqual([201, 409]);
  });
});
describe('authorization, export and process lifetime', () => {
  it('T30–T31, T41, T44: role promotion preserves participation and privacy', async () => {
    const s = await create();
    await student
      .patch(path + '/users/student-1/role')
      .set(...header)
      .send({ role: 'admin' })
      .expect(403);
    await student.get(path + '/sessions/' + s.id + '/attendance').expect(403);
    await student.get(path + '/leave-requests').expect(403);
    await student.get(path + '/makeups').expect(403);
    await admin
      .patch(path + '/users/student-1/role')
      .set(...header)
      .send({ role: 'admin' })
      .expect(200);
    const response = await student.get(path + '/auth/me').expect(200);
    expect(response.body.data.role).toBe('admin');
    expect((await records(s.id)).some((r) => r.userId === 'student-1')).toBe(true);
    expect((await create()).participantIds).toContain('student-1');
  });
  it('T33–T35, T42: real workbook, counts, text values, deduplication and invalid selection', async () => {
    const a = await create(),
      b = await create({ title: 'Second' }),
      token = await open(a.id);
    await check(student, a.id, token).expect(200);
    await student
      .post(path + '/reports/export')
      .set(...header)
      .send({ sessionIds: [a.id] })
      .expect(403);
    await admin
      .post(path + '/reports/export')
      .set(...header)
      .send({ sessionIds: [] })
      .expect(400);
    const response = await admin
      .post(path + '/reports/export')
      .set(...header)
      .send({ sessionIds: [a.id, a.id, b.id] })
      .buffer(true)
      .parse((res, callback) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => callback(null, Buffer.concat(chunks)));
      })
      .expect(200);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(response.body);
    const summary = workbook.getWorksheet('Attendance Summary')!;
    const details = workbook.getWorksheet('Attendance Details')!;
    expect(summary.rowCount).toBe(6);
    expect(summary.getCell('A2').value).toBe('000001');
    expect(summary.getCell('C2').value).toBe('present');
    expect(summary.getCell('D2').value).toBe('pending');
    expect(summary.getCell('E2').value).toBe(1);
    expect(summary.getCell('H2').value).toBe(1);
    expect(details.getCell('A2').value).toBe('=A1');
    expect(details.rowCount).toBe(11);
  });
  it('T36: new process state and logout invalidate prior session tokens', async () => {
    const s = await create();
    await student
      .post(path + '/auth/logout')
      .set(...header)
      .expect(200);
    await student.get(path + '/auth/me').expect(401);
    const fresh = supertest.agent(createApp({ demoEnabled: true }));
    await login(fresh, 'admin');
    expect((await fresh.get(path + '/sessions').expect(200)).body.data).toEqual([]);
    await fresh.get(path + '/sessions/' + s.id).expect(404);
  });
  it('rejects cross-origin requests, actor fields and disabled demonstration mode', async () => {
    await student
      .post(path + '/auth/logout')
      .set('Origin', 'https://other.example')
      .set(...header)
      .expect(403);
    await student.post(path + '/auth/logout').expect(403);
    await admin
      .post(path + '/sessions')
      .set(...header)
      .send({ ...input, createdBy: 'student-1' })
      .expect(400);
    await supertest(createApp())
      .post(path + '/auth/demo-login')
      .set(...header)
      .send({ userId: 'admin' })
      .expect(403);
  });
});
describe('correction and settlement API', () => {
  it('T32: records an auditable per-session correction history and enforces rules', async () => {
    const first = await create(),
      second = await create({ title: 'Correction audit second' });
    await correct(first.id, 'present').expect(200);
    await admin
      .patch(path + '/sessions/' + first.id + '/attendance/student-1')
      .set(...header)
      .send({ status: 'absent', reason: 'Second correction' })
      .expect(200);

    const audit = await admin.get(path + '/sessions/' + first.id + '/corrections').expect(200);
    expect(audit.body.data).toHaveLength(2);
    expect(audit.body.data[0]).toMatchObject({
      sessionId: first.id,
      userId: 'student-1',
      operatorId: 'admin',
      previousStatus: 'pending',
      newStatus: 'present',
      reason: 'Correction',
    });
    expect(audit.body.data[1]).toMatchObject({
      sessionId: first.id,
      userId: 'student-1',
      operatorId: 'admin',
      previousStatus: 'present',
      newStatus: 'absent',
      reason: 'Second correction',
    });
    expect((await records(first.id)).find((r) => r.userId === 'student-1')?.status).toBe('absent');
    const empty = await admin.get(path + '/sessions/' + second.id + '/corrections').expect(200);
    expect(empty.body.data).toEqual([]);

    // Only administrators can read the audit, and the session must exist.
    await student.get(path + '/sessions/' + first.id + '/corrections').expect(403);
    await admin
      .get(path + '/sessions/00000000-0000-4000-8000-000000000000/corrections')
      .expect(404);

    // Self-correction, a missing reason and a non-participant target fail closed.
    await admin
      .patch(path + '/sessions/' + first.id + '/attendance/admin')
      .set(...header)
      .send({ status: 'present', reason: 'Self' })
      .expect(403);
    await admin
      .patch(path + '/sessions/' + first.id + '/attendance/student-2')
      .set(...header)
      .send({ status: 'present', reason: '' })
      .expect(400);
    await admin
      .patch(path + '/sessions/' + first.id + '/attendance/student-99')
      .set(...header)
      .send({ status: 'present', reason: 'Missing participant' })
      .expect(403);
  });
  it('T32: a correction cancels a pending leave request', async () => {
    const s = await create(),
      l = await leave(s.id);
    await correct(s.id, 'present').expect(200);
    const own = (await student.get(path + '/leave-requests/me').expect(200)).body
      .data as LeaveRequest[];
    expect(own.find((value) => value.id === l.id)).toMatchObject({
      status: 'cancelled',
      effective: false,
    });
    await review(l.id, 'approved').expect(409);
  });
  it('T43: correction invalidates approved leave and makeup while preserving provenance', async () => {
    const s = await eligible();
    const makeup = (await upload(student, s.id).expect(201)).body.data as MakeupRecord;
    const imagePath = path + '/makeups/' + makeup.id + '/images/' + makeup.imageIds[0];
    await correct(s.id, 'absent').expect(200);

    const leaves = (await admin.get(path + '/leave-requests').expect(200)).body
      .data as LeaveRequest[];
    const leave = leaves.find((value) => value.sessionId === s.id)!;
    expect(leave).toMatchObject({ status: 'approved', effective: false, reviewedBy: 'admin' });
    expect(leave.reviewedAt).toBeTruthy();

    const makeups = (await admin.get(path + '/makeups').expect(200)).body.data as MakeupRecord[];
    expect(makeups.find((value) => value.id === makeup.id)).toMatchObject({
      effective: false,
      leaveId: leave.id,
      imageIds: makeup.imageIds,
      submittedAt: makeup.submittedAt,
    });
    await admin
      .get(imagePath)
      .expect('Content-Type', /image\/png/)
      .expect(200);
    await student.get(imagePath).expect(200);

    const audit = await admin.get(path + '/sessions/' + s.id + '/corrections').expect(200);
    expect(audit.body.data[0]).toMatchObject({
      previousStatus: 'leave',
      newStatus: 'absent',
      operatorId: 'admin',
      reason: 'Correction',
    });
    expect((await records(s.id)).find((r) => r.userId === 'student-1')?.status).toBe('absent');
    await upload(student, s.id).expect(409);
  });
  it('T14, T32: settlement never overwrites corrected attendance', async () => {
    const s = await create();
    for (const userId of s.participantIds)
      await admin
        .patch(path + '/sessions/' + s.id + '/attendance/' + userId)
        .set(...header)
        .send({ status: 'present', reason: 'All corrected' })
        .expect(200);
    now += 600001;

    const settled = await records(s.id);
    expect(settled).toHaveLength(5);
    expect(settled.every((r) => r.status === 'present')).toBe(true);
    expect(settled.every((r) => r.updatedBy === 'admin')).toBe(true);
    // Lazy settlement is idempotent and still leaves corrections untouched.
    expect((await records(s.id)).every((r) => r.status === 'present')).toBe(true);
    const audit = await admin.get(path + '/sessions/' + s.id + '/corrections').expect(200);
    expect(audit.body.data).toHaveLength(5);
  });
  it('T45: rejected uploads release transient memory and concurrency reservations', async () => {
    const constrained = new StudyService({ clock: () => now, imageBudget: 6000 });
    const limited = createApp({ study: constrained, demoEnabled: true });
    admin = supertest.agent(limited);
    student = supertest.agent(limited);
    other = supertest.agent(limited);
    await login(admin, 'admin');
    await login(student, 'student-1');
    await login(other, 'student-2');
    const s = await eligible();
    const invalid = Buffer.alloc(1400, 0x61);
    // A leaked budget reservation makes the second attempt fail with 413, and a
    // leaked concurrency slot makes the fifth attempt fail with 429.
    for (let attempt = 0; attempt < 5; attempt++) await upload(student, s.id, invalid).expect(415);
    await upload(student, s.id).expect(201);
  });
});
