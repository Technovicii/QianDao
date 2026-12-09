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
npm run test:e2e       # browser batches, each with its own loopback server
node scripts/check-repository.mjs
```

Enable demonstration authentication explicitly for manual local testing
(`QIANDAO_DEMO=1`). Do not expose the demo identity selector on a public website.

## Reproducibility and browser isolation

The browser command runs workflow and screenshot batches in separate loopback
server instances through `scripts/run-e2e.mjs`, preserving the production rate
limit and every assertion; both batches run even when one fails and artifacts are
separated by batch. That script serves the built `apps/web/dist` assets through
`npm run start`, so run `npm run build` first. The isolated test server enables
demonstration authentication and raises `QIANDAO_RATE_LIMIT` because every browser
context shares the loopback address.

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
