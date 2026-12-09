# Issue #1 implementation checkpoint

## Candidate

- Integration base: `c2e550d`, the upstream `main` merge of pull request #4
  (`feat/silk-interface`), which already contains the pull request #2 and #3
  changes plus the upstream motion/projection refinement.
- Our work continued from `c6454b5` (the pull request #4 head at the time) and was
  merged onto `c2e550d`, so this branch is a strict superset of upstream `main`.
- Verified code revision: `ed552f9` on `feat/acceptance-hardening`
  (`a8de643` build config, `95216e2` adapters, `63b1623` interface integration,
  `ed552f9` tests). This document is the follow-up documentation commit on the
  same branch.
- A pre-merge snapshot of the earlier standalone line is preserved on
  `backup/acceptance-verification` for reference; it is not intended for review.

## What this branch adds on top of upstream main

| Area                    | Addition                                                                                                                                                                                                                     |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Server boundaries       | `IdentityProvider`, `UserDirectory`, `AttendanceStore`, `LeaveStore`, `MakeupStore`, `ImageStorage` contracts with in-memory adapters; `StudyService` owns no `Map` and keeps every atomic transition                        |
| Request budget          | `QIANDAO_RATE_LIMIT` (default 300/min per address) instead of a hardcoded 300                                                                                                                                                |
| Administrator interface | Correction audit trail from `GET /sessions/:id/corrections` (newest first, operator, before→after status, reason, Asia/Shanghai time) and per-participant attendance detail with that participant's correction history       |
| Shared interface        | Components directory, leave-specific status labels (`待审批` for a pending leave while attendance stays `待定`), lazy route bundles                                                                                          |
| Tests                   | Browser makeup evidence workflow, camera-track release, polling stop on navigation, administrator correction flow, plus API cases for audit listing, evidence invalidation, settlement safety and upload reservation release |
| Documentation           | Adapter boundaries in the architecture and integration guide, rewritten limitations, evidence here, and a Chinese usage/evolution guide                                                                                      |

Upstream's own additions (`motion` subsystem, classroom projection dialog, grouped
time fieldsets, live QR metrics, screenshot batches, batched browser runner,
artifact upload) are preserved unchanged.

## Conflict resolutions during integration

Six web files and the remaining payload conflicted because both lines reformatted
the same sources while adding different features. Neither feature set was dropped:

- `Admin.vue` carries both the upstream projection dialog, grouped fieldsets,
  `.qr-metrics` (已到 / 应到), `.qr-attendance-track` and `.session-switch` state,
  and this branch's 更正审计 section, 更正审计记录 list, 查看详情/考勤详情 detail
  panel and leave labels.
- One literal collision mattered: both `.qr-meta` and `.qr-metrics` rendered
  `1/5 已到`, which breaks a strict-mode browser locator. The metrics element keeps
  the counts and the 已到 / 应到 label; the unique `N 秒内刷新 · 1/5 已到` string is
  kept once, in the meta line.
- `styles.css` is byte-identical to upstream and remains the single source of
  design tokens; only genuinely new rules (audit list, detail panel, empty state,
  utilities) live in `apps/web/src/styles/audit.css`. The earlier split stylesheet
  files are gone to avoid duplicate token blocks.
- `package.json` keeps upstream's nested `overrides` block; the duplicated flat
  block introduced during the merge was removed so the file has one key.

## Verification evidence

Executed on 2026-12-09 (Etc/GMT-8) in this workspace after installing from the
regenerated lockfile.

| Command                                             | Result                                                                        |
| --------------------------------------------------- | ----------------------------------------------------------------------------- |
| `npm install --no-audit --no-fund --ignore-scripts` | Installed from the merged manifests; lockfile regenerated (496 packages)      |
| `npm run format:check`                              | Passed; all matched files use the configured Prettier style                   |
| `npm run lint`                                      | Passed; no findings                                                           |
| `npm run typecheck`                                 | Passed; server `tsc` and web `vue-tsc` with no diagnostics                    |
| `npm run test`                                      | 2 files passed, **24 tests passed, 0 failed, 0 skipped**                      |
| `npm run build`                                     | Passed; 7 assets, largest is the lazy Scanner chunk at 415.76 kB              |
| `npm run test:e2e`                                  | **18 tests passed, 0 failed, 0 skipped** (14 workflow + 4 screenshot batches) |
| `npm audit --omit=dev --audit-level=high`           | Exit 0; 5 moderate advisories, none high or critical                          |
| `node scripts/check-repository.mjs`                 | Passed; every Markdown link, BOM, CRLF and final-newline rule satisfied       |

