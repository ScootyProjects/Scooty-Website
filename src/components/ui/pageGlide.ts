import { WHEEL_IDLE_MS, createCoastWatch } from './carouselWheel';

/**
 * The logic of the page glide: which scroll positions it can land on, and which wheel events start
 * it. Kept free of the DOM and React, like carouselWheel.ts, so it can be replayed against traces.
 *
 * A browser hands the rest of a wheel gesture to native scrolling once its first event goes
 * uncancelled (see carouselWheel.ts), so a glide can't take over partway through a gesture. That's
 * why a part taller than the screen is walked through in glides too, rather than scrolled natively
 * until its end comes up.
 */

const MIN_PART_SHARE = 0.25; // a strip shorter than this share of the view isn't worth a stop
const PAGE_SHARE = 0.85; // a tall part moves this share of the view per glide, so some of it stays in sight
const OVERFLOW_SLACK = 112; // overflow this small is only the part's bottom padding
const SAME_STOP_PX = 8;
const NEAR_STOP_PX = 2; // how close to a stop counts as being on it

const COMMIT_PX = 12; // travel that starts a glide straight away
const SETTLE_PX = 4; // a shorter gesture still glides once it ends: one slow notch of a mouse wheel is this small
const MIN_SWIPE_GAP_MS = 300; // one swipe never starts two glides inside this window

const GLIDE_RATE = 12; // the pull toward a stop, per second: one screen is half crossed in 0.14s and all but there in 0.55s
const LONG_GLIDE_EASE = 0.25; // each doubling of the distance past one screen eases the pull this much, so a long jump isn't a blur
const REST_PX = 0.5; // this close to the target,
const REST_SPEED = 24; // and this slow in px a second, the last step can't be seen

export type Part = {
  /** In document coordinates. */
  top: number;
  height: number;
};

/** Every scroll position a glide can land on, in order, for parts given in document order. */
export function computeStops(parts: Part[], viewHeight: number, maxScroll: number) {
  const stops = [0];
  parts.forEach(({ top, height }, index) => {
    if (height < viewHeight * MIN_PART_SHARE) return;
    if (index > 0) stops.push(top);
    const overflow = height - viewHeight;
    if (overflow <= OVERFLOW_SLACK) return;
    const pages = Math.ceil(overflow / (viewHeight * PAGE_SHARE));
    for (let page = 1; page <= pages; page++) stops.push(top + (overflow * page) / pages);
  });
  stops.push(maxScroll);

  const landing: number[] = [];
  for (const stop of stops.map((s) => Math.min(s, maxScroll)).sort((a, b) => a - b)) {
    if (!landing.length || stop - landing[landing.length - 1] >= SAME_STOP_PX) landing.push(stop);
  }
  return landing;
}

/** The next stop from `y` going `direction`; undefined at either end of the page. */
export function stopAfter(stops: number[], y: number, direction: number): number | undefined {
  return direction > 0
    ? stops.find((stop) => stop > y + NEAR_STOP_PX)
    : [...stops].reverse().find((stop) => stop < y - NEAR_STOP_PX);
}

/**
 * Where a glide asked for now should land. One already heading that way is sent a stop further, so
 * quick repeats carry on as one movement; anything else sets off from where the page is, which also
 * turns a glide around. Undefined when there is nowhere further to go.
 */
export function glideHeading(stops: number[], y: number, heading: number | null, direction: number) {
  const from = heading !== null && Math.sign(heading - y) === direction ? heading : y;
  return stopAfter(stops, from, direction);
}

/** How hard a glide of this length pulls toward its target, per second. */
export const glideRate = (distance: number, viewHeight: number) =>
  GLIDE_RATE / (1 + LONG_GLIDE_EASE * Math.log2(Math.max(1, distance / viewHeight)));

export type GlideMotion = {
  y: number;
  /** In px a second. */
  velocity: number;
};

/**
 * Moves a glide on by `seconds`, as a critically damped spring: it answers at once, lands softly
 * without overshooting, and keeps its speed when the target changes mid-flight, so a repeat or a
 * turn-around bends the movement instead of restarting it. The closed form, not an approximation
 * stepped each frame, so the path is the same at any frame rate.
 */
export function glideStep({ y, velocity }: GlideMotion, target: number, rate: number, seconds: number): GlideMotion {
  const offset = y - target;
  const pull = velocity + rate * offset;
  const decay = Math.exp(-rate * seconds);
  return { y: target + (offset + pull * seconds) * decay, velocity: (velocity - rate * pull * seconds) * decay };
}

/** Whether a glide has all but arrived. */
export const glideAtRest = ({ y, velocity }: GlideMotion, target: number) =>
  Math.abs(y - target) < REST_PX && Math.abs(velocity) < REST_SPEED;

export type GlideSample = {
  dx: number;
  dy: number;
  /** event.timeStamp: when the input happened, so a busy main thread doesn't look like a pause. */
  time: number;
};

export type GlideStep = {
  /** Cancel the event, keeping it from the page. */
  prevent: boolean;
  /** Glide this event called for: -1, 0 or 1. */
  glide: number;
};

const PASS: GlideStep = { prevent: false, glide: 0 };

/** Turns a stream of wheel events into glides: one per gesture, however long its momentum runs. */
export function createGlideGesture() {
  let swiping = false; // this gesture has glided; what follows is its momentum
  let sum = 0;
  let last = -Infinity;
  let commitTime = -Infinity;
  const coast = createCoastWatch();

  const commit = (direction: number, time: number) => {
    swiping = true;
    sum = 0;
    commitTime = time;
    coast.start(direction);
    return direction;
  };

  return {
    /** `canGlide` says whether the page has anywhere to go that way; if not, the event isn't ours. */
    handle({ dx, dy, time }: GlideSample, canGlide: (direction: number) => boolean): GlideStep {
      const dt = time - last;
      last = time;
      if (dt > WHEEL_IDLE_MS) {
        swiping = false;
        sum = 0;
      }

      if (swiping) {
        const direction = coast.newSwipe(dy, dt);
        const isNewSwipe = direction && time - commitTime >= MIN_SWIPE_GAP_MS;
        return { prevent: true, glide: isNewSwipe ? commit(direction, time) : 0 };
      }

      if (!dy || Math.abs(dx) > Math.abs(dy) || !canGlide(Math.sign(dy))) return PASS;
      sum += dy;
      return { prevent: true, glide: Math.abs(sum) >= COMMIT_PX ? commit(Math.sign(sum), time) : 0 };
    },

    /** The events stopped: a gesture too short to have committed still counts if it travelled far enough. */
    idle(time: number): number {
      return !swiping && Math.abs(sum) >= SETTLE_PX ? commit(Math.sign(sum), time) : 0;
    },
  };
}
