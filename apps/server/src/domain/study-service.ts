import { randomBytes, randomUUID } from 'node:crypto';
import type {
  AttendanceCorrection,
  AttendanceStatus,
  LeaveRequest,
  MakeupRecord,
  SessionInput,
  StudySession,
} from '@qiandao/contracts';
import { requireRule } from './errors.ts';
import type { AttendanceStore } from '../storage/attendance-store.ts';
import { InMemoryAttendanceStore } from '../storage/in-memory-attendance-store.ts';
import { InMemoryImageStorage } from '../storage/in-memory-image-storage.ts';
import { InMemoryLeaveStore } from '../storage/in-memory-leave-store.ts';
import { InMemoryMakeupStore } from '../storage/in-memory-makeup-store.ts';
import { InMemoryUserDirectory } from '../storage/in-memory-user-directory.ts';
import type { ImageStorage, Photo } from '../storage/image-storage.ts';
import type { LeaveStore } from '../storage/leave-store.ts';
import type { MakeupStore } from '../storage/makeup-store.ts';
import type { UserDirectory } from '../storage/user-directory.ts';

export type { Photo, StoredPhoto } from '../storage/image-storage.ts';

const copy = <T>(value: T): T => structuredClone(value);
const key = (sessionId: string, userId: string) => sessionId + ':' + userId;

export type StudyStores = {
  users: UserDirectory;
  attendance: AttendanceStore;
  leave: LeaveStore;
  makeup: MakeupStore;
  images: ImageStorage;
};

export type StudyOptions = {
  clock?: () => number;
  rotationMs?: number;
  tokenLifetimeMs?: number;
  /** Retained-image budget for the default in-memory image adapter. */
  imageBudget?: number;
  /** Replaceable adapters; every unspecified boundary uses an in-memory adapter. */
  stores?: Partial<StudyStores>;
};

/**
 * Single coordinator of atomic cross-store transitions.
 *
 * Every read and write goes through a narrow adapter. Each transition validates
 * all invariants through adapter reads first and only then issues synchronous,
 * non-awaiting adapter writes, so the single-process in-memory adapters cannot
 * interleave. Cross-store transitions are check-in (attendance plus pending-leave
 * cancellation), leave approval (attendance plus leave), correction (correction
 * history, attendance, leave and makeup invalidation), settlement (session,
 * token and attendance), and makeup submission (retained images plus makeup
 * record). A replacement adapter set must apply each such group atomically.
 */
