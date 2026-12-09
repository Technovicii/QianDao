import type { MakeupRecord } from '@qiandao/contracts';
import { requireRule } from '../domain/errors.ts';
import type { MakeupStore } from './makeup-store.ts';

const copy = <T>(value: T): T => structuredClone(value);

export class InMemoryMakeupStore implements MakeupStore {
  private readonly makeups = new Map<string, MakeupRecord>();

  count() {
    return this.makeups.size;
  }

  find(id: string) {
    const makeup = this.makeups.get(id);
    return makeup && copy(makeup);
  }

  list() {
    return copy([...this.makeups.values()]);
  }

  listByParticipant(sessionId: string, userId: string) {
    return copy(
      [...this.makeups.values()].filter(
        (makeup) => makeup.sessionId === sessionId && makeup.userId === userId,
      ),
    );
  }

  add(record: MakeupRecord) {
    this.makeups.set(record.id, copy(record));
  }

  save(record: MakeupRecord) {
    requireRule(this.makeups.has(record.id), 500, 'INVARIANT', 'Makeup record not found');
    this.makeups.set(record.id, copy(record));
  }
}
