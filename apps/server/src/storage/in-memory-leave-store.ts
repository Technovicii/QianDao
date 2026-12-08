import type { LeaveRequest } from '@qiandao/contracts';
import { requireRule } from '../domain/errors.ts';
import type { LeaveStore } from './leave-store.ts';

const copy = <T>(value: T): T => structuredClone(value);

export class InMemoryLeaveStore implements LeaveStore {
  private readonly leaves = new Map<string, LeaveRequest>();

  count() {
    return this.leaves.size;
  }

  find(id: string) {
    const leave = this.leaves.get(id);
    return leave && copy(leave);
  }

  list() {
    return copy([...this.leaves.values()]);
  }

  listByParticipant(sessionId: string, userId: string) {
    return copy(
      [...this.leaves.values()].filter(
        (leave) => leave.sessionId === sessionId && leave.userId === userId,
      ),
    );
  }

  add(leave: LeaveRequest) {
    this.leaves.set(leave.id, copy(leave));
  }

  save(leave: LeaveRequest) {
    requireRule(this.leaves.has(leave.id), 500, 'INVARIANT', 'Leave request not found');
    this.leaves.set(leave.id, copy(leave));
  }
}
