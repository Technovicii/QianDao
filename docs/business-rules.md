# Business rules

The following are implemented rules with the automated evidence recorded in the
[implementation checkpoint](implementation-checkpoint.md).
Refer to [Issue #1](https://github.com/Technovicii/QianDao/issues/1) for the full
contract.

| Domain      | Invariants                                                                                                    |
| ----------- | ------------------------------------------------------------------------------------------------------------- |
| Identity    | Resolve the role from server state; promotion preserves participation.                                        |
| Session     | Snapshot participant IDs; validate UTC time windows.                                                          |
| Attendance  | One record per participant/session; settle pending to absent after end.                                       |
| QR          | Shared opaque token, time limit, rotation and immediate revocation on closure.                                |
| Leave       | Pending does not change attendance; review cannot target one's own request.                                   |
| Makeup      | Ended session and effective approved leave are required; evidence is not verified completion.                 |
| Corrections | Record operator, reason and before/after states; cancel pending requests and invalidate conflicting evidence. |
| Reports     | Settle before export; deduplicate selections, use text identifiers and N/A for nonparticipants.               |
| Photos      | Authenticated bounded memory upload, file signatures and owner/admin access.                                  |

Normal transitions are pending to present after check-in, pending to leave
after approval, and pending to absent after settlement. Late approval may
convert settled absent attendance to leave if no administrator correction
superseded it. A correction to leave without an effective approved request
does not grant makeup eligibility. Corrections retain historical check-in
timestamps and invalidated evidence. Student submissions cannot override
an administrator decision.

Authoritative times use ISO 8601 UTC. The UI displays Asia/Shanghai and
interprets administrator date inputs in that zone. Clock injection supports
deterministic domain and API tests.
