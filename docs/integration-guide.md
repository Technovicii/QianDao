# Integration guide

Host integration is out of scope. The standalone Vue UI is not a required
dependency of the eventual mini-program.

| Current owner                            | Future replacement obligation                                                         |
| ---------------------------------------- | ------------------------------------------------------------------------------------- |
| DemoSessions                             | Resolve a real host-authenticated user; remove the demo selector and cookie issuance. |
| StudyService user directory              | Map stable host IDs, authoritative roles and participation separately.                |
| StudyService session and attendance Maps | Persist participant snapshots, uniqueness, settlement and corrections.                |
| StudyService leave and makeup Maps       | Preserve effective versus historical decisions and atomic transitions.                |
| StudyService photo storage               | Use authorized host storage; preserve content validation, limits and evidence access. |
| REST API                                 | Preserve DTOs, errors, resource ownership and versioned routes.                       |
| Vue views                                | Native mini-program navigation, QR scanning and image upload.                         |

The current service owns concrete Maps; extract narrow replaceable interfaces
before integrating persistent host infrastructure. Do not expose mutable
collections or move authorization into the client.

For QR check-in, scan the payload as text, validate its origin/path/fragment,
then POST the token to the documented session check-in endpoint using the
host-authenticated session. For makeup evidence, use the platform's multipart
upload support to send one to three photos to the selected session endpoint;
never derive eligibility from UI state alone. If a platform cannot send all
files in one request, design an authenticated bounded staging protocol rather
than bypassing the atomic submission contract.

Future adapters must guarantee one attendance record per session/participant,
atomic leave and attendance changes, current-role checks, and preservation of
historical evidence. See [architecture](architecture.md) and [API conventions](api.md).
