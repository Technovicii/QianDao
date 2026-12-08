# Build and test

Use Node.js 24 LTS and npm. The committed `package-lock.json` is the source of
truth for dependency resolution; use `npm ci` for a reproducible install.

```sh
npm ci
npm run dev            # Vite on 127.0.0.1:5173 proxying to the API on :3000
QIANDAO_DEMO=1 npm run dev

npm run build          # Vite production bundle plus both TypeScript checks
QIANDAO_DEMO=1 npm run start

npm run lint
npm run format:check
npm run typecheck
npm run test           # Vitest unit and Supertest integration suites
npx playwright install --with-deps chromium
npm run test:e2e       # Playwright; the config starts its own server on :3000
node scripts/check-repository.mjs
```

The Playwright configuration starts `npm run start`, which serves the built
`apps/web/dist` assets. Run `npm run build` before `npm run test:e2e` so the
browser suite exercises the current bundle rather than a stale one; CI does this
in that order. The isolated test server enables demonstration authentication and
raises `QIANDAO_RATE_LIMIT` because every browser context shares the loopback
address.

Enable demonstration authentication explicitly for manual local testing
(`QIANDAO_DEMO=1`). Do not expose the demo identity selector on a public website.

## Platform notes

On Windows, Vitest, Vite and Playwright need a writable temporary directory. If
the default `%TEMP%` is restricted (for example inside a sandboxed terminal),
point `TMP` and `TEMP` at a writable path before running them; otherwise esbuild
fails with `spawn EPERM` or `Access is denied` while cleaning its temporary files.
Browser camera scanning needs HTTPS or a supported `localhost` secure context.

## Validation matrix

| Change                  | Applicable evidence                                         |
| ----------------------- | ----------------------------------------------------------- |
| Documentation           | Repository check, semantic review, links and Git whitespace |
| Code or contracts       | Formatting, lint, types, tests and build                    |
| Authorization and state | Positive and negative API tests, concurrent mutations       |
| QR and time             | Controlled clock, expiry, revocation, multiple users        |
| Photo uploads           | Ownership, signatures, limits, concurrency, memory          |
| Reports                 | Parse actual XLSX worksheet cells and counts                |
| UI                      | Independent browser contexts, errors and resource cleanup   |

The executed results for the current candidate are recorded in the
[implementation checkpoint](../implementation-checkpoint.md). Never report
unexecuted checks as passed.
