# Integration guide

Status: intended integration boundaries; host integration is outside Issue #1.

QianDao should be independently runnable and must not assume a particular
technology stack in the host mini-program.

| Replaceable boundary | Future integration obligation |
| --- | --- |
| Identity provider | Resolve the authenticated host user securely; remove demo identity selection. |
| User directory | Map stable user identifiers and authoritative administrator roles. |
| Attendance and leave stores | Preserve participant snapshots, uniqueness, settlement and atomic transitions. |
| Makeup and image storage | Preserve ownership, effective eligibility, history and resource limits. |
| REST API | Preserve versioned contracts, error semantics and authorization. |
| Client interface | Use native mini-program QR scanning, upload and navigation if appropriate. |

Do not implement speculative host adapters or persistent databases now.
Document concrete adapter interfaces and request examples when implemented.
The future integration must independently verify identity, authorization,
transactional guarantees, privacy and deployment security. It must not depend on
embedding the Vue application. See [architecture](architecture.md) and
[API conventions](api.md).
