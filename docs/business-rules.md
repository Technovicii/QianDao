# Business rules

Status: initial invariant index; no business behavior is implemented. Refer to
[Issue #1](https://github.com/Technovicii/QianDao/issues/1) for the full state
transitions, exact eligibility rules and test cases.

| Domain | Invariants |
| --- | --- |
| Identity | Server-resolved identity and role; administration and participation are independent. |
| Session | Snapshot participant identifiers at creation; use server time and validate time windows. |
| Attendance | One record per participant/session; pending is not absent before the session ends. |
| QR check-in | Secure opaque shared tokens, expiration, generation binding and immediate revocation; idempotent check-in preserves the first timestamp. |
| Leave | Pending requests do not establish leave; review is authorized and cannot target the reviewer's own request. |
| Makeup | Effective approved leave and an ended session are required; evidence received is not verified completion or present attendance. |
| Corrections | Require reason and operator; update related effective state atomically without deleting history. |
| Reports | Use settled authoritative data; deduplicate selections, preserve identifiers as text, mark nonparticipants N/A. |
| Photos | Bounded memory, verified format, authorized retrieval, no persistent storage. |

Normal attendance transitions are pending to present after successful check-in,
pending to leave after approval, and pending to absent after settlement.
Administrative corrections and late leave approval follow the full contract.
Preserve effective versus historical leave and makeup decisions.

Use UTC for authoritative timestamps and Asia/Shanghai for display. Inject a
clock for deterministic tests where necessary. Keep this document synchronized
with implementation and test coverage; do not resolve an ambiguous product rule
by silently inventing behavior.
