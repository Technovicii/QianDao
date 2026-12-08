# Architecture

Status: target architecture, not implemented. The authoritative scope and
acceptance contract is [Issue #1](https://github.com/Technovicii/QianDao/issues/1).

## Target layout

| Location | Responsibility |
| --- | --- |
| `apps/web` | Vue 3, Vite, routing, feature UI, camera and QR rendering, API client |
| `apps/server` | Express 5 REST API, authentication, business rules and authoritative state |
| `packages/contracts` | Shared TypeScript types, DTOs and applicable Zod schemas |
| `tests/integration` | Actual server API and cross-module behavior |
| `tests/e2e` | Browser workflows with independent user contexts |
| `docs` | Architecture, contracts, engineering rules and limitations |

Use npm Workspaces and strict TypeScript. Create directories when they have a
real owner and content, not as empty placeholders. The frontend and backend
depend on shared contracts; contracts must not import either application.
The web app communicates with the server only through the documented REST API.

## Server ownership

Organize code by domain: sessions, attendance, leave, makeup, users and reports.
Keep authentication, storage, configuration and HTTP middleware separate from
business decisions. Routes validate inputs and resolve actor identity, then
invoke authoritative business operations. Related state transitions belong
together, even when they span multiple domain modules.

Storage and identity providers have narrow, replaceable interfaces. Do not
expose mutable internal Maps across unrelated modules. Keep the implementation
single-process and in memory. A future persistent adapter must preserve the
same atomicity and authorization contracts.

## Web ownership

Keep feature-specific views and components with their feature; shared UI,
routing, API and styles have separate owners. Use a typed API client, native
Vue reactivity and centralized CSS design tokens. Release scanner and polling
resources on navigation. Frontend checks improve usability but do not authorize.

## Architectural evolution

Avoid premature microservices, dependency-injection frameworks, generic storage
hierarchies and speculative database adapters. Document significant boundary
or contract changes with the problem, alternatives, decision, consequences and
verification. Keep this map synchronized with actual implementation as it grows.
See [integration guide](integration-guide.md) and [business rules](business-rules.md).
