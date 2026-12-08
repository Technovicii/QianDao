import type { User } from '@qiandao/contracts';
import type { UserDirectory } from './user-directory.ts';

const copy = <T>(value: T): T => structuredClone(value);

/**
 * Seeds the fictional demonstration identities required at process start: one
 * administrator and five ordinary students who participate in study sessions.
 */
export class InMemoryUserDirectory implements UserDirectory {
  private readonly users = new Map<string, User>();
  private readonly participants = new Set<string>();

  constructor() {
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

  find(id: string) {
    const user = this.users.get(id);
    return user && copy(user);
  }

  list() {
    return copy([...this.users.values()]);
  }

  participantIds() {
    return [...this.participants];
  }

  updateRole(id: string, role: User['role']) {
    const user = this.users.get(id);
    if (!user) return undefined;
    user.role = role;
    return copy(user);
  }
}
