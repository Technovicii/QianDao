import type { LeaveRequest } from '@qiandao/contracts';

/**
 * Leave-request data access.
 *
 * Review decisions and cancellations are decided by StudyService; this boundary
 * only persists snapshots and preserves their insertion order so historical
 * decisions remain listable next to the current effective request.
 */
export interface LeaveStore {
  count(): number;
  find(id: string): LeaveRequest | undefined;
  list(): LeaveRequest[];
  listByParticipant(sessionId: string, userId: string): LeaveRequest[];
  add(leave: LeaveRequest): void;
  save(leave: LeaveRequest): void;
}
