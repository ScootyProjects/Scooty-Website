import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

function compile(file, globals = {}) {
  const code = ts.transpileModule(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, ...globals });
  return exports;
}
const carousel = compile('src/components/ui/carouselWheel.ts');
const { computeStops, createGlideGesture, glideAtRest, glideHeading, glideRate, glideStep, stopAfter } = compile('src/components/ui/pageGlide.ts', { require: () => carousel });

// A real viewport, 900px tall, with every part a full-screen scene.
const stopsOf = (parts, maxScroll) => [...computeStops(parts, 900, maxScroll)];

test('every part gets a stop at the top of the screen', () => {
  assert.deepEqual(stopsOf([{ top: 0, height: 900 }, { top: 900, height: 900 }, { top: 1800, height: 900 }], 2000), [0, 900, 1800, 2000]);
});

test('thin bands are not stops', () => {
  assert.deepEqual(stopsOf([{ top: 0, height: 900 }, { top: 900, height: 137 }, { top: 1037, height: 900 }], 1500), [0, 1037, 1500]);
});

test('overflow that is only bottom padding adds no stop', () => {
  assert.deepEqual(stopsOf([{ top: 0, height: 900 + 112 }], 3000), [0, 3000]);
});

test('a tall part is walked through so its end comes to rest at the bottom of the screen', () => {
  const stops = stopsOf([{ top: 0, height: 900 }, { top: 900, height: 1347 }], 3000);
  assert.deepEqual(stops, [0, 900, 1347, 3000]); // 1347 = part top + 1347 - 900 of room
});

test('a very tall part moves less than a screen per glide', () => {
  const stops = stopsOf([{ top: 0, height: 900 }, { top: 900, height: 4000 }], 6000);
  const inPart = stops.filter((s) => s >= 900 && s < 6000);
  assert.equal(inPart[0], 900);
  assert.equal(inPart[inPart.length - 1], 900 + 4000 - 900);
  for (let i = 1; i < inPart.length; i++) assert.ok(inPart[i] - inPart[i - 1] <= 900 * 0.85);
});

test('stops never pass the end of the page, and the end can always be reached', () => {
  const stops = stopsOf([{ top: 0, height: 900 }, { top: 900, height: 450 }], 600);
  assert.equal(stops[stops.length - 1], 600);
  assert.ok(stops.every((s) => s <= 600));
});

test('the next stop is found from any position, in either direction', () => {
  const stops = [0, 785, 1271];
  assert.equal(stopAfter(stops, 0, 1), 785);
  assert.equal(stopAfter(stops, 784.5, 1), 1271); // resting on a stop, give or take rounding
  assert.equal(stopAfter(stops, 900, -1), 785); // left between stops by a dragged scrollbar
  assert.equal(stopAfter(stops, 1271, 1), undefined);
  assert.equal(stopAfter(stops, 0, -1), undefined);
});

/** Replays wheel events, returning the glides they asked for. */
function replay(events, canGlide = () => true) {
  const gesture = createGlideGesture();
  const glides = [];
  const prevented = [];
  let previous = 0;
  for (const event of events) {
    if (event.time - previous > 120 && previous) {
      const settled = gesture.idle(previous + 120);
      if (settled) glides.push(settled);
    }
    const step = gesture.handle({ dx: 0, ...event }, canGlide);
    prevented.push(step.prevent);
    if (step.glide) glides.push(step.glide);
    previous = event.time;
  }
  const settled = gesture.idle(previous + 120);
  if (settled) glides.push(settled);
  return { glides, prevented };
}

/** A trackpad flick: a push, then exponentially decaying momentum for as long as it lasts. */
function flick(start, peak = 140, sign = 1) {
  const events = [];
  let time = start;
  for (const dy of [4, 20, 60, 120, peak]) events.push({ dy: dy * sign, time: (time += 16) });
  for (let dy = peak; dy >= 1; dy *= 0.95) events.push({ dy: Math.round(dy) * sign, time: (time += 16) });
  return events;
}

test('one flick with long momentum is one glide', () => {
  const events = flick(1000);
  assert.ok(events[events.length - 1].time - 1000 > 1500, 'momentum outlasts a glide');
  const { glides, prevented } = replay(events);
  assert.deepEqual(glides, [1]);
  assert.ok(prevented.every(Boolean), 'every event is held, so the browser never takes the gesture over');
});

test('a new flick is picked out of the previous one\'s momentum', () => {
  const first = flick(1000);
  const cut = first.slice(0, 50);
  const second = flick(cut[cut.length - 1].time, 140);
  assert.deepEqual(replay([...cut, ...second]).glides, [1, 1]);
});

test('flicking back during momentum turns around', () => {
  const first = flick(1000).slice(0, 40);
  const second = flick(first[first.length - 1].time, 140, -1);
  assert.deepEqual(replay([...first, ...second]).glides, [1, -1]);
});

test('each separate notch of a mouse wheel asks for a glide', () => {
  const notches = [0, 300, 600].map((t) => ({ dy: 100, time: 1000 + t }));
  assert.deepEqual(replay(notches).glides, [1, 1, 1]);
});

