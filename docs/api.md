# API conventions

All routes are relative to `/api/v1`. JSON success uses
`{ "data": ..., "error": null }`; failure uses
`{ "data": null, "error": { "code": "...", "message": "..." } }`.
Photos and XLSX reports are binary exceptions. All mutations require
`X-QianDao-Request: 1` and reject a conflicting browser Origin.
The opaque HttpOnly cookie identifies the actor; never submit a role or actor ID
to impersonate a user. The demo selector is a separate, explicitly enabled
authentication mechanism.

| Method and path                        | Input                                               | Result / authorization                                     |
| -------------------------------------- | --------------------------------------------------- | ---------------------------------------------------------- |
| GET /auth/demo-users                   | None                                                | Fictional identity list, demo only                         |
| POST /auth/demo-login                  | userId                                              | User and session cookie, demo only                         |
| POST /auth/logout                      | None                                                | Invalidate session and clear cookie                        |
| GET /auth/me                           | None                                                | Current authenticated user                                 |
| GET /sessions                          | None                                                | StudySession list, authenticated                           |
| POST /sessions                         | title, startAt, endAt, checkInStartAt, checkInEndAt | StudySession, admin                                        |
| GET /sessions/:id                      | None                                                | StudySession, authenticated                                |
| POST /sessions/:id/check-in/open       | None                                                | StudySession, admin                                        |
| POST /sessions/:id/check-in/close      | None                                                | StudySession, admin                                        |
| GET /sessions/:id/check-in/token       | None                                                | token, expiresAt, rotateAt, serverNow, publicOrigin; admin |
| POST /sessions/:id/check-in            | token                                               | AttendanceRecord, eligible participant                     |
| GET /attendance/me                     | None                                                | Own AttendanceRecord list                                  |
| GET /sessions/:id/attendance           | None                                                | Participant attendance, admin                              |
| GET /sessions/:id/corrections          | None                                                | Correction audit records, admin                            |
| PATCH /sessions/:id/attendance/:userId | status, reason                                      | AttendanceRecord, admin other-user only                    |
| POST /leave-requests                   | sessionId, reason                                   | LeaveRequest, eligible participant                         |
| GET /leave-requests/me                 | None                                                | Own leave requests                                         |
| GET /leave-requests                    | None                                                | All leave requests, admin                                  |
| POST /leave-requests/:id/review        | decision, comment                                   | LeaveRequest, admin excluding own requests                 |
| POST /makeups?sessionId=UUID           | multipart photos (1–3)                              | MakeupRecord, eligible owner                               |
| GET /makeups/me                        | None                                                | Own makeup records                                         |
| GET /makeups                           | None                                                | All makeup records, admin                                  |
| GET /makeups/:id/images/:imageId       | None                                                | Binary image, owner or admin                               |
| GET /users                             | None                                                | User list, admin                                           |
| PATCH /users/:id/role                  | role = admin                                        | User, admin other-user only                                |
| POST /reports/export                   | sessionIds                                          | Binary XLSX, admin                                         |

Identifiers for sessions, leave records and makeup records are UUIDs.
User identifiers are bounded strings. Date inputs are ISO 8601 strings.
The shared schemas in `packages/contracts/src/index.ts` define field
validation and reject unknown request fields. Correction and leave reasons
are bounded to 500 characters. Rejection requires a reason. Image uploads
require a bounded Content-Length, JPEG/PNG/WebP signatures and eligible
ended sessions. Additional fields are not accepted in multipart requests.

Status conventions: 200 success, 201 created, 400 invalid input, 401 expired or
missing authentication, 403 forbidden or CSRF, 404 not found (including concealed
photos), 409 conflicting state, 413 size or memory limit, 415 unsupported photo,
429 rate/concurrency limit, 500 unexpected failure. Stable codes include
AUTH_REQUIRED, FORBIDDEN, CSRF, INVALID_INPUT, CHECK_IN_CLOSED,
QR_TOKEN_INVALID, NOT_PARTICIPANT, ATTENDANCE_CONFLICT, LEAVE_EXISTS,
LEAVE_PROCESSED, MAKEUP_INELIGIBLE, MAKEUP_EXISTS, IMAGE_FORMAT,
IMAGE_BUDGET and RATE_LIMIT. Do not parse error message prose.

The request budget is per client address: `QIANDAO_RATE_LIMIT` sets requests per
minute per address (default 300). Raise it when many devices share one address,
such as a classroom NAT; the isolated Playwright server raises it because every
browser context uses the loopback address.

QR payload: the public origin followed by `/check-in#session=UUID&token=TOKEN`.
The client parses the fragment and submits a POST; opening a link is not
itself attendance. Tokens, photos and all API responses are non-cacheable.
