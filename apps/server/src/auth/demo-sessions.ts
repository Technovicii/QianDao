import { randomBytes } from 'node:crypto';
import type { User } from '@qiandao/contracts';
import { requireRule } from '../domain/errors.ts';
import type { IdentityProvider } from './identity-provider.ts';

/**
 * In-memory demonstration identity adapter.
 *
 * Issues opaque credentials for the identity selector and implements the
 * replaceable IdentityProvider boundary used to resolve the current user.
 */
export class DemoSessions implements IdentityProvider {
  private readonly sessions = new Map<string, { userId: string; expires: number }>();

  constructor(
    private readonly findUser: (id: string) => User | undefined,
    private readonly clock: () => number,
    readonly enabled: boolean,
    private readonly lifetimeMs = 8 * 60 * 60 * 1000,
  ) {}

  private prune() {
    for (const [token, session] of this.sessions)
      if (session.expires <= this.clock()) this.sessions.delete(token);
  }
  login(userId: string, previous?: string) {
    requireRule(this.enabled, 403, 'DEMO_DISABLED', 'Demonstration login disabled');
    requireRule(this.findUser(userId), 404, 'USER_NOT_FOUND', 'User not found');
    this.prune();
    if (previous) this.sessions.delete(previous);
    requireRule(
      this.sessions.size < 10000,
      429,
      'SESSION_LIMIT',
      'Too many authentication sessions',
    );
    const token = randomBytes(32).toString('hex');
    this.sessions.set(token, { userId, expires: this.clock() + this.lifetimeMs });
    return token;
  }
  resolve(token?: string) {
    this.prune();
    const session = token ? this.sessions.get(token) : undefined;
    const user = session && this.findUser(session.userId);
    requireRule(user, 401, 'AUTH_REQUIRED', 'Sign in first');
    return user;
  }
  logout(token?: string) {
    if (token) this.sessions.delete(token);
  }
}
