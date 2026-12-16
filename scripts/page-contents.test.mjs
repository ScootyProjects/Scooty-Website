import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

const code = ts.transpileModule(readFileSync(new URL('../src/components/ui/contentsPlace.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText;
const exports = {};
vm.runInNewContext(code, { exports });
const { contentsPlace } = exports;

// A 900px screen over four full-screen parts and a footer, so the page scrolls to 3000.
const TOPS = [0, 900, 1800, 2700];
const place = (y, tops = TOPS, maxScroll = 3000) => ({ ...contentsPlace(tops, y, 900, maxScroll) });

test('resting on a part puts the marker on its tick and names it', () => {
  TOPS.forEach((top, i) => assert.deepEqual(place(top), { active: i, position: i }));
});

test('between parts the marker travels with the scroll, and the name changes half way', () => {
  assert.deepEqual(place(225), { active: 0, position: 0.25 });
  assert.deepEqual(place(449), { active: 0, position: 449 / 900 });
  assert.deepEqual(place(450), { active: 1, position: 0.5 });
  assert.deepEqual(place(675), { active: 1, position: 0.75 });
});

test('a tall pinned part keeps its name while the marker creeps toward the next', () => {
  const tops = [0, 900, 4500]; // the second part is four screens tall
  for (const y of [900, 1575, 2250, 2925, 3600]) assert.equal(place(y, tops, 5400).active, 1);
  assert.equal(place(3600, tops, 5400).position, 1.75); // at rest on its last screen, short of the next tick
  assert.equal(place(4049, tops, 5400).active, 1);
  assert.equal(place(4050, tops, 5400).active, 2); // the next part has risen to the middle of the screen
  assert.deepEqual(place(4500, tops, 5400), { active: 2, position: 2 });
});

test('the marker never runs backwards as the page scrolls down', () => {
  let previous = -1;
  for (let y = 0; y <= 3000; y += 7) {
    const { position } = place(y);
    assert.ok(position >= previous);
    previous = position;
  }
});

test('an entry the page ends before reaching is arrived at when the page ends', () => {
  const tops = [0, 900, 1500, 1700]; // the last two never reach the top of the screen: the page stops at 1200
  assert.deepEqual(place(1200, tops, 1200), { active: 3, position: 3 });
  assert.equal(place(1050, tops, 1200).position, 1.5); // on the way there
});

test('above the first entry, and with nothing to list, it stays at the start', () => {
  assert.deepEqual(place(0, [400, 1300, 2200]), { active: 0, position: 0 });
  assert.deepEqual(place(500, []), { active: 0, position: 0 });
});

test('headings closer together than a screen are named by where the top of the screen is', () => {
  const tops = [0, 600, 900, 1100, 2400]; // an article: sent to the third heading, the fourth is already in the upper half
  assert.deepEqual(place(900, tops), { active: 2, position: 2 });
  assert.equal(place(999, tops).active, 2);
  assert.equal(place(1000, tops).active, 3); // half way on to the fourth
});
