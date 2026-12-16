import { useLayoutEffect } from 'react';
import { WHEEL_IDLE_MS, wheelPixels } from '../components/ui/carouselWheel';
import { computeStops, createGlideGesture, glideAtRest, glideHeading, glideRate, glideStep, stopAfter } from '../components/ui/pageGlide';
import type { GlideMotion } from '../components/ui/pageGlide';

/**
 * Turns scrolling into a guided ride: one wheel or trackpad gesture, or Space / Page Up / Page Down,
 * slides the page to its next part. A part is a <section>, or anything marked data-glide-stop.
 * The content's rise and fall on the way there is CSS, in index.css, scrubbed by the scroll position.
 *
 * Left native on purpose: touch scrolling (intercepting it would lose momentum and the collapsing
 * address bar), arrow keys and the scrollbar (for fine control), and reduced motion.
 */

const SAME_INTENT_MS = 250; // a repeat this soon after a glide sets off is the same intent, not a request for another
const FIRST_FRAME_S = 1 / 120; // a glide moves in the frame it was asked for, by this much time

// Long reads keep free scrolling: paging through an article would only get in the way.
const FREE_SCROLL_ROUTES = /^\/(blog|riders\/)/;
const OVERLAY = '.fixed.inset-0'; // an open modal or lightbox
const CANCEL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'Home', 'End', 'Tab']); // keys the browser scrolls for itself
const PAGE_KEYS = new Set([' ', 'PageUp', 'PageDown']);

/** The glide in flight. One for the whole page, whoever asked for it: a gesture, a key or a control. */
let motion: (GlideMotion & { target: number; rate: number; time: number | null; frame: number }) | null = null;

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const maxScroll = () => document.documentElement.scrollHeight - window.innerHeight;

const stopGlide = () => {
  if (motion) cancelAnimationFrame(motion.frame);
  motion = null;
};

const frame = (now: number) => {
  if (!motion) return;
  const seconds = motion.time === null ? FIRST_FRAME_S : Math.max(now - motion.time, 0) / 1000;
  motion.time = now;
  // Read each frame: the page can grow or shrink under a glide, as images arrive or a scene unpins.
  const end = maxScroll();
  const target = Math.min(motion.target, end);
  const next = glideStep(motion, target, motion.rate, seconds);
  if (glideAtRest(next, target)) {
    window.scrollTo(0, target);
    motion = null;
    return;
  }
  // A glide turned around at speed can run on past either end of the page: it stops there instead.
  motion.y = Math.min(Math.max(next.y, 0), end);
  motion.velocity = motion.y === next.y ? next.velocity : 0;
  window.scrollTo(0, motion.y);
  motion.frame = requestAnimationFrame(frame);
};

const glideTo = (y: number) => {
  const target = Math.max(0, Math.min(y, maxScroll()));
  if (reducedMotion()) {
    stopGlide();
    window.scrollTo(0, target);
    return;
  }
  const from = motion?.y ?? window.scrollY;
  const rate = glideRate(Math.abs(target - from), window.innerHeight);
  // Already moving: it keeps its speed and bends toward the new target.
  if (motion) Object.assign(motion, { target, rate });
  else motion = { y: from, velocity: 0, target, rate, time: null, frame: requestAnimationFrame(frame) };
};

/** Slides to a scroll position, e.g. the end of a pinned scene. */
export const glideToY = (y: number) => glideTo(y);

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
    const guided = !FREE_SCROLL_ROUTES.test(pathname);
    if (guided) root.setAttribute('data-page-glide', '');

    const gesture = createGlideGesture();
    let direction = 0; // of the last glide a gesture or key asked for
    let askedAt = 0;
    let idle = 0;

    const request = (to: number) => {
      const heading = motion ? motion.target : null;
      if (heading !== null && to === direction && performance.now() - askedAt < SAME_INTENT_MS) return;
      const target = glideHeading(readStops(), window.scrollY, heading, to);
      if (target === undefined) return;
      direction = to;
      askedAt = performance.now();
      glideTo(target);
    };

    const cancel = () => {
      stopGlide();
      direction = 0;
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
        (to) => motion !== null || (!nestedScrollerCanMove(event.target, to) && stopAfter(readStops(), window.scrollY, to) !== undefined),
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

    // Where scrolling is free, nothing is steered, but a glide a control started still gives way to the reader.
    const onFreeKeyDown = (event: KeyboardEvent) => {
      if (CANCEL_KEYS.has(event.key) || PAGE_KEYS.has(event.key)) cancel();
    };

    if (guided) {
      window.addEventListener('wheel', onWheel, { passive: false });
      window.addEventListener('keydown', onKeyDown);
    } else {
      window.addEventListener('wheel', cancel, { passive: true });
      window.addEventListener('keydown', onFreeKeyDown);
    }
    // The user taking hold of the page, by finger or scrollbar, always wins.
    window.addEventListener('touchstart', cancel, { passive: true });
    window.addEventListener('pointerdown', cancel, { passive: true });

    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('wheel', cancel);
      window.removeEventListener('keydown', onFreeKeyDown);
      window.removeEventListener('touchstart', cancel);
      window.removeEventListener('pointerdown', cancel);
      window.clearTimeout(idle);
      root.removeAttribute('data-page-glide');
      cancel();
    };
  }, [pathname]);
}
