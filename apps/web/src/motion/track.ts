import type { ObjectDirective } from 'vue';

interface Track {
  dispose: () => void;
}

const tracks = new WeakMap<HTMLElement, Track>();
const selector = 'a.router-link-exact-active, button.active';
// Normalized, lightly underdamped step response; no per-frame JavaScript spring loop.
const spring =
  'linear(0, 0.06904, 0.21933, 0.39201, 0.55458, 0.6919, 0.79944, 0.87861, 0.93364, 0.96965, 0.9916, 1.00373, 1.0094, 1.01109, 1.01058, 1.00901, 1.0071, 1.00526, 1.00368, 1.00243, 1.0015, 1.00085, 1.00042, 1.00015, 1)';
function selectionEasing() {
  return CSS.supports('animation-timing-function', spring) ? spring : 'cubic-bezier(.2,.85,.24,1)';
}

/** FLIP the decorative selection surface without delaying actual selection. */
export const motionTrack: ObjectDirective<HTMLElement> = {
  mounted(element) {
    const indicator = element.querySelector<HTMLElement>('.motion-indicator');
    if (!indicator || typeof ResizeObserver === 'undefined' || !indicator.animate) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const forced = window.matchMedia('(forced-colors: active)');
    let frame = 0;
    let animation: Animation | undefined;
    let previous: { x: number; y: number; width: number; height: number } | undefined;
    let active: HTMLElement | null = null;

    function update() {
      frame = 0;
      const target = element.querySelector<HTMLElement>(selector);
      if (!target || !indicator || forced.matches) {
        animation?.cancel();
        delete element.dataset.trackReady;
        previous = undefined;
        if (active) resize.unobserve(active);
        active = null;
        return;
      }
      const next = {
        x: target.offsetLeft,
        y: target.offsetTop,
        width: target.offsetWidth,
        height: target.offsetHeight,
      };
      if (!next.width || !next.height) return;
      if (
        previous &&
        next.x === previous.x &&
        next.y === previous.y &&
        next.width === previous.width &&
        next.height === previous.height &&
        active === target &&
        !reduced.matches
      )
        return;

      const from = indicator.getBoundingClientRect();
      const shouldAnimate = previous && active !== target && !reduced.matches && !document.hidden;
      animation?.cancel();
      indicator.style.left = next.x + 'px';
      indicator.style.top = next.y + 'px';
      indicator.style.width = next.width + 'px';
      indicator.style.height = next.height + 'px';
      element.dataset.trackReady = 'true';

      if (shouldAnimate && from.width && from.height) {
        const to = indicator.getBoundingClientRect();
        animation = indicator.animate(
          [
            {
              transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`,
            },
            { transform: 'none' },
          ],
          { duration: 420, easing: selectionEasing() },
        );
      }
      previous = next;
      if (active !== target) {
        if (active) resize.unobserve(active);
        resize.observe(target);
      }
      active = target;
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }

    const resize = new ResizeObserver(schedule);
    resize.observe(element);
    const mutation = new MutationObserver(schedule);
    mutation.observe(element, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['class', 'aria-pressed', 'aria-current'],
    });
    reduced.addEventListener('change', schedule);
    forced.addEventListener('change', schedule);
    schedule();
    tracks.set(element, {
      dispose() {
        cancelAnimationFrame(frame);
        animation?.cancel();
        resize.disconnect();
        mutation.disconnect();
        reduced.removeEventListener('change', schedule);
        forced.removeEventListener('change', schedule);
      },
    });
  },
  beforeUnmount(element) {
    tracks.get(element)?.dispose();
    tracks.delete(element);
  },
};
