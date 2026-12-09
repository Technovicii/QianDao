# Issue #1 implementation checkpoint

## Candidate contents

This branch extends the engineering-foundation proposal without merging it.
It provides workspace manifests, strict TypeScript configuration, Vue 3
student/administrator views, Express REST routes, shared Zod contracts,
in-memory domain state, demo sessions, rotating QR tokens, photo upload and
retrieval, attendance corrections, user promotion, XLSX export and tests.
The original MIT license is unchanged.

## Verification evidence

| Check                                 | Result                                    |
| ------------------------------------- | ----------------------------------------- |
| Node.js availability                  | Node 22.16.0 in the authoring environment |
| npm availability                      | npm 10.9.2                                |
| GitHub Git transport                  | DNS resolution failed                     |
| npm registry access                   | DNS resolution failed                     |
| Dependency installation / lockfile    | Not completed                             |
| Formatter / lint / TypeScript / build | Not executed                              |
| Vitest / Supertest / Playwright       | Authored, not executed                    |
| Real mobile device                    | Not tested                                |

No application tests are reported as passing, failing or skipped; all authored
application tests remain unexecuted. The PR is a draft checkpoint, not a claim
of Issue #1 acceptance.

## Authored coverage

- Domain tests: token rotation and overlap, revocation, reservation accounting,
  and manual leave distinction.
- API tests: T01–T38, T41–T45 are addressed in grouped tests, with additional
  authorization, logout, invalidation, duplicate makeup and export assertions.
  Some cases are partial; notably actual process restart and differing
  participant sets need stronger evidence.
- Browser tests: independent admin/student check-in, leave approval, role
  promotion, report download, and denied-camera feedback (T39).
- T40 camera-track release and full browser makeup evidence workflow need
  dedicated executable coverage; a real mobile camera remains unverified.

## Next acceptance steps

1. Install dependencies on a network-enabled environment; generate and commit
   the lockfile, confirm supported dependency versions and audit findings.
2. Format, lint, type-check, build and run unit/integration/browser tests.
   Correct failures without weakening checks.
3. Complete missing test coverage and extract the remaining explicit adapter
   interfaces required by the contract.
4. Verify all T01–T45 and additional regressions; record pass/fail/skip counts,
   real-device boundary, and exact candidate SHA.
5. Replace provisional npm install in CI with npm ci and obtain passing checks
   from a clean checkout. Mark the PR ready only after the acceptance contract
   is met. Do not close Issue #1 or merge without approval.
