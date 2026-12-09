# Visual system

The visual identity is a lavender and ink editorial study workspace. The ambient
field uses two independently drifting vector folds and directional rim lighting.
The application keeps optical material on navigation and interactive controls,
while schedules, forms and attendance records occupy quiet content surfaces.
The web treatment is an original CSS/SVG approximation, not a physical
refraction shader. It requires no WebGL, external assets or new dependencies.

## Design decisions

- [Apple HIG materials](https://developer.apple.com/design/human-interface-guidelines/materials)
  distinguishes the functional glass layer from content. Use transparent
  navigation sparingly, preserve contrast, and provide solid fallbacks.
  [Apple HIG motion](https://developer.apple.com/design/human-interface-guidelines/motion)
  informs responsive feedback rather than ornamental transitions.
- A desktop optical-material reference informed the curved satin folds,
  directional highlights, stable material centers and independent fallback.
  The web implementation uses original vector geometry and compositor-friendly
  transforms instead of importing native shader code.
- The login composition separates illustration and identity selection; student
  and administrator overview typography prioritizes actual records. Keep the
  existing Chinese labels, native forms, server-owned decisions and text status.
- The administrator can open a native modal projection from an active QR code.
  It displays the same generated QR payload, session name, deadline, participant
  counts and rotation countdown; Escape or the exit button restores focus.
  If polling clears the code, the projection displays its unavailable state.
  QR modules retain a white quiet zone; no decoration overlays the code.
- The rotation indicator is based on the server-provided interval and a local
  monotonic clock. It is display-only and never decides token validity.
- Both themes share the same hierarchy. Motion can be paused from the footer;
  reduced-motion, forced-colors, increased-contrast and reduced-transparency
  preferences provide simpler rendering. Layout and workflow controls do not
  depend on the ambient field.

## Verification

Run `npm run build` followed by `npm run test:e2e`. The interface suite
captures screenshots of real application pages in independent browser contexts
at 320, 390, 768 and 1440 CSS pixels and both themes. The projection test creates
a fictional session through the administrator UI and verifies modal interaction,
keyboard dismissal and the closed-check-in state. CI uploads the browser
test output as an artifact. Screenshots include fictional demonstration data;
any QR payload in a screenshot belongs to an isolated loopback test server.

Inspect screenshots for legibility, composition, layout overflow and focus;
check the ambient animation and static alternatives. Confirm scanning on a
physical mobile device and projection on actual classroom equipment separately.
Do not infer real-device performance, camera compatibility or visual acceptance
from unexecuted tests.

The change is stacked on the implementation candidate. It does not modify
server authorization, API contracts, persistence, QR token generation or
business transitions. Dependency installation and complete browser execution
must be confirmed for the candidate revision before review-ready status.

## Motion and interaction

The motion layer uses native CSS and the Web Animations API. A single FLIP
selection indicator per navigation adapts to wrapped mobile navigation,
interrupts from its currently rendered position, observes resize, and releases
observers and animations on unmount. Native active styling remains the fallback.
Arrival animations never delay destruction of the outgoing view, preserving
immediate camera and polling cleanup. Animation durations are presentation
values, not timers for business decisions.

- Ambient vector folds travel on independent closed orbits and pause when the
  document is hidden or the existing pause control is selected. Periodic
  curves are sampled into transform-only keyframes with matching endpoints;
  the navigation uses a sampled, lightly underdamped spring with a cubic
  easing fallback, avoiding an always-running JavaScript simulation.
- Controls respond to press, focus and release. Route, tab and feedback motion
  is event-driven and not restarted by the administrator poll.
- Scanner feedback follows actual request state; the success glyph appears
  only after server confirmation. Projection attendance progress reflects
  server-returned counts. QR images do not scale, fade, or retain a previous
  token for visual continuity.
- System reduced-motion preferences remove CSS motion and cancel the FLIP
  animation. Forced colors retain native selection and focus styling.

References: [Apple HIG motion](https://developer.apple.com/design/human-interface-guidelines/motion),
[Vue transitions](https://vuejs.org/guide/built-ins/transition.html), and
[web.dev animation performance](https://web.dev/articles/animations-guide).
No new dependencies or external visual assets are needed. Runtime performance,
physical camera and projector quality require actual browser/device inspection.

## Editorial workspace refinement

The identity view uses an original layered optical emblem, with no external
assets or fake account data. Schedule records distinguish attendance status
from the check-in switch; semantic time elements retain the existing displayed
Shanghai timestamps. Native fieldsets group the administrator's two time
windows without changing their input contracts. The QR control separates the
server-returned switch state, deadline, rotation countdown and attendance
counts; an enabled switch does not imply that a usable code is available.
The progress strip is decorative and the textual counts remain authoritative.
No business logic, authentication, QR payloads, polling intervals or camera
lifecycle changes are introduced. Increased contrast and reduced transparency
remove decorative optical layers; reduced motion disables the progress
transition via the shared motion preference rule. The interface tests check
form grouping and the inline QR state before and after closure.

## Shared components and audit surfaces

Status, statistics, headings, state messages, the correction audit trail and the
per-participant attendance detail live in `apps/web/src/components` and reuse the
existing design tokens from `styles.css`. Component-specific rules that the base
stylesheet does not provide live in `apps/web/src/styles` and are loaded after it.
The correction audit list renders newest first with before/after status tags,
operator, Asia/Shanghai time and reason; the attendance detail panel shows the
current status, check-in time, last update, last operator and that participant's
correction history. Both use the same status colours and textual labels as the
rest of the interface, and neither introduces a new visual language.
