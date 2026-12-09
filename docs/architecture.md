# Architecture

Status: implementation candidate; current evidence is recorded in the
[implementation checkpoint](implementation-checkpoint.md).
The authoritative scope is [Issue #1](https://github.com/Technovicii/QianDao/issues/1).

| Location                          | Responsibility                                                                                           |
| --------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `apps/web/src/features`           | Student, administrator and scanner route views                                                           |
| `apps/web/src/components`         | Shared presentational components for status, statistics, headings, audit trail and details               |
| `apps/web/src/styles`             | Additional component styles layered on the base design system in `styles.css`                            |
| `apps/web/src/motion`             | Ambient motion application and its tracking helpers                                                      |
| `apps/web/src/api`                | Typed HTTP client, current identity and display labels                                                   |
| `apps/server/src/app.ts`          | Express REST routing, request validation, authorization middleware, upload boundary and composition root |
| `apps/server/src/domain`          | Single-process authoritative state transitions                                                           |
| `apps/server/src/auth`            | Identity-provider contract and opaque temporary demo sessions                                            |
| `apps/server/src/storage`         | Replaceable data-access boundaries and their in-memory adapters                                          |
| `apps/server/src/modules/reports` | XLSX serialization of a settled report snapshot                                                          |
| `packages/contracts/src`          | Shared DTO types and Zod request schemas                                                                 |
| `tests/integration`               | Express API, resource ownership, audit and workbook tests                                                |
| `tests/e2e`                       | Browser workflow, resource-cleanup, visual-surface and interface tests                                   |

The web client uses HTTP exclusively. It does not authorize business operations.

## Replaceable boundaries

`apps/server/src/auth` and `apps/server/src/storage` define the adapters a host
integration replaces. Only in-memory implementations exist today.

- `IdentityProvider` (`auth/identity-provider.ts`) resolves the current user from
  an opaque credential and fails closed. `DemoSessions` implements it; the demo
  issuance endpoints stay at the composition root and are not production
  authentication.
- `UserDirectory` owns users, authoritative roles and the participant snapshot;
  promoting a student never changes participation or historical records.
- `AttendanceStore` owns sessions, exactly one attendance record per
  session/participant pair, correction history, settlement writes and the
  session-bound rotating QR token grants.
- `LeaveStore` and `MakeupStore` own their records and the effective/historical
  flags; the decision rules themselves stay in the domain service.
- `ImageStorage` owns transient upload reservations, the retained-byte budget and
  image lookup; ownership authorization stays in `StudyService`.

`StudyService` composes those boundaries and remains the only coordinator of
cross-store transitions: check-in (attendance plus pending-leave cancellation),
leave approval (attendance plus leave), correction (audit trail, attendance and
evidence invalidation), settlement (session state, tokens and pending attendance)
and makeup submission (retained images plus record). Each transition validates
every invariant through adapter reads before issuing synchronous writes, so the
in-memory adapters cannot interleave; a replacement adapter set must preserve the
same atomicity per transition. No adapter exposes a mutable collection to another
module or to callers.

The upload boundary authenticates and checks eligibility before buffering,
reserves transient memory, checks file signatures and revalidates session and
eligibility before committing evidence. Reports are generated from a settled
snapshot.

See [integration guide](integration-guide.md) and [business rules](business-rules.md).
