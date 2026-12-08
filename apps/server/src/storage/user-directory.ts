import type { User } from '@qiandao/contracts';

/**
 * Authoritative user information, roles and study participation.
 *
 * Reads return defensive copies so no caller holds a live record. Participation
 * is independent from the role: promoting a student must keep their
 * participation obligations and historical attendance untouched.
 */
export interface UserDirectory {
  find(id: string): User | undefined;
  list(): User[];
  participantIds(): string[];
  updateRole(id: string, role: User['role']): User | undefined;
}
