import type { AttendanceCorrection, AttendanceRecord, StudySession } from '@qiandao/contracts';

export type CheckInTokenGrant = { sessionId: string; issued: number; expires: number };

/**
 * Study-session and attendance data access, including the short-lived grants
 * that bind rotating QR tokens to one session and check-in generation.
 *
 * Session creation commits the participant snapshot together with exactly one
 * pending attendance record per participant as a single operation. Reads return
 * defensive copies; attendance writes replace a complete record snapshot.
 *
 * A replacement adapter must keep one record per session/participant and must
 * apply the session-plus-records creation atomically.
 */
export interface AttendanceStore {
  countSessions(): number;
  createSession(session: StudySession, attendance: AttendanceRecord[]): void;
  findSession(id: string): StudySession | undefined;
  listSessions(): StudySession[];
  setCheckInEnabled(id: string, enabled: boolean): void;

  findAttendance(sessionId: string, userId: string): AttendanceRecord | undefined;
  listAttendanceByUser(userId: string): AttendanceRecord[];
  saveAttendance(record: AttendanceRecord): void;

  countCorrections(): number;
  appendCorrection(correction: AttendanceCorrection): void;
  listSessionCorrections(sessionId: string): AttendanceCorrection[];

  saveToken(token: string, grant: CheckInTokenGrant): void;
  findToken(token: string): CheckInTokenGrant | undefined;
  latestToken(sessionId: string): string | undefined;
  revokeTokens(sessionId: string): void;
  pruneTokens(now: number): void;
}
