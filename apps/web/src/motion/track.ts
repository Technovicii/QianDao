import type { ObjectDirective } from 'vue';

interface Track {
  schedule: () => void;
  dispose: () => void;
}

const tracks = new WeakMap<HTMLElement, Track>();
const selector = 'a.router-link-exact-active, button.active';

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
      if (previous && next.x === previous.x && next.y === previous.y &&
          next.width === previous.width && next.height === previous.height &&
          active === target && !reduced.matches) return;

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
        animation = indicator.animate([
          { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})` },
          { transform: 'none' },
        ], { duration: 380, easing: 'cubic-bezier(.2,.85,.24,1)' });
      }
      previous = next;
      active = target;
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }

    const resize = new ResizeObserver(schedule);
    resize.observe(element);
    const mutation = new MutationObserver(schedule);
    mutation.observe(element, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'aria-pressed', 'aria-current'] });
    reduced.addEventListener('change', schedule);
    forced.addEventListener('change', schedule);
    schedule();
    tracks.set(element, {
      schedule,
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
  updated(element) { tracks.get(element)?.schedule(); },
  beforeUnmount(element) {
    tracks.get(element)?.dispose();
    tracks.delete(element);
  },
};
