# Build and test

## Current executable check

From a clean checkout with Node.js 24:

```sh
node scripts/check-repository.mjs
```

This checks the required foundation documents, text conventions and local
Markdown link targets in first-party Markdown. It is not a Markdown parser,
anchor checker, external-link checker or application test. The repository
workflow also checks Git diff whitespace on PRs.

## Application initialization requirements

Issue #1 requires Node.js 24 LTS (or a justified compatible LTS), npm Workspaces,
a committed lockfile, strict TypeScript, ESLint, Prettier, Vitest, Supertest and
Playwright. Use stable compatible dependencies and verify the actual APIs.

The following commands are required in the completed workspace, but are not
available at the foundation revision:

```sh
npm ci
npm run dev
npm run build
npm run start
npm run lint
npm run format:check
npm run typecheck
npm run test
npm run test:e2e
```

The application initialization change must add executable root scripts,
dependency manifests and lockfile, an example environment configuration without
secrets, and clean-checkout CI for formatting, lint, types, unit and API tests,
production build and Playwright end-to-end tests. Install browser dependencies
in CI. Do not add success-only placeholder scripts or skip missing checks to
make a workflow green.

## Validation matrix

| Change | Applicable evidence |
| --- | --- |
| Documentation | Repository check, semantic review, links and Git whitespace |
| Code or contracts | Format, lint, typecheck, affected tests and build |
| Authorization and state | Positive and negative API tests, concurrent mutations and state invariants |
| QR and time | Controlled clock, expiry, revocation, duplicate and independent users |
| Photo uploads | Ownership, signature, request limits, concurrency and memory accounting |
| Reports | Parse actual XLSX and assert worksheet/cell contents and counts |
| UI | Browser flows, independent contexts, error states and resource cleanup |
| Integrated candidate | All required CI checks and Issue #1 acceptance matrix |

Keep unit tests near their owner; use Supertest for the actual Express app and
Playwright for cross-user browser behavior. Use deterministic clocks and
isolated fictional fixtures, not real student records or timing sleeps.
Simulated camera tests are not real-device verification.

Track T01–T45 and all additional regression requirements in
[Issue #1](https://github.com/Technovicii/QianDao/issues/1). Map cases to actual
test selectors and report pass, fail, skip and not-run counts. Never report a
test as passed merely because its intended coverage is documented.

## Review evidence

Record base/candidate revision, environment, exact commands, outcomes and CI
links in the PR. Use targeted checks during development and matching integrated
CI for final verification. If the candidate changes, re-evaluate affected
evidence. Review dependency security and license findings before delivery.
