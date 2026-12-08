# Integration guide

Host integration is out of scope for this phase. The standalone Vue UI is not a
required dependency of the eventual mini-program; the REST API and the server
business rules are the reusable seam.

| Current owner                                 | Future replacement obligation                                                              |
| --------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `DemoSessions` (`IdentityProvider`)           | Resolve a real host-authenticated user; remove the demo selector and cookie issuance.      |
| `UserDirectory` / `InMemoryUserDirectory`     | Map stable host IDs, authoritative roles and participation separately.                     |
| `AttendanceStore` / `InMemoryAttendanceStore` | Persist participant snapshots, uniqueness, settlement, corrections and token grants.       |
| `LeaveStore` / `MakeupStore`                  | Preserve effective versus historical decisions and atomic transitions.                     |
| `ImageStorage` / `InMemoryImageStorage`       | Use authorized host storage; preserve content validation, limits and evidence access.      |
| `StudyService`                                | Keep coordinating the same atomic transitions; do not split one transition across commits. |
| REST API                                      | Preserve DTOs, error codes, resource ownership and the versioned `/api/v1` prefix.         |
| Vue views                                     | Native mini-program navigation, QR scanning and image upload.                              |

Adapters are injected through `StudyOptions.stores` (`apps/server/src/domain/study-service.ts`).
Every unspecified boundary falls back to its in-memory adapter, and
`ImageStorage` owns its own capacity policy when replaced. Injecting a persistent
adapter must not change HTTP contracts, authorization decisions or error codes.

Per-transition atomicity is a contract on the replacement adapter set: check-in
(attendance plus pending-leave cancellation), leave approval (attendance plus
leave), correction (audit trail, attendance and evidence invalidation),
settlement (session state, tokens and pending attendance) and makeup submission
(retained images plus record) must each commit as one unit. Ownership
authorization stays in `StudyService`, never in the adapter.

For QR check-in, scan the payload as text, validate its origin/path/fragment,
then POST the token to the documented session check-in endpoint using the
host-authenticated session. For makeup evidence, use the platform's multipart
upload support to send one to three photos to the selected session endpoint;
never derive eligibility from UI state alone. If a platform cannot send all
files in one request, design an authenticated bounded staging protocol rather
than bypassing the atomic submission contract.

Future adapters must guarantee one attendance record per session/participant,
atomic leave and attendance changes, current-role checks on every request, and
preservation of historical evidence. See [architecture](architecture.md) and
[API conventions](api.md).
