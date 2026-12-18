import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

const code = ts.transpileModule(readFileSync(new URL('../src/components/ui/contentsTrail.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText;
const exports = {};
vm.runInNewContext(code, { exports, Array, Math, String });
const { trailStops, trailPath, trailPoint } = exports;

// Five stops on a board with 40px rows and lanes at 10 and 30.
const stops = trailStops(5, 40, 10, 30);
const near = (a, b) => Math.abs(a - b) < 0.011;
/** Where an SVG path of M and C commands ends. */
const pathEnd = (d) => d.match(/-?\d+(\.\d+)?/g).slice(-2).map(Number);

test('stops sit one per row, alternating between the two lanes', () => {
  assert.deepEqual(stops.map((s) => ({ ...s })), [
    { x: 10, y: 20 }, { x: 30, y: 60 }, { x: 10, y: 100 }, { x: 30, y: 140 }, { x: 10, y: 180 },
  ]);
});

test('at a whole place the rider is on that stop', () => {
  stops.forEach((stop, i) => assert.deepEqual({ ...trailPoint(stops, i) }, { ...stop }));
});

test('half way along a leg the rider is half way between the two stops', () => {
  assert.deepEqual({ ...trailPoint(stops, 0.5) }, { x: 20, y: 40 });
  assert.deepEqual({ ...trailPoint(stops, 2.5) }, { x: 20, y: 120 });
});

test('the rider only ever travels down the board as the place goes up, and stays between the lanes', () => {
  let previous = -Infinity;
  for (let place = 0; place <= 4; place += 0.01) {
    const { x, y } = trailPoint(stops, place);
    assert.ok(y >= previous - 1e-9);
    assert.ok(x >= 10 - 1e-9 && x <= 30 + 1e-9);
    previous = y;
  }
});

test('the ridden tiles end exactly where the rider is', () => {
  for (const place of [0, 0.3, 1, 1.75, 2.5, 3.999, 4]) {
    const [x, y] = pathEnd(trailPath(stops, place));
    const at = trailPoint(stops, place);
    assert.ok(near(x, at.x) && near(y, at.y), `at ${place}: path ends ${x},${y}, rider at ${at.x},${at.y}`);
  }
});

test('the whole track has a leg for every stop after the first, and the ridden part grows leg by leg', () => {
  const legs = (d) => (d.match(/C/g) ?? []).length;
  assert.equal(legs(trailPath(stops)), 4);
  assert.equal(legs(trailPath(stops, 0)), 0);
  assert.equal(legs(trailPath(stops, 2)), 2);
  assert.equal(legs(trailPath(stops, 2.4)), 3);
});

test('a place off either end of the board is held at the end', () => {
  assert.deepEqual({ ...trailPoint(stops, -1) }, { ...stops[0] });
  assert.deepEqual({ ...trailPoint(stops, 9) }, { ...stops[4] });
  assert.equal(trailPath(stops, 9), trailPath(stops));
  assert.equal(trailPath([]), '');
});