Build assets: entry `index` 111.34 kB (44.14 kB gzip), `Admin` 48.49 kB
(17.83 kB gzip), `Student` 7.71 kB, `Scanner` 415.76 kB (ZXing, lazy), shared
`StatusTag` 2.10 kB, `StateMessage` 0.44 kB, CSS 35.35 kB.

Lifecycle scripts were skipped on this host because the confined shell cannot
spawn the esbuild post-install process; esbuild's binary comes from the committed
platform package and worked. CI performs a full `npm ci` on a clean Ubuntu runner
where lifecycle scripts run normally.

## Acceptance matrix coverage

The matrix is covered by grouped automated tests rather than one test per row.

| Area                                                                        | Evidence                                                                               |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| T01–T03 session authorization and time windows                              | `tests/integration/attendance.test.ts`                                                 |
| T04–T12 QR token validation, rotation, revocation, window and participation | `tests/integration/attendance.test.ts`, `apps/server/src/domain/study-service.test.ts` |
| T13–T14, T32 settlement and corrections                                     | both of the above plus `tests/e2e/corrections.spec.ts`                                 |
| T15–T22, T38 leave workflow, conflicts and late approval                    | `tests/integration/attendance.test.ts`                                                 |
| T23–T29, T43, T45 makeup evidence, ownership, invalidation and budget       | `tests/integration/attendance.test.ts`, `tests/e2e/makeup.spec.ts`                     |
| T30–T31, T41 promotion and participation                                    | `tests/integration/attendance.test.ts`, `tests/e2e/workflows.spec.ts`                  |
| T33–T35, T42 reporting and XLSX cells                                       | `tests/integration/attendance.test.ts`                                                 |
| T36 restart state                                                           | A fresh application instance in `tests/integration/attendance.test.ts`                 |
| T37, T38 concurrency                                                        | `tests/integration/attendance.test.ts`                                                 |
| T39–T40 camera denial and resource release                                  | `tests/e2e/workflows.spec.ts`, `tests/e2e/resources.spec.ts`                           |
| T44 privacy                                                                 | `tests/integration/attendance.test.ts`                                                 |
| Interface, themes, motion, projection and responsive layout                 | `tests/e2e/interface.spec.ts`                                                          |

## Verification boundaries

- Real phone camera behaviour, HTTPS deployment and native scanner hand-off were
  not tested. Camera coverage uses a synthetic real `MediaStream` and a denied
  permission path, which Issue #1 §18.4 permits.
- Process restart is simulated by constructing a fresh application instance in
  the same test process.
- Replaceable adapters exist only as in-memory implementations; the atomicity
  obligations a persistent adapter must preserve are documented, not enforced by a
  database transaction.
- Visual review combines the automated screenshot batch with manual inspection of
  the four supported widths in both themes; there is no pixel-diff baseline.
- Five moderate advisories remain in ExcelJS's `archiver` → `glob` chain. They are
  below the CI severity gate and are not suppressed.

## Decisions recorded

- The six adapter boundaries named by Issue #1 §14.2 are the ones extracted. QR
  token grants live in `AttendanceStore` because revocation is bound to session
  closure and settlement, rather than adding a seventh speculative boundary.
- The rate budget stays 300/min per address by default. Raising it is a deployment
  decision documented in `docs/api.md` and `.env.example`; the Playwright server
  raises it only for its isolated loopback run.
- Out-of-window QR suppression from the earlier line was not carried over: with
  upstream's projection flow, a window gate made the makeup browser flow
  inherently racy. The server still rejects every out-of-window token, and the
  interface keeps its loading and error surfaces.
- Deployment simplification (one-click start, portable bundle, LAN HTTPS,
  optional SQLite persistence) is planned in the
  [Chinese usage and evolution guide](usage-guide.zh-CN.md) rather than implemented
  here, because it is outside the Issue #1 acceptance scope.

## Next steps

1. Maintainer review of the pull request; do not merge without approval.
2. Verify browser and native scanning on a real phone over HTTPS.
3. Execute the deployment simplification phases described in the Chinese guide.
4. Replace the in-memory adapters with host-backed or SQLite ones when persistence
   becomes a requirement, preserving the documented atomicity per transition.
