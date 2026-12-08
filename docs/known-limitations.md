# Known limitations

## Current repository state

This is an engineering foundation. No application source, dependency lockfile,
runtime configuration, functional tests or production build exists yet.
The application commands in the acceptance contract are requirements, not
working instructions. The repository checks are not application verification.

## Intended demonstration limitations

- Business data, session credentials, correction history and photographs are
  held in a single server process and reset on restart.
- Demo identity selection is not production authentication; do not expose it on
  a publicly accessible production website.
- Rotating QR codes mitigate stale screenshots, not real-time sharing,
  credential sharing or proxy attendance.
- Makeup uploads indicate evidence received, not independent verification.
- Browser-camera access requires an appropriate secure context. Actual mobile
  device behavior must be verified separately from simulated browser tests.
- Production persistence, host integration and deployment are outside the
  current [Issue #1](https://github.com/Technovicii/QianDao/issues/1) scope.

Keep this page current. Distinguish known defects, unsupported features,
unverified behavior and implemented behavior. Do not claim production readiness
from a successful build or demonstration.
