import { randomBytes } from 'node:crypto';
import { requireRule } from '../domain/errors.ts';
import type { StudyService } from '../domain/study-service.ts';

export class DemoSessions {
  private sessions = new Map<string, { userId: string; expires: number }>();
  constructor(
    private readonly study: StudyService,
    readonly enabled: boolean,
    private readonly lifetimeMs = 8 * 60 * 60 * 1000,
  ) {}
  private prune() {
    for (const [token, session] of this.sessions)
      if (session.expires <= this.study.clock()) this.sessions.delete(token);
  }
  login(userId: string, previous?: string) {
    requireRule(this.enabled, 403, 'DEMO_DISABLED', 'Demonstration login disabled');
    requireRule(this.study.user(userId), 404, 'USER_NOT_FOUND', 'User not found');
    this.prune();
    if (previous) this.sessions.delete(previous);
    requireRule(
      this.sessions.size < 10000,
      429,
      'SESSION_LIMIT',
      'Too many authentication sessions',
    );
    const token = randomBytes(32).toString('hex');
    this.sessions.set(token, { userId, expires: this.study.clock() + this.lifetimeMs });
    return token;
  }
  resolve(token?: string) {
    this.prune();
    const session = token ? this.sessions.get(token) : undefined;
    const user = session && this.study.user(session.userId);
    requireRule(user, 401, 'AUTH_REQUIRED', 'Sign in first');
    return user;
  }
  logout(token?: string) {
    if (token) this.sessions.delete(token);
  }
}
