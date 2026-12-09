import type { AttendanceCorrection, AttendanceRecord, StudySession } from '@qiandao/contracts';
import { requireRule } from '../domain/errors.ts';
import type { AttendanceStore, CheckInTokenGrant } from './attendance-store.ts';

const copy = <T>(value: T): T => structuredClone(value);
const key = (sessionId: string, userId: string) => sessionId + ':' + userId;

export class InMemoryAttendanceStore implements AttendanceStore {
  private readonly sessions = new Map<string, StudySession>();
  private readonly attendance = new Map<string, AttendanceRecord>();
  private readonly corrections: AttendanceCorrection[] = [];
  private readonly tokens = new Map<string, CheckInTokenGrant>();
  private readonly latest = new Map<string, string>();

  countSessions() {
    return this.sessions.size;
  }

  createSession(session: StudySession, attendance: AttendanceRecord[]) {
    this.sessions.set(session.id, copy(session));
    for (const record of attendance)
      this.attendance.set(key(record.sessionId, record.userId), copy(record));
  }

  findSession(id: string) {
    const session = this.sessions.get(id);
    return session && copy(session);
  }

  listSessions() {
    return copy([...this.sessions.values()]);
  }

  setCheckInEnabled(id: string, enabled: boolean) {
    const session = this.sessions.get(id);
    if (session) session.checkInEnabled = enabled;
  }

  findAttendance(sessionId: string, userId: string) {
    const record = this.attendance.get(key(sessionId, userId));
    return record && copy(record);
  }

  listAttendanceByUser(userId: string) {
    return copy([...this.attendance.values()].filter((record) => record.userId === userId));
  }

  saveAttendance(record: AttendanceRecord) {
    const recordKey = key(record.sessionId, record.userId);
    requireRule(this.attendance.has(recordKey), 500, 'INVARIANT', 'Attendance record not found');
    this.attendance.set(recordKey, copy(record));
  }

  countCorrections() {
    return this.corrections.length;
  }

  appendCorrection(correction: AttendanceCorrection) {
    this.corrections.push(copy(correction));
  }

  listSessionCorrections(sessionId: string) {
    return copy(this.corrections.filter((record) => record.sessionId === sessionId));
  }

  saveToken(token: string, grant: CheckInTokenGrant) {
    this.tokens.set(token, copy(grant));
    this.latest.set(grant.sessionId, token);
  }

  findToken(token: string) {
    const grant = this.tokens.get(token);
    return grant && copy(grant);
  }

  latestToken(sessionId: string) {
    return this.latest.get(sessionId);
  }

  revokeTokens(sessionId: string) {
    for (const [token, grant] of this.tokens)
      if (grant.sessionId === sessionId) this.tokens.delete(token);
    this.latest.delete(sessionId);
  }

  pruneTokens(now: number) {
    for (const [token, grant] of this.tokens) if (grant.expires <= now) this.tokens.delete(token);
    for (const [sessionId, token] of this.latest)
      if (!this.tokens.has(token)) this.latest.delete(sessionId);
  }
}