export class StudyService {
  readonly clock: () => number;
  readonly rotationMs: number;
  readonly tokenLifetimeMs: number;
  readonly imageBudget: number;
  private readonly users: UserDirectory;
  private readonly attendance: AttendanceStore;
  private readonly leave: LeaveStore;
  private readonly makeup: MakeupStore;
  private readonly images: ImageStorage;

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
    this.users = options.stores?.users ?? new InMemoryUserDirectory();
    this.attendance = options.stores?.attendance ?? new InMemoryAttendanceStore();
    this.leave = options.stores?.leave ?? new InMemoryLeaveStore();
    this.makeup = options.stores?.makeup ?? new InMemoryMakeupStore();
    this.images = options.stores?.images ?? new InMemoryImageStorage(this.imageBudget);
  }

  private now() {
    return new Date(this.clock()).toISOString();
  }
  user(id: string) {
    const user = this.users.find(id);
    return user && copy(user);
  }
  demoUsers() {
    return copy(this.users.list());
  }
  admin(actorId: string) {
    requireRule(
      this.users.find(actorId)?.role === 'admin',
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
    requireRule(this.users.find(targetId), 404, 'USER_NOT_FOUND', 'User not found');
    const user = this.users.updateRole(targetId, 'admin');
    requireRule(user, 500, 'INVARIANT', 'User not found after promotion');
    return copy(user);
  }
  private getSession(id: string) {
    const session = this.attendance.findSession(id);
    requireRule(session, 404, 'SESSION_NOT_FOUND', 'Session not found');
    return session;
  }
  private getAttendance(sessionId: string, userId: string) {
    const record = this.attendance.findAttendance(sessionId, userId);
    requireRule(record, 403, 'NOT_PARTICIPANT', 'Not a session participant');
    return record;
  }
  private pruneTokens() {
    this.attendance.pruneTokens(this.clock());
  }
  private revoke(sessionId: string) {
    this.attendance.revokeTokens(sessionId);
  }
  settle() {
    const now = this.clock();
    this.pruneTokens();
    for (const session of this.attendance.listSessions()) {
      if (session.checkInEnabled && now >= Date.parse(session.checkInEndAt)) {
        this.attendance.setCheckInEnabled(session.id, false);
        this.revoke(session.id);
      }
      if (now >= Date.parse(session.endAt)) {
        for (const userId of session.participantIds) {
          const record = this.getAttendance(session.id, userId);
          if (record.status === 'pending') {
            record.status = 'absent';
            record.updatedAt = this.now();
            this.attendance.saveAttendance(record);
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
    requireRule(
      this.attendance.countSessions() < 1000,
      409,
      'SESSION_LIMIT',
      'Session limit reached',
    );
    const session: StudySession = {
      ...input,
      startAt: new Date(start).toISOString(),
      endAt: new Date(end).toISOString(),
      checkInStartAt: new Date(open).toISOString(),
      checkInEndAt: new Date(close).toISOString(),
      id: randomUUID(),
      createdBy: actorId,
      createdAt: this.now(),
      participantIds: this.users.participantIds(),
      checkInEnabled: false,
    };
    const attendance = session.participantIds.map((userId) => ({
      id: randomUUID(),
      sessionId: session.id,
      userId,
      status: 'pending' as const,
      updatedAt: this.now(),
    }));
    this.attendance.createSession(session, attendance);
    this.settle();
    return copy(session);
  }
  listSessions() {
    this.settle();
    return copy(this.attendance.listSessions());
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
    this.attendance.setCheckInEnabled(id, enabled);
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
    let token = this.attendance.latestToken(id);
    let data = token ? this.attendance.findToken(token) : undefined;
    if (!token || !data || now >= data.issued + this.rotationMs) {
      token = randomBytes(32).toString('hex');
      data = {
        sessionId: id,
        issued: now,
        expires: Math.min(now + this.tokenLifetimeMs, Date.parse(session.checkInEndAt)),
      };
      this.attendance.saveToken(token, data);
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
    const data = this.attendance.findToken(token);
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
    this.attendance.saveAttendance(record);
    this.cancelPending(id, actorId);
    return copy(record);
  }
  myAttendance(actorId: string) {
    this.settle();
    return copy(this.attendance.listAttendanceByUser(actorId));
  }
  sessionAttendance(actorId: string, id: string) {
    this.admin(actorId);
    this.settle();
    return copy(this.getSession(id).participantIds.map((userId) => this.getAttendance(id, userId)));
  }
  sessionCorrections(actorId: string, id: string) {
    this.admin(actorId);
    this.getSession(id);
    return copy(this.attendance.listSessionCorrections(id));
  }
  private cancelPending(sessionId: string, userId: string) {
    for (const leave of this.leave.listByParticipant(sessionId, userId)) {
      if (leave.status === 'pending') {
        leave.status = 'cancelled';
        this.leave.save(leave);
      }
    }
  }
  private effectiveLeave(sessionId: string, userId: string) {
    return this.leave
      .listByParticipant(sessionId, userId)
      .find((l) => l.status === 'approved' && l.effective);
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
      this.attendance.countCorrections() < 20000,
      409,
      'CORRECTION_LIMIT',
      'Correction history limit reached',
    );
    const correction: AttendanceCorrection = {
      id: randomUUID(),
      sessionId,
      userId,
      operatorId: actorId,
      previousStatus: record.status,
      newStatus: status,
      reason,
      createdAt: this.now(),
    };
    this.attendance.appendCorrection(correction);
    if (status !== 'leave') {
      const leave = this.effectiveLeave(sessionId, userId);
      if (leave) {
        leave.effective = false;
        this.leave.save(leave);
      }
      for (const makeup of this.makeup.listByParticipant(sessionId, userId)) {
        makeup.effective = false;
        this.makeup.save(makeup);
      }
    }
    this.cancelPending(sessionId, userId);
    record.status = status;
    record.updatedBy = actorId;
    record.updatedAt = this.now();
    this.attendance.saveAttendance(record);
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
      !this.leave
        .listByParticipant(sessionId, actorId)
        .some((l) => l.status === 'pending' || l.effective),
      409,
      'LEAVE_EXISTS',
      'An active leave request exists',
    );
    requireRule(this.leave.count() < 10000, 409, 'LEAVE_LIMIT', 'Leave history limit reached');
    const leave: LeaveRequest = {
      id: randomUUID(),
      sessionId,
      userId: actorId,
      reason,
      status: 'pending',
      effective: false,
      submittedAt: this.now(),
    };
    this.leave.add(leave);
    return copy(leave);
  }
  listLeaves(actorId: string, all = false) {
    if (all) this.admin(actorId);
    this.settle();
    return copy(this.leave.list().filter((l) => all || l.userId === actorId));
  }
  review(actorId: string, id: string, decision: 'approved' | 'rejected', comment?: string) {
    this.admin(actorId);
    this.settle();
    const leave = this.leave.find(id);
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
      this.attendance.saveAttendance(record);
      leave.effective = true;
    } else requireRule(comment?.trim(), 400, 'REJECTION_REASON', 'Rejection reason required');
    leave.status = decision;
    leave.reviewedAt = this.now();
    leave.reviewedBy = actorId;
    leave.reviewComment = comment;
    this.leave.save(leave);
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
      !this.makeup.listByParticipant(sessionId, actorId).some((m) => m.effective),
      409,
      'MAKEUP_EXISTS',
      'Makeup evidence already submitted',
    );
    return leave;
  }
  reserveUpload(bytes: number) {
    return this.images.reserve(bytes);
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
    requireRule(this.makeup.count() < 10000, 409, 'MAKEUP_LIMIT', 'Makeup history limit reached');
    const images = this.images.retain(photos);
    const record: MakeupRecord = {
      id: randomUUID(),
      sessionId,
      userId: actorId,
      imageIds: images.map((image) => image.id),
      submittedAt: this.now(),
      effective: true,
      leaveId: leave.id,
    };
    this.makeup.add(record);
    return copy(record);
  }
  listMakeups(actorId: string, all = false) {
    if (all) this.admin(actorId);
    return copy(this.makeup.list().filter((m) => all || m.userId === actorId));
  }
  image(actorId: string, makeupId: string, imageId: string) {
    const record = this.makeup.find(makeupId);
    requireRule(
      record &&
        (record.userId === actorId || this.users.find(actorId)?.role === 'admin') &&
        record.imageIds.includes(imageId),
      404,
      'IMAGE_NOT_FOUND',
      'Image not found',
    );
    const photo = this.images.find(imageId);
    requireRule(photo, 404, 'IMAGE_NOT_FOUND', 'Image not found');
    return photo;
  }
  report(actorId: string, sessionIds: string[]) {
    this.admin(actorId);
    this.settle();
    requireRule(sessionIds.length > 0, 400, 'EMPTY_SELECTION', 'Select sessions');
    const sessions = [...new Set(sessionIds)].map((id) => this.getSession(id));
    const leavesByParticipant = new Map<string, LeaveRequest[]>();
    for (const leave of this.leave.list()) {
      const participantKey = key(leave.sessionId, leave.userId);
      leavesByParticipant.set(participantKey, [
        ...(leavesByParticipant.get(participantKey) ?? []),
        leave,
      ]);
    }
    const effectiveMakeups = new Map<string, MakeupRecord>();
    for (const makeup of this.makeup.list())
      if (makeup.effective) effectiveMakeups.set(key(makeup.sessionId, makeup.userId), makeup);
    const rows = sessions.flatMap((session) =>
      session.participantIds.map((userId) => {
        const attendance = this.getAttendance(session.id, userId);
        const user = this.users.find(userId);
        requireRule(user, 500, 'INVARIANT', 'Missing participant');
        const participantLeaves = leavesByParticipant.get(key(session.id, userId)) ?? [];
        const leave =
          participantLeaves.find((l) => l.status === 'approved' && l.effective) ??
          participantLeaves.at(-1);
        const makeup = effectiveMakeups.get(key(session.id, userId));
        return { session, user, attendance, leave, makeup };
      }),
    );
    return copy({ sessions, rows });
  }
}
