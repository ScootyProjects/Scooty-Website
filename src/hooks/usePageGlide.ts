import { useLayoutEffect } from 'react';
import { animate } from 'framer-motion';
import { WHEEL_IDLE_MS, wheelPixels } from '../components/ui/carouselWheel';
import { computeStops, createGlideGesture, stopAfter } from '../components/ui/pageGlide';

/**
 * Turns scrolling into a guided ride: one wheel or trackpad gesture, or Space / Page Up / Page Down,
 * slides the page to its next part. A part is a <section>, or anything marked data-glide-stop.
 * The content's rise and fall on the way there is CSS, in index.css, scrubbed by the scroll position.
 *
 * Left native on purpose: touch scrolling (intercepting it would lose momentum and the collapsing
 * address bar), arrow keys and the scrollbar (for fine control), and reduced motion.
 */

const EASE = [0.5, 0, 0.12, 1] as const; // answers the gesture quickly, then a long, soft landing
const QUEUE_AFTER_MS = 350; // a repeat this soon after a glide starts is the same intent, not a request for another

// Long reads keep free scrolling: paging through an article would only get in the way.
const FREE_SCROLL_ROUTES = /^\/(blog|riders\/)/;
const OVERLAY = '.fixed.inset-0'; // an open modal or lightbox
const CANCEL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'Home', 'End', 'Tab']); // keys the browser scrolls for itself

let glide: ReturnType<typeof animate> | null = null;

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const maxScroll = () => document.documentElement.scrollHeight - window.innerHeight;

const stopGlide = () => {
  glide?.stop();
  glide = null;
};

const glideTo = (y: number, onDone?: () => void) => {
  stopGlide();
  if (reducedMotion()) {
    window.scrollTo(0, y);
    onDone?.();
    return;
  }
  const from = window.scrollY;
  // A screen's travel takes about a second; short steps are quicker, long jumps don't drag.
  const duration = Math.min(1.1, Math.max(0.6, 0.55 + (0.45 * Math.abs(y - from)) / window.innerHeight));
  glide = animate(from, y, {
    duration,
    ease: [...EASE],
    onUpdate: (value) => window.scrollTo(0, value),
    onComplete: () => {
      glide = null;
      onDone?.();
    },
  });
};

/** Slides to a scroll position, e.g. the end of a pinned scene. */
export const glideToY = (y: number) => glideTo(Math.min(y, maxScroll()));

/** Slides straight to an element, for controls like the hero's scroll cue. */
export const glideToElement = (element: HTMLElement | null) => {
  if (element) glideToY(element.getBoundingClientRect().top + window.scrollY);
};

const readStops = () => {
  const parts = [...document.querySelectorAll<HTMLElement>('main section, main [data-glide-stop]')]
    .filter((el) => !el.querySelector('section, [data-glide-stop]'))
    .map((el) => {
      const box = el.getBoundingClientRect();
      return { top: box.top + window.scrollY, height: box.height };
    });
  return computeStops(parts, window.innerHeight, maxScroll());
};

/** Whether a scrollable box the event started in, like a chat log, can still move this way itself. */
const nestedScrollerCanMove = (from: EventTarget | null, direction: number) => {
  for (let el = from instanceof Element ? from : null; el && el !== document.body; el = el.parentElement) {
    if (el.scrollHeight <= el.clientHeight + 1 || !/auto|scroll/.test(getComputedStyle(el).overflowY)) continue;
    const left = direction > 0 ? el.scrollHeight - el.clientHeight - el.scrollTop : el.scrollTop;
    if (left > 1) return true;
  }
  return false;
};

export function usePageGlide(pathname: string) {
  // Before paint: the attribute also lays the page out as full-screen scenes (index.css).
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (FREE_SCROLL_ROUTES.test(pathname)) return;
    root.setAttribute('data-page-glide', '');

    const gesture = createGlideGesture();
    let direction = 0; // of the glide running, if any
    let startedAt = 0;
    let queued = 0;
    let idle = 0;

    const run = (to: number) => {
      const target = stopAfter(readStops(), window.scrollY, to);
      if (target === undefined) return;
      direction = to;
      startedAt = performance.now();
      glideTo(target, () => {
        direction = 0;
        const next = queued;
        queued = 0;
        if (next) run(next);
      });
    };

    const request = (to: number) => {
      if (!direction) run(to);
      else if (to !== direction || performance.now() - startedAt >= QUEUE_AFTER_MS) queued = to;
    };

    const cancel = () => {
      stopGlide();
      direction = 0;
      queued = 0;
    };

    const onWheel = (event: WheelEvent) => {
      // Already taken by a carousel, a pinch-zoom or sideways scroll, or owned by the browser.
      if (event.defaultPrevented || event.ctrlKey || event.shiftKey || !event.cancelable) return;
      if (reducedMotion() || document.querySelector(OVERLAY)) return;

      const step = gesture.handle(
        {
          dx: wheelPixels(event.deltaX, event.deltaMode, window.innerWidth),
          dy: wheelPixels(event.deltaY, event.deltaMode, window.innerHeight),
          time: event.timeStamp,
        },
        (to) => direction !== 0 || (!nestedScrollerCanMove(event.target, to) && stopAfter(readStops(), window.scrollY, to) !== undefined),
      );
      if (!step.prevent) return;
      event.preventDefault();
      if (step.glide) request(step.glide);
      window.clearTimeout(idle);
      idle = window.setTimeout(() => {
        const settled = gesture.idle(performance.now());
        if (settled) request(settled);
      }, WHEEL_IDLE_MS);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (reducedMotion() || document.querySelector(OVERLAY)) return;
      if (CANCEL_KEYS.has(event.key)) {
        cancel();
        return;
      }
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest('input, textarea, select, [contenteditable]')) return;
      // Space belongs to whichever control has focus.
      const isSpace = event.key === ' ' && !target?.closest('a, button, summary, [role="button"]');
      const to = event.key === 'PageDown' || (isSpace && !event.shiftKey) ? 1 : event.key === 'PageUp' || (isSpace && event.shiftKey) ? -1 : 0;
      if (!to || nestedScrollerCanMove(target, to)) return;
      event.preventDefault();
      request(to);
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    // The user taking hold of the page, by finger or scrollbar, always wins.
    window.addEventListener('touchstart', cancel, { passive: true });
    window.addEventListener('pointerdown', cancel, { passive: true });

    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('touchstart', cancel);
      window.removeEventListener('pointerdown', cancel);
      window.clearTimeout(idle);
      root.removeAttribute('data-page-glide');
      cancel();
    };
  }, [pathname]);
}
