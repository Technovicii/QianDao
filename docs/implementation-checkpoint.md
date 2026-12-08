# Issue #1 implementation checkpoint

## Candidate

- Base revision: `c6454b5`, the head of `feat/silk-interface` (pull request #4),
  which already contains the pull request #2 and #3 changes.
- Verified code revision: `bb050c5` on `chore/acceptance-verification`. This
  document is the follow-up documentation commit on the same branch.
- Scope of this pass: install and verify the existing candidate, repair
  dependency and formatting findings, extract the replaceable adapters the
  contract requires, complete the interface work the visual change left open,
  and close executable test gaps. No business rule, API contract or license
  change was introduced.

## Environment

| Item              | Value                                                                                        |
| ----------------- | -------------------------------------------------------------------------------------------- |
| Operating system  | Windows 11, 10.0.26100                                                                       |
| Node.js           | 24.21.0                                                                                      |
| npm               | 11.19.0                                                                                      |
| TypeScript        | 5.9.3 (server `tsc` and web `vue-tsc`, strict)                                               |
| Runtime libraries | express 5.3.0, zod 4.6.7, multer 2.5.0, exceljs 4.4.0, file-type 21.3.4                      |
| Web               | vue 3.5.47, vite 7.3.8                                                                       |
| Test tooling      | vitest 3.2.7, supertest 7.1.x, @playwright/test 1.65.2, Chromium headless shell 159.0.8154.6 |

## Verification evidence

Executed on 2026-12-09 (Etc/GMT-8) from the repository root after a clean
`node_modules` removal and a lockfile install.

| Command                                        | Result                                                                                                                           |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `npm ci --no-audit --no-fund --ignore-scripts` | Passed; 442 packages installed from the committed lockfile                                                                       |
| `npm run format:check`                         | Passed; all matched files use the configured Prettier style                                                                      |
| `npm run lint`                                 | Passed; no findings                                                                                                              |
| `npm run typecheck`                            | Passed; server `tsc` and web `vue-tsc` with no diagnostics                                                                       |
| `npm run test`                                 | 2 files passed, **24 tests passed, 0 failed, 0 skipped**                                                                         |
| `npm run build`                                | Passed; 7 emitted assets, largest is the lazy Scanner chunk 415.32 kB                                                            |
| `npm audit --omit=dev --audit-level=high`      | Exit 0; 5 moderate advisories, no high or critical                                                                               |
| `npm run test:e2e`                             | **11 tests passed, 0 failed, 0 skipped** (29.9 s)                                                                                |
| `node scripts/check-repository.mjs`            | Passed; 16 Markdown files checked for links, BOM, CRLF and newline                                                               |
| Manual visual review                           | 64 screenshots (4 widths × 2 themes × 8 screens) plus 16 populated-record screenshots; no page errors and no horizontal overflow |

Lifecycle scripts were skipped on this verification host because the confined
shell cannot spawn the esbuild post-install process; esbuild's binary comes from
the committed platform package and worked. CI performs a full `npm ci` on a clean
Ubuntu runner where lifecycle scripts run normally.

## Changes in this pass

- Formatting: the whole repository is Prettier-clean at the configured 100-column
  width, and `package-lock.json` is committed.
- Dependencies and security: zod upgraded from 3.25.76 to 4.6.7 (the 3.x line is
  affected by GHSA-mrhx-c7xc-m3w5), and `exceljs`'s transitive `unzipper` and
  `uuid` overridden to 0.12.5 and 11.1.1. Contracts, tests and the workbook were
  re-verified after the change.
- Server boundaries: `IdentityProvider`, `UserDirectory`, `AttendanceStore`,
  `LeaveStore`, `MakeupStore` and `ImageStorage` interfaces with in-memory
  adapters; `StudyService` coordinates atomic cross-store transitions through
  them and no longer owns any `Map`.
- Request budget: `QIANDAO_RATE_LIMIT` makes the per-address budget configurable
  (default 300/min). The integrated browser suite proved the previous fixed 300
  cap was too low for a single process driving several browser contexts.
- Interface: shared components and layered styles; the administrator correction
  audit trail and per-participant attendance detail are now reachable; leave
  status uses its own label map; routes are lazy-loaded so zxing and qrcode leave
  the initial chunk.
- Tests: browser makeup evidence workflow, camera-track release, polling stop on
  navigation, administrator correction through the interface, and API cases for
  audit listing, evidence invalidation, settlement safety and upload reservation
  release.
- CI: `npm ci` with the committed lockfile, keeping the formatting, lint, type,
  test, build, browser and audit gates.

## Acceptance matrix coverage

The matrix is covered by grouped automated tests rather than one test per row.

| Area                                                                        | Evidence                                                                                                                |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| T01–T03 session authorization and time windows                              | `tests/integration/attendance.test.ts`                                                                                  |
| T04–T12 QR token validation, rotation, revocation, window and participation | `tests/integration/attendance.test.ts`, `apps/server/src/domain/study-service.test.ts`                                  |
| T13–T14, T32 settlement and corrections                                     | `tests/integration/attendance.test.ts`, `tests/e2e/corrections.spec.ts`, `apps/server/src/domain/study-service.test.ts` |
| T15–T22, T38 leave workflow, conflicts and late approval                    | `tests/integration/attendance.test.ts`                                                                                  |
| T23–T29, T43, T45 makeup evidence, ownership, invalidation and budget       | `tests/integration/attendance.test.ts`, `tests/e2e/makeup.spec.ts`                                                      |
| T30–T31, T41 promotion and participation                                    | `tests/integration/attendance.test.ts`, `tests/e2e/workflows.spec.ts`                                                   |
| T33–T35, T42 reporting and XLSX cells                                       | `tests/integration/attendance.test.ts`                                                                                  |
| T36 restart state                                                           | A fresh application instance in `tests/integration/attendance.test.ts`                                                  |
| T37, T38 concurrency                                                        | `tests/integration/attendance.test.ts`                                                                                  |
| T39–T40 camera denial and resource release                                  | `tests/e2e/workflows.spec.ts`, `tests/e2e/resources.spec.ts`                                                            |
| T44 privacy                                                                 | `tests/integration/attendance.test.ts`                                                                                  |
| Interface, themes and responsive layout                                     | `tests/e2e/interface.spec.ts`                                                                                           |

## Verification boundaries

- Real phone camera behaviour, HTTPS deployment and native scanner hand-off were
  not tested. Camera coverage uses a synthetic real `MediaStream` and a denied
  permission path, which Issue #1 §18.4 permits.
- Process restart is simulated by constructing a fresh application instance in
  the same test process.
- Replaceable adapters exist only as in-memory implementations; the atomicity
  obligations a persistent adapter must preserve are documented, not enforced by
  a database transaction.
- Visual review is a manual screenshot inspection at 320, 390, 768 and 1440 CSS
  pixels in both themes; there is no automated pixel-regression baseline.
- Five moderate advisories remain in ExcelJS's `archiver` → `glob` chain. They
  are below the CI severity gate and are not suppressed.

## Decisions recorded

- The six adapter boundaries named by Issue #1 §14.2 are the ones extracted. QR
  token grants live in `AttendanceStore` because revocation is bound to session
  closure and settlement, rather than adding a seventh speculative boundary.
- The rate budget stays 300/min per address by default. Raising it is a
  deployment decision, documented in `docs/api.md` and `.env.example`; the
  Playwright server raises it only for its isolated loopback run.
- Leave requests and attendance records render distinct status labels, because a
  pending leave is 待审批 while a pending attendance record is 待定.

## Next steps

1. Maintainer review and acceptance of the pull request; do not merge without it.
2. Verify browser and native scanning on a real phone over HTTPS.
3. Replace the in-memory adapters with host-backed ones when the mini-program
   integration begins, preserving the documented atomicity per transition.
