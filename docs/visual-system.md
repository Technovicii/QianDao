# Visual system

The interface uses an optical, editorial study-desk visual language: pale
lavender and ink-purple palettes, layered translucent surfaces, a restrained
silk-like light field, a floating navigation capsule, and a distinctive
check-in mark. The design translates desktop glass-material principles into
standard browser CSS; it does not embed desktop shaders or require WebGL,
remote fonts, images, or new dependencies.

## Design rules

- Use the shared tokens in `apps/web/src/styles.css` for text, surfaces, focus,
  status, spacing, and optical depth. Keep important text and controls on
  readable surfaces. Blur is progressive enhancement; the fallback is intact.
- Use a single clear page title and one primary task. Student overview presents
  actual attendance counts; the administrator overview presents actual session
  and pending-request counts. Never fabricate or infer official attendance.
- Separate schedule, leave and makeup tasks. Status text accompanies color.
  Keep QR images on white, unobstructed paper; decorative scanning guides
  neither change the camera stream nor claim a successful scan.
- Start in the system color scheme; a header control switches theme for the
  current app session. No preference or business data is persisted.
- Maintain keyboard focus indicators, skip navigation, visible errors,
  reduced-motion and forced-color accommodations. Use native form controls.
- At narrow widths, use single-column workspaces and wrapped navigation;
  only the attendance table may scroll horizontally.

## Review matrix

Run the existing workflow tests and the new interface regression tests after
installing dependencies and building the application. Review both themes on
320, 390, 768 and 1440 CSS-pixel viewports, with keyboard navigation and
reduced motion. Inspect login, student schedule, leave and makeup, scanner,
administrator QR, correction, review, users and export. Verify QR scanning
on real hardware separately.

This is a stacked visual change on the application implementation candidate.
No API contracts, server authorization, persistence, QR generation or
business state transitions are modified. Browser and CI verification is
required before accepting the visual change.
