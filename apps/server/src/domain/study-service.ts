import { randomBytes, randomUUID } from 'node:crypto';
import type {
  AttendanceCorrection,
  AttendanceRecord,
  AttendanceStatus,
  LeaveRequest,
  MakeupRecord,
  SessionInput,
  StudySession,
  User,
} from '@qiandao/contracts';
import { requireRule } from './errors.ts';

type Token = { sessionId: string; expires: number; issued: number };
export type Photo = { bytes: Buffer; mime: string };
type StoredPhoto = Photo & { id: string };
export type StudyOptions = {
  clock?: () => number;
  rotationMs?: number;
  tokenLifetimeMs?: number;
  imageBudget?: number;
};
const copy = <T>(value: T): T => structuredClone(value);
const key = (sessionId: string, userId: string) => sessionId + ':' + userId;

export class StudyService {
  private users = new Map<string, User>();
  private participants = new Set<string>();
  private sessions = new Map<string, StudySession>();
  private attendance = new Map<string, AttendanceRecord>();
  private leaves = new Map<string, LeaveRequest>();
  private makeups = new Map<string, MakeupRecord>();
  private images = new Map<string, StoredPhoto>();
  private corrections: AttendanceCorrection[] = [];
  private tokens = new Map<string, Token>();
  private latest = new Map<string, string>();
  private retainedBytes = 0;
  private reservedBytes = 0;
  private activeUploads = 0;
  readonly clock: () => number;
  readonly rotationMs: number;
  readonly tokenLifetimeMs: number;
  readonly imageBudget: number;

  constructor(options: StudyOptions = {}) {
    this.clock = options.clock ?? Date.now;
    this.rotationMs = options.rotationMs ?? 15000;
    this.tokenLifetimeMs = options.tokenLifetimeMs ?? 20000;
    this.imageBudget = options.imageBudget ?? 128 * 1024 * 1024;
    requireRule(
      Number.isFinite(this.rotationMs) &&
        Number.isFinite(this.tokenLifetimeMs) &&
        Number.isFinite(this.imageBudget) &&
        this.imageBudget > 0 &&
        this.rotationMs > 0 &&
        this.tokenLifetimeMs >= this.rotationMs,
      500,
      'INVALID_CONFIG',
      'Invalid QR configuration',
    );
    this.users.set('admin', {
      id: 'admin',
      studentNo: '000000',
      name: '演示管理员',
      role: 'admin',
    });
    for (let i = 1; i <= 5; i++) {
      const id = 'student-' + i;
      this.users.set(id, {
        id,
        studentNo: String(i).padStart(6, '0'),
        name: '演示学生 ' + i,
        role: 'student',
      });
      this.participants.add(id);
    }
  }

