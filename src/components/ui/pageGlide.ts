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
