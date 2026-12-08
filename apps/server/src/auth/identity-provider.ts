import type { User } from '@qiandao/contracts';

/**
 * Resolves the current authenticated user from an opaque credential.
 *
 * Issuing and revoking demonstration credentials is an adapter concern and stays
 * outside this boundary; a host integration replaces the adapter with one that
 * maps the host's credential to a user directory record.
 *
 * Implementations must fail closed with `AUTH_REQUIRED` (401) when the
 * credential is missing, unknown or expired.
 */
export interface IdentityProvider {
  resolve(credential: string | undefined): User;
}
