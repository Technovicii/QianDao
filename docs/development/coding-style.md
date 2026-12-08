# Coding style

Use strict TypeScript, ESLint and Prettier when the application workspace is
initialized. Use meaningful English identifiers and semantic file names.
Use camelCase for variables and functions, PascalCase for types and Vue
components, and kebab-case for ordinary modules and directories. Follow
established library conventions where necessary.

## Design

- Locate the responsible domain before adding code; keep related logic and
  private unit tests close. Do not split by arbitrary line-count limits.
- Prefer explicit types, small cohesive interfaces and exhaustive handling of
  closed state unions. Avoid unjustified any, type assertions and suppression
  directives; do not hide errors to pass checks.
- Centralize business decisions, validation and stable error codes. Handle
  asynchronous failures and revalidate state before committing transitions.
- Keep HTTP, UI and storage concerns separate; avoid circular dependencies and
  unnecessary generic abstractions. Do not widen public exports for tests.
- Use stable dependencies and standard-library primitives where appropriate.
  Do not reimplement QR encoding, recognition or XLSX serialization.
- Validate untrusted input, enforce limits, preserve privacy, and never log
  credentials. Use injected clocks and fictional fixtures in tests.
- Use accessible, responsive Chinese UI, shared design tokens and meaningful
  loading, empty, error and success states. Stop camera and polling on navigation.

Review actual behavior and negative cases as well as readability. See
[repository invariants](../../AGENTS.md) and [architecture](../architecture.md).
