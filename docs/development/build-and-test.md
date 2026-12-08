# Build and test

Use Node.js 24 LTS and npm. The current implementation candidate includes the
following executable script definitions; successful execution is not confirmed.

```sh
npm install
npm run dev
npm run build
npm run start
npm run lint
npm run format:check
npm run typecheck
npm run test
npx playwright install --with-deps chromium
npm run test:e2e
node scripts/check-repository.mjs
```

Enable demonstration authentication explicitly for manual local testing
(`QIANDAO_DEMO=1`). The Playwright configuration enables it for its isolated
loopback server.

## Outstanding reproducibility requirement

Generate and commit a package-lock.json after successful dependency installation,
then use npm ci from a clean checkout and update application CI to use npm ci.
Do not report clean-checkout acceptance before these steps pass. Run Prettier
and review its diff, fix lint/type/build failures, execute all tests, review
dependency security findings, and record exact outcomes.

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

See [implementation checkpoint](../implementation-checkpoint.md) for authored
coverage and outstanding verification. Never report unexecuted checks as passed.
