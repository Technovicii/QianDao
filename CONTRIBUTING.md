# Contributing

Read [AGENTS.md](AGENTS.md) before editing. Use the originating issue as the
scope and acceptance contract.

## Branches and reviews

Start from the current main, record the base revision and inspect the working
tree. Use short-lived branches such as `feat/check-in`, `fix/leave-review` or
`docs/integration`. Preserve unrelated edits. Agree on file ownership before
parallel changes; one integrator reviews the combined diff and validation.
Use a draft PR when verification is incomplete. Do not merge without explicit
maintainer approval.

## Commits

Use [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) in
English: `type(scope): imperative description`. Scope is optional.
Use feat, fix, docs, refactor, perf, test, build, ci, chore, style or revert as
appropriate. Keep commits coherent and reviewable; avoid generic subjects.
Document breaking changes explicitly and preserve published history.

Examples:

- `feat(attendance): validate check-in token generation`
- `fix(leave): prevent conflicting reviews`
- `test(reports): verify workbook cell contents`

## Review and verification

Follow the [coding style](docs/development/coding-style.md),
[documentation policy](docs/development/documentation-style.md), and
[build and test guide](docs/development/build-and-test.md).
Use the [PR template](.github/pull_request_template.md). Link the originating
issue; use Refs for partial implementation and Closes only when the complete
acceptance contract is satisfied. Report actual tests, failures, skipped checks,
limitations and compatibility impacts. Review authorization changes with
negative cases. Do not treat a green unrelated check as proof of functionality.

## Dependencies and artifacts

Use stable, compatible dependencies, justify additions, commit the npm lockfile,
and review vulnerability and license findings. Preserve third-party notices when
required. Never commit credentials, real student data, runtime uploads, local
environment files or generated build outputs. Use fictional fixtures. Releases
and version changes require maintainer authorization.
