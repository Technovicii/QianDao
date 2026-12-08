import type { MakeupRecord } from '@qiandao/contracts';

/**
 * Makeup-submission data access, including the image identifiers associated
 * with each submission.
 *
 * Eligibility, uniqueness and evidence invalidation are decided by
 * StudyService; this boundary only persists records.
 */
export interface MakeupStore {
  count(): number;
  find(id: string): MakeupRecord | undefined;
  list(): MakeupRecord[];
  listByParticipant(sessionId: string, userId: string): MakeupRecord[];
  add(record: MakeupRecord): void;
  save(record: MakeupRecord): void;
}
