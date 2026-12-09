# Known limitations

## Verification boundaries

- Formatting, linting, strict type checks, dependency installation, the production
  build, unit and integration tests and the browser suites are executed for this
  candidate; exact commands, counts and the candidate revision are recorded in the
  [implementation checkpoint](implementation-checkpoint.md).
- Browser camera scanning is verified with a synthetic `MediaStream` and a
  denied-permission path only. A physical phone camera, HTTPS deployment and
  native scanner hand-off remain unverified; scanning needs HTTPS or a supported
  `localhost` secure context.
- The T01–T45 matrix is covered by grouped automated tests rather than one test
  per row. Process restart is exercised by constructing a fresh application
  instance in the same test process, not by restarting the operating-system
  process.
- Replaceable adapters are defined and only in-memory implementations exist. The
  atomicity obligations a persistent adapter must preserve are documented, not
  enforced by a database transaction.
- File validation checks recognized signatures with `file-type` rather than
  decoding full pixel content; a malformed image with a valid signature may fail
  to display in the browser.
- Attendance settlement is lazy and runs before relevant reads and writes; there
  is no background scheduler, so an idle process may hold unsettled state until
  the next request.
- The request budget is per client address and per process. Deployments where many
  devices share one address (classroom NAT) must raise `QIANDAO_RATE_LIMIT`. The
  browser suite runs its batches in separate loopback server instances so the
  production limit and all assertions stay intact.
- Visual review combines the automated screenshot batch with manual inspection of
  the four supported widths in both themes; there is no pixel-diff baseline.
- `npm audit --omit=dev --audit-level=high` is clean. ExcelJS's transitive
  `archiver` → `glob` chain still reports moderate advisories that cannot be
  resolved without an ExcelJS line change; they are documented rather than
  suppressed.

## Intended demonstration limitations

Business data, credentials, correction history and photographs are memory-only
and reset on restart. Demonstration identity selection is not production
authentication; never expose it on a public website. Rotating QR codes mitigate
stale screenshots, not real-time sharing, credential sharing or proxy attendance,
and no facial recognition or GPS verification is implemented. Makeup uploads
indicate that evidence was received, not that it was verified. Production
persistence, host integration and deployment are outside
[Issue #1](https://github.com/Technovicii/QianDao/issues/1) scope.
