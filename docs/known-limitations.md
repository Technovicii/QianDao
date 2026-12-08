# Known limitations

## Implementation checkpoint

- This is a substantial implementation candidate, not an accepted delivery.
  Dependency installation, package lockfile generation, formatting, linting,
  strict type checks, browser tests and production build have not been verified.
- The authoring environment could not resolve GitHub or npm registry hosts.
  The provisional CI uses npm install to permit initial verification. Replace
  it with npm ci after generating and committing the lockfile.
- The exact T01–T45 acceptance matrix and additional regressions are not fully
  exercised. See [implementation checkpoint](implementation-checkpoint.md).
- Individual replaceable storage and identity-provider interfaces are not
  fully extracted; the domain service has concrete in-memory Maps.
- Camera behavior on real phones is unverified. Browser-based scanning needs
  HTTPS or a supported localhost secure context.
- File validation checks recognized signatures rather than decoding full pixel
  content; invalid or malformed images may fail to display.
- Interface text, accessibility, QR refresh timing, upload abort handling,
  dependency security and resource accounting require integrated testing.

## Intended demonstration limitations

Business data, credentials, correction history and photographs are memory-only
and reset on restart. Demo identity selection is not production authentication;
never expose it on a public website. Rotating QR codes mitigate stale screenshots,
not real-time sharing, credential sharing or proxy attendance. Makeup uploads
indicate evidence received, not independent verification. Production persistence,
host integration and deployment are outside
[Issue #1](https://github.com/Technovicii/QianDao/issues/1) scope.