  private now() {
    return new Date(this.clock()).toISOString();
  }
  user(id: string) {
    const user = this.users.get(id);
    return user && copy(user);
  }
  demoUsers() {
    return copy([...this.users.values()]);
  }
  admin(actorId: string) {
    requireRule(
      this.users.get(actorId)?.role === 'admin',
      403,
      'FORBIDDEN',
      'Administrator required',
    );
  }
  listUsers(actorId: string) {
    this.admin(actorId);
    return this.demoUsers();
  }
  promote(actorId: string, targetId: string) {
    this.admin(actorId);
    requireRule(actorId !== targetId, 409, 'SELF_PROMOTION', 'Cannot promote yourself');
    const user = this.users.get(targetId);
    requireRule(user, 404, 'USER_NOT_FOUND', 'User not found');
    user.role = 'admin';
    return copy(user);
  }
  private getSession(id: string) {
    const session = this.sessions.get(id);
    requireRule(session, 404, 'SESSION_NOT_FOUND', 'Session not found');
    return session;
  }
  private getAttendance(sessionId: string, userId: string) {
    const record = this.attendance.get(key(sessionId, userId));
    requireRule(record, 403, 'NOT_PARTICIPANT', 'Not a session participant');
    return record;
  }
  private pruneTokens() {
    for (const [token, data] of this.tokens) {
      if (data.expires <= this.clock()) this.tokens.delete(token);
    }
    for (const [id, token] of this.latest) {
      if (!this.tokens.has(token)) this.latest.delete(id);
    }
  }
  private revoke(sessionId: string) {
    for (const [token, data] of this.tokens)
      if (data.sessionId === sessionId) this.tokens.delete(token);
    this.latest.delete(sessionId);
  }
  settle() {
    const now = this.clock();
    this.pruneTokens();
    for (const session of this.sessions.values()) {
      if (session.checkInEnabled && now >= Date.parse(session.checkInEndAt)) {
        session.checkInEnabled = false;
        this.revoke(session.id);
      }
      if (now >= Date.parse(session.endAt)) {
        for (const userId of session.participantIds) {
          const record = this.getAttendance(session.id, userId);
          if (record.status === 'pending') {
            record.status = 'absent';
            record.updatedAt = this.now();
          }
        }
      }
    }
  }
  createSession(actorId: string, input: SessionInput) {
    this.admin(actorId);
    const start = Date.parse(input.startAt),
      end = Date.parse(input.endAt);
    const open = Date.parse(input.checkInStartAt),
      close = Date.parse(input.checkInEndAt);
    requireRule(
      [start, end, open, close].every(Number.isFinite) &&
        start < end &&
        open < close &&
        open <= start &&
        close <= end,
      400,
      'INVALID_WINDOW',
      'Invalid session or check-in time range',
    );
    requireRule(this.sessions.size < 1000, 409, 'SESSION_LIMIT', 'Session limit reached');
    const session: StudySession = {
      ...input,
      startAt: new Date(start).toISOString(),
      endAt: new Date(end).toISOString(),
      checkInStartAt: new Date(open).toISOString(),
      checkInEndAt: new Date(close).toISOString(),
      id: randomUUID(),
      createdBy: actorId,
      createdAt: this.now(),
      participantIds: [...this.participants],
      checkInEnabled: false,
    };
    this.sessions.set(session.id, session);
    for (const userId of session.participantIds)
      this.attendance.set(key(session.id, userId), {
        id: randomUUID(),
        sessionId: session.id,
        userId,
        status: 'pending',
        updatedAt: this.now(),
      });
    this.settle();
    return copy(session);
  }
  listSessions() {
    this.settle();
    return copy([...this.sessions.values()]);
  }
  session(id: string) {
    this.settle();
    return copy(this.getSession(id));
  }
  private within(session: StudySession) {
    return (
      this.clock() >= Date.parse(session.checkInStartAt) &&
      this.clock() < Date.parse(session.checkInEndAt)
    );
  }
  setCheckIn(actorId: string, id: string, enabled: boolean) {
    this.admin(actorId);
    this.settle();
    const session = this.getSession(id);
    if (enabled)
      requireRule(this.within(session), 409, 'CHECK_IN_WINDOW', 'Outside check-in window');
    if (session.checkInEnabled !== enabled) this.revoke(id);
    session.checkInEnabled = enabled;
    return copy(session);
  }
  token(actorId: string, id: string) {
    this.admin(actorId);
    this.settle();
    const session = this.getSession(id);
    requireRule(
      session.checkInEnabled && this.within(session),
      409,
      'CHECK_IN_CLOSED',
      'Check-in is closed',
    );
    const now = this.clock();
    let token = this.latest.get(id);
    let data = token ? this.tokens.get(token) : undefined;
    if (!token || !data || now >= data.issued + this.rotationMs) {
      token = randomBytes(32).toString('hex');
      data = {
        sessionId: id,
        issued: now,
        expires: Math.min(now + this.tokenLifetimeMs, Date.parse(session.checkInEndAt)),
      };
      this.tokens.set(token, data);
      this.latest.set(id, token);
    }
    return {
      token,
      expiresAt: new Date(data.expires).toISOString(),
      rotateAt: new Date(Math.min(data.issued + this.rotationMs, data.expires)).toISOString(),
      serverNow: this.now(),
    };
  }
  checkIn(actorId: string, id: string, token: string) {
    this.settle();
    const session = this.getSession(id);
    const record = this.getAttendance(id, actorId);
    requireRule(
      session.checkInEnabled && this.within(session),
      409,
      'CHECK_IN_CLOSED',
      'Check-in is closed',
    );
    const data = this.tokens.get(token);
    requireRule(
      data && data.sessionId === id && data.expires > this.clock(),
      409,
      'QR_TOKEN_INVALID',
      'Invalid or expired QR code',
    );
    if (record.status === 'present' && record.checkedInAt) return copy(record);
    requireRule(
      record.status === 'pending',
      409,
      'ATTENDANCE_CONFLICT',
      'Attendance decision prevents check-in',
    );
    record.status = 'present';
    record.checkedInAt = this.now();
    record.updatedAt = this.now();
    this.cancelPending(id, actorId);
    return copy(record);
  }
  myAttendance(actorId: string) {
    this.settle();
    return copy([...this.attendance.values()].filter((record) => record.userId === actorId));
  }
  sessionAttendance(actorId: string, id: string) {
    this.admin(actorId);
    this.settle();
    return copy(this.getSession(id).participantIds.map((userId) => this.getAttendance(id, userId)));
  }
  sessionCorrections(actorId: string, id: string) {
    this.admin(actorId);
    this.getSession(id);
    return copy(this.corrections.filter((record) => record.sessionId === id));
  }
  private cancelPending(sessionId: string, userId: string) {
    for (const leave of this.leaves.values()) {
      if (leave.sessionId === sessionId && leave.userId === userId && leave.status === 'pending')
        leave.status = 'cancelled';
    }
  }
  private effectiveLeave(sessionId: string, userId: string) {
    return [...this.leaves.values()].find(
      (l) =>
        l.sessionId === sessionId && l.userId === userId && l.status === 'approved' && l.effective,
    );
  }
  correct(
    actorId: string,
    sessionId: string,
    userId: string,
    status: Exclude<AttendanceStatus, 'pending'>,
    reason: string,
  ) {
    this.admin(actorId);
    this.settle();
    this.getSession(sessionId);
    requireRule(actorId !== userId, 403, 'SELF_CORRECTION', 'Cannot correct your own attendance');
    const record = this.getAttendance(sessionId, userId);
    requireRule(
      this.corrections.length < 20000,
      409,
      'CORRECTION_LIMIT',
      'Correction history limit reached',
    );
    this.corrections.push({
      id: randomUUID(),
      sessionId,
      userId,
      operatorId: actorId,
      previousStatus: record.status,
      newStatus: status,
      reason,
      createdAt: this.now(),
    });
    if (status !== 'leave') {
      const leave = this.effectiveLeave(sessionId, userId);
      if (leave) leave.effective = false;
      for (const makeup of this.makeups.values())
        if (makeup.sessionId === sessionId && makeup.userId === userId) makeup.effective = false;
    }
    this.cancelPending(sessionId, userId);
    record.status = status;
    record.updatedBy = actorId;
    record.updatedAt = this.now();
    return copy(record);
  }
  submitLeave(actorId: string, sessionId: string, reason: string) {
    this.settle();
    const session = this.getSession(sessionId);
    const record = this.getAttendance(sessionId, actorId);
    requireRule(
      this.clock() < Date.parse(session.endAt),
      409,
      'SESSION_ENDED',
      'Session has ended',
    );
    requireRule(
      record.status === 'pending',
      409,
      'ATTENDANCE_CONFLICT',
      'Attendance decision prevents leave',
    );
    requireRule(
      ![...this.leaves.values()].some(
        (l) =>
          l.userId === actorId &&
          l.sessionId === sessionId &&
          (l.status === 'pending' || l.effective),
      ),
      409,
      'LEAVE_EXISTS',
      'An active leave request exists',
    );
    requireRule(this.leaves.size < 10000, 409, 'LEAVE_LIMIT', 'Leave history limit reached');
    const leave: LeaveRequest = {
      id: randomUUID(),
      sessionId,
      userId: actorId,
      reason,
      status: 'pending',
      effective: false,
      submittedAt: this.now(),
    };
    this.leaves.set(leave.id, leave);
    return copy(leave);
  }
  listLeaves(actorId: string, all = false) {
    if (all) this.admin(actorId);
    this.settle();
    return copy([...this.leaves.values()].filter((l) => all || l.userId === actorId));
  }
  review(actorId: string, id: string, decision: 'approved' | 'rejected', comment?: string) {
    this.admin(actorId);
    this.settle();
    const leave = this.leaves.get(id);
    requireRule(leave, 404, 'LEAVE_NOT_FOUND', 'Leave request not found');
    requireRule(leave.userId !== actorId, 403, 'SELF_REVIEW', 'Cannot review your own request');
    requireRule(
      leave.status === 'pending',
      409,
      'LEAVE_PROCESSED',
      'Leave request already processed',
    );
    const record = this.getAttendance(leave.sessionId, leave.userId);
    if (decision === 'approved') {
      requireRule(
        record.status === 'pending' || (record.status === 'absent' && !record.updatedBy),
        409,
        'ATTENDANCE_CONFLICT',
        'Attendance decision prevents approval',
      );
      record.status = 'leave';
      record.updatedAt = this.now();
      record.updatedBy = actorId;
      leave.effective = true;
    } else requireRule(comment?.trim(), 400, 'REJECTION_REASON', 'Rejection reason required');
    leave.status = decision;
    leave.reviewedAt = this.now();
    leave.reviewedBy = actorId;
    leave.reviewComment = comment;
    return copy(leave);
  }
  private eligibleMakeup(actorId: string, sessionId: string) {
    this.settle();
    const session = this.getSession(sessionId),
      record = this.getAttendance(sessionId, actorId);
    const leave = this.effectiveLeave(sessionId, actorId);
    requireRule(
      this.clock() >= Date.parse(session.endAt) && record.status === 'leave' && leave,
      409,
      'MAKEUP_INELIGIBLE',
      'Effective approved leave for an ended session required',
    );
    requireRule(
      ![...this.makeups.values()].some(
        (m) => m.sessionId === sessionId && m.userId === actorId && m.effective,
      ),
      409,
      'MAKEUP_EXISTS',
      'Makeup evidence already submitted',
    );
    return leave;
  }
  reserveUpload(bytes: number) {
    requireRule(this.activeUploads < 4, 429, 'UPLOAD_BUSY', 'Too many concurrent uploads');
    requireRule(
      this.retainedBytes + this.reservedBytes + bytes <= this.imageBudget,
      413,
      'IMAGE_BUDGET',
      'Image memory budget exhausted',
    );
    this.reservedBytes += bytes;
    this.activeUploads++;
    let released = false;
    return () => {
      if (!released) {
        released = true;
        this.reservedBytes -= bytes;
        this.activeUploads--;
      }
    };
  }
  submitMakeup(actorId: string, sessionId: string, photos: Photo[]) {
    const leave = this.eligibleMakeup(actorId, sessionId);
    requireRule(
      photos.length >= 1 && photos.length <= 3,
      400,
      'IMAGE_COUNT',
      'Provide one to three images',
    );
    requireRule(
      photos.every((p) => p.bytes.length > 0 && p.bytes.length <= 5 * 1024 * 1024),
      413,
      'IMAGE_SIZE',
      'Image size exceeds limit',
    );
    requireRule(this.makeups.size < 10000, 409, 'MAKEUP_LIMIT', 'Makeup history limit reached');
    const size = photos.reduce((sum, p) => sum + p.bytes.length, 0);
    requireRule(
      this.retainedBytes + size <= this.imageBudget,
      413,
      'IMAGE_BUDGET',
      'Image memory budget exhausted',
    );
    const record: MakeupRecord = {
      id: randomUUID(),
      sessionId,
      userId: actorId,
      imageIds: [],
      submittedAt: this.now(),
      effective: true,
      leaveId: leave.id,
    };
    for (const photo of photos) {
      const imageId = randomUUID();
      this.images.set(imageId, { ...photo, id: imageId });
      record.imageIds.push(imageId);
    }
    this.retainedBytes += size;
    this.makeups.set(record.id, record);
    return copy(record);
  }
  listMakeups(actorId: string, all = false) {
    if (all) this.admin(actorId);
    return copy([...this.makeups.values()].filter((m) => all || m.userId === actorId));
  }
  image(actorId: string, makeupId: string, imageId: string) {
    const record = this.makeups.get(makeupId);
    requireRule(
      record &&
        (record.userId === actorId || this.users.get(actorId)?.role === 'admin') &&
        record.imageIds.includes(imageId),
      404,
      'IMAGE_NOT_FOUND',
      'Image not found',
    );
    const photo = this.images.get(imageId);
    requireRule(photo, 404, 'IMAGE_NOT_FOUND', 'Image not found');
    return photo;
  }
  report(actorId: string, sessionIds: string[]) {
    this.admin(actorId);
    this.settle();
    requireRule(sessionIds.length > 0, 400, 'EMPTY_SELECTION', 'Select sessions');
    const sessions = [...new Set(sessionIds)].map((id) => this.getSession(id));
    const rows = sessions.flatMap((session) =>
      session.participantIds.map((userId) => {
        const attendance = this.getAttendance(session.id, userId);
        const user = this.users.get(userId);
        requireRule(user, 500, 'INVARIANT', 'Missing participant');
        const leaves = [...this.leaves.values()].filter(
          (l) => l.sessionId === session.id && l.userId === userId,
        );
        const leave = this.effectiveLeave(session.id, userId) ?? leaves.at(-1);
        const makeup = [...this.makeups.values()].find(
          (m) => m.sessionId === session.id && m.userId === userId && m.effective,
        );
        return { session, user, attendance, leave, makeup };
      }),
    );
    return copy({ sessions, rows });
  }
}