test('one slow notch counts, once the gesture ends', () => {
  assert.deepEqual(replay([{ dy: -4, time: 1000 }]).glides, [-1]);
});

test('resting fingers do nothing', () => {
  assert.deepEqual(replay([{ dy: 1, time: 1000 }, { dy: 1, time: 1016 }]).glides, []);
});

test('sideways gestures and pages with nowhere to go are left to the browser', () => {
  const sideways = replay([{ dx: 40, dy: 3, time: 1000 }]);
  assert.deepEqual(sideways.glides, []);
  assert.deepEqual(sideways.prevented, [false]);
  const stuck = replay([{ dy: 100, time: 1000 }], () => false);
  assert.deepEqual(stuck.glides, []);
  assert.deepEqual(stuck.prevented, [false]);
});

/** Plays a glide from rest, frame by frame, until it rests or `limit` seconds pass. */
function play(from, target, { fps = 120, limit = 3, rate = glideRate(Math.abs(target - from), 900) } = {}) {
  let motion = { y: from, velocity: 0 };
  const path = [{ time: 0, ...motion }];
  for (let frame = 1; frame / fps <= limit; frame++) {
    motion = glideStep(motion, target, rate, 1 / fps);
    path.push({ time: frame / fps, ...motion });
    if (glideAtRest(motion, target)) break;
  }
  return path;
}
/** When a path first covers this share of the way from its start to `target`. */
const reached = (path, target, share) => path.find((p) => Math.abs(p.y - path[0].y) >= Math.abs(target - path[0].y) * share).time;

test('a glide answers in its first frame and is nearly there in half a second', () => {
  const path = play(0, 900);
  assert.ok(path[1].y > 1, 'it has moved after one frame');
  assert.ok(reached(path, 900, 0.5) < 0.16, 'half way in under 0.16s');
  assert.ok(reached(path, 900, 0.9) < 0.35, 'nine tenths in under 0.35s');
  assert.ok(reached(path, 900, 0.99) < 0.6, 'all but there in under 0.6s');
  assert.ok(path[path.length - 1].time < 1, 'and at rest within a second');
});

test('a glide never overshoots or backs up on the way to its stop', () => {
  for (const [from, target] of [[0, 900], [1800, 900], [0, 7200]]) {
    const path = play(from, target);
    const sign = Math.sign(target - from);
    for (let i = 1; i < path.length; i++) {
      assert.ok((path[i].y - path[i - 1].y) * sign >= 0, 'always moving toward the stop');
      assert.ok((target - path[i].y) * sign >= 0, 'never past it');
    }
  }
});

test('the path is the same at any frame rate', () => {
  const at = (fps) => play(0, 900, { fps }).find((p) => Math.abs(p.time - 0.3) < 1e-9).y;
  assert.ok(Math.abs(at(120) - at(60)) < 1e-6);
  assert.ok(Math.abs(at(120) - at(30)) < 1e-6);
});

test('a long jump pulls less hard, but still lands in good time', () => {
  assert.equal(glideRate(450, 900), glideRate(900, 900), 'anything up to a screen gets the full pull');
  assert.ok(glideRate(7200, 900) < glideRate(1800, 900) && glideRate(1800, 900) < glideRate(900, 900));
  const path = play(0, 7200);
  assert.ok(reached(path, 7200, 0.99) < 1.1, 'eight screens are all but crossed in about a second');
  assert.ok(path[path.length - 1].time < 2);
});

test('a new target mid-flight bends the glide without a jolt', () => {
  let motion = { y: 0, velocity: 0 };
  for (let frame = 0; frame < 24; frame++) motion = glideStep(motion, 900, 12, 1 / 120); // 0.2s in, and moving fast
  assert.ok(motion.velocity > 1000);
  const onward = glideStep(motion, 1800, 12, 1e-6);
  assert.ok(Math.abs(onward.velocity - motion.velocity) < 1, 'the speed carries over to a stop further on');
  const back = glideStep(motion, 0, 12, 1e-6);
  assert.ok(Math.abs(back.velocity - motion.velocity) < 1, 'and into a turn-around');

  let peak = motion.y;
  for (let frame = 0; frame < 240; frame++) {
    motion = glideStep(motion, 0, 12, 1 / 120);
    peak = Math.max(peak, motion.y);
  }
  assert.ok(peak < 900, 'turned around, it slows and comes back before the stop it was heading for');
  assert.ok(glideAtRest(motion, 0), 'and settles where it started');
});

test('a repeat sends a glide one stop further; anything else starts from where the page is', () => {
  const stops = [0, 900, 1800, 2700];
  assert.equal(glideHeading(stops, 0, null, 1), 900); // at rest
  assert.equal(glideHeading(stops, 300, 900, 1), 1800); // heading down, asked for down again
  assert.equal(glideHeading(stops, 300, 900, -1), 0); // heading down, turned around
  assert.equal(glideHeading(stops, 1500, 900, -1), 0); // heading up, asked for up again
  assert.equal(glideHeading(stops, 2000, 2700, 1), undefined); // already heading for the end
  assert.equal(glideHeading(stops, 0, null, -1), undefined);
});
