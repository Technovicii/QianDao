# Known limitations

## Implementation checkpoint

- This is a substantial implementation candidate, not an accepted delivery.
  A lockfile has been generated in CI and committed; clean-checkout verification
  and the full acceptance matrix must pass for the candidate revision.
- The authoring environment could not resolve GitHub or npm registry hosts.
  CI supplies executable evidence; do not infer success from an earlier revision.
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
