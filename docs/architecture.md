# Architecture

Status: implementation candidate; not yet runtime-verified.
The authoritative scope is [Issue #1](https://github.com/Technovicii/QianDao/issues/1).

| Location                          | Responsibility                                                                         |
| --------------------------------- | -------------------------------------------------------------------------------------- |
| `apps/web/src/features`           | Student, administrator and scanner views                                               |
| `apps/web/src/api`                | Typed HTTP client and current identity                                                 |
| `apps/server/src/app.ts`          | Express REST routing, request validation, authorization middleware and upload boundary |
| `apps/server/src/domain`          | Single-process authoritative state transitions and memory accounting                   |
| `apps/server/src/auth`            | Opaque temporary demo identity sessions                                                |
| `apps/server/src/modules/reports` | XLSX serialization of a settled report snapshot                                        |
| `packages/contracts/src`          | Shared DTO types and Zod request schemas                                               |
| `tests/integration`               | Express API, resource ownership and workbook tests                                     |
| `tests/e2e`                       | Browser workflow tests                                                                 |

The web client uses HTTP exclusively. It does not authorize business operations.
StudyService keeps private Maps and centralizes synchronous changes spanning
attendance, leave and makeup state. Returned business DTOs are snapshots.
The upload boundary authenticates and checks eligibility before buffering, reserves
transient memory, checks file signatures and revalidates session and eligibility
before committing evidence. Reports are generated from a settled snapshot.

DemoSessions owns temporary authentication credentials. Roles are resolved against
the user directory on every authenticated request. Future host integration must
extract narrow persistent adapters around domain operations without splitting an
atomic transition across independent commits. Explicit individual store and
identity-provider interfaces required by Issue #1 still need refinement; do not
assume the current concrete classes satisfy that entire acceptance requirement.

See [integration guide](integration-guide.md) and [business rules](business-rules.md).
