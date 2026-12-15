import { renderPosition, signalPhase, stepAlpha } from './traffic';
import { CROSSINGS, RIVER } from './river';
import {
  GO_STATIONS,
  PLATFORM,
  TRAIN_CAR,
  drawMobilityFlow,
  drawMobilityMap,
  prepareMobilitySprites,
  project,
  setSceneTone,
  signalBlocked,
  type MapView,
  type MobilityScene,
  type Point,
} from './scene';

/**
 * The hero's city after dark. Everything is the same detailed scene (buildings, people, cars, buses
 * and trains at the same sizes); every colour it paints is passed through a moonlit grade, the
 * windows painted on each building are lit inside its cached sprite, and lights (street lamps,
 * signals, headlights, the fair) are added on top with additive blending.
 */

const STEP = 112;
export const NIGHT_GROUND = '#0e1626';

/* ------------------------------------------------------------------ */
/* Colour grade                                                        */
/* ------------------------------------------------------------------ */
const graded = new Map<string, string>();

function parse(color: string): [number, number, number, number] | null {
  const c = color.trim();
  if (c.startsWith('#')) {
    const h = c.slice(1);
    const full = h.length === 3 || h.length === 4 ? h.split('').map((ch) => ch + ch).join('') : h;
    const n = (i: number) => parseInt(full.slice(i, i + 2), 16);
    return [n(0), n(2), n(4), full.length === 8 ? n(6) / 255 : 1];
  }
  const m = c.match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  const [r, g, b, a = '1'] = m[1].split(',').map((s) => s.trim());
  return [Number(r), Number(g), Number(b), Number(a)];
}

/** Moonlight: drained of some colour, darkened, and pushed towards blue. */
export function nightTone(color: string) {
  const hit = graded.get(color);
  if (hit) return hit;
  const rgba = parse(color);
  let out = color;
  if (rgba) {
    const [r, g, b, a] = rgba;
    const lum = r * .3 + g * .59 + b * .11;
    const mix = (v: number) => v + (lum - v) * .45;
    const R = Math.min(255, Math.round(mix(r) * .25 + 7));
    const G = Math.min(255, Math.round(mix(g) * .3 + 11));
    const B = Math.min(255, Math.round(mix(b) * .4 + 24));
    out = `rgba(${R},${G},${B},${a})`;
  }
  graded.set(color, out);
  return out;
}

function withNight<T>(draw: () => T): T {
  setSceneTone(nightTone);
  try {
    return draw();
  } finally {
    setSceneTone(null);
  }
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */
const rand = (n: number) => {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};
function polygon(ctx: CanvasRenderingContext2D, points: Point[], fill: string) {
  ctx.beginPath();
  points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}
function dot(ctx: CanvasRenderingContext2D, p: Point, r: number, color: string) {
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}
function line(ctx: CanvasRenderingContext2D, a: Point, b: Point, color: string, width: number) {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}
/** A soft light in screen space; `sy` < 1 flattens it onto the ground. `rgb` is "r,g,b". */
function glow(ctx: CanvasRenderingContext2D, p: Point, r: number, rgb: string, alpha: number, sy = 1) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(1, sy);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, `rgba(${rgb},${alpha})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();
}
const pool = (ctx: CanvasRenderingContext2D, ground: Point, r: number, rgb: string, alpha: number) => glow(ctx, project(ground), r, rgb, alpha, .55);
const along = (p: Point, angle: number, u: number, v = 0): Point => ({
  x: p.x + Math.cos(angle) * u - Math.sin(angle) * v,
  y: p.y + Math.sin(angle) * u + Math.cos(angle) * v,
});
const additive = (ctx: CanvasRenderingContext2D, draw: () => void) => {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  draw();
  ctx.restore();
};

/* ------------------------------------------------------------------ */
/* Static layer                                                        */
/* ------------------------------------------------------------------ */
export function drawNightMap(ctx: CanvasRenderingContext2D, scene: MobilityScene) {
  withNight(() => drawMobilityMap(ctx, scene));
  additive(ctx, () => {
    // Street lamps light the pavement and road around them.
    for (const o of scene.scenery) {
      if (o.kind === 'lamp') pool(ctx, o, 46, '255,196,110', .26);
      else if (o.kind === 'shelter') pool(ctx, { x: o.x + o.width / 2, y: o.y + o.depth + 3 }, 26, '150,205,255', .2);
      else if (o.kind === 'firepit' || o.kind === 'grill') pool(ctx, o, 36, '255,130,50', .22);
      else if (o.kind === 'cart') pool(ctx, o, 22, '255,200,120', .16);
    }
    // Junction lighting across the whole grid, so the outskirts aren't pitch black.
    for (let row = -5; row <= 12; row++) for (let col = -5; col <= 12; col++) {
      if (row === 7) continue; // the river
      pool(ctx, { x: col * STEP, y: row * STEP }, 34, '255,190,110', .13);
    }
    // GO platforms and forecourts.
    for (const { col, row } of GO_STATIONS) {
      const u = col * STEP, v = row * STEP;
      pool(ctx, { x: u + PLATFORM.x + 8, y: v + (PLATFORM.top + PLATFORM.bottom) / 2 }, 70, '190,240,200', .2);
      pool(ctx, { x: u + 30, y: v + 56 }, 46, '255,220,160', .14);
    }
    // Bridge lamps reflected in the water.
    for (const c of CROSSINGS) {
      for (const y of [RIVER.top + 16, RIVER.bottom - 16]) pool(ctx, { x: c.x + c.halfWidth + 8, y }, 30, '255,200,120', .18);
    }
  });
}

/** Lights the windows each building already paints (same positions as drawScenery in scene.ts). */
function lightWindows(ctx: CanvasRenderingContext2D, o: MobilityScene['scenery'][number]) {
  const { x, y, width: w, depth: d, height: h } = o;
  const seed = x * 7.31 + y * 3.17;
  const lit = (n: number) => {
    const r = rand(n);
    if (r < .42) return null;
    return r > .9 ? '#cfe6ff' : r > .7 ? '#ffe3a3' : '#ffcf73';
  };
  for (let level = 8; level < h - 3; level += 12) {
    for (let i = 6; i < w - 4; i += 10) {
      const c = lit(seed + level * 13 + i);
      if (c) polygon(ctx, [project({ x: x + i, y: y + d + .2 }, level), project({ x: x + i + 4, y: y + d + .2 }, level), project({ x: x + i + 4, y: y + d + .2 }, level + 6), project({ x: x + i, y: y + d + .2 }, level + 6)], c);
    }
    for (let i = 6; i < d - 4; i += 11) {
      const c = lit(seed + 500 + level * 17 + i);
      if (c) polygon(ctx, [project({ x: x + w + .2, y: y + i }, level), project({ x: x + w + .2, y: y + i + 4 }, level), project({ x: x + w + .2, y: y + i + 4 }, level + 6), project({ x: x + w + .2, y: y + i }, level + 6)], c);
    }
  }
  // Every front door is lit.
  polygon(ctx, [project({ x: x + w / 2 - 3, y: y + d + .3 }, 0), project({ x: x + w / 2 + 3, y: y + d + .3 }, 0), project({ x: x + w / 2 + 3, y: y + d + .3 }, 9), project({ x: x + w / 2 - 3, y: y + d + .3 }, 9)], '#ffd98a');
}

export function prepareNightSprites(scene: MobilityScene, pixelScale: number) {
  withNight(() => prepareMobilitySprites(scene, pixelScale));
  for (const [o, sprite] of scene.sprites) {
    if (o.kind !== 'building' && o.kind !== 'station' && o.kind !== 'shelter') continue;
    const ctx = sprite.image.getContext('2d');
    if (!ctx) continue;
    const res = sprite.image.width / sprite.width;
    ctx.setTransform(res, 0, 0, res, -sprite.x * res, -sprite.y * res);
    if (o.kind === 'building') lightWindows(ctx, o);
    else if (o.kind === 'station') {
      polygon(ctx, [project({ x: o.x + 3, y: o.y + o.depth + .2 }, 3), project({ x: o.x + o.width - 3, y: o.y + o.depth + .2 }, 3), project({ x: o.x + o.width - 3, y: o.y + o.depth + .2 }, 12), project({ x: o.x + 3, y: o.y + o.depth + .2 }, 12)], 'rgba(255,236,180,.9)');
    } else {
      // The shelter's glass panel and ad light.
      polygon(ctx, [project({ x: o.x, y: o.y + o.depth }, 3), project({ x: o.x + o.width, y: o.y + o.depth }, 3), project({ x: o.x + o.width, y: o.y + o.depth }, o.height - 2), project({ x: o.x, y: o.y + o.depth }, o.height - 2)], 'rgba(170,215,255,.55)');
    }
  }
}

/* ------------------------------------------------------------------ */
/* Live layer                                                          */
/* ------------------------------------------------------------------ */
export function drawNightFlow(ctx: CanvasRenderingContext2D, scene: MobilityScene, seconds: number, compact: boolean, view?: MapView) {
  const seen = (s: Point, margin = 60) => !view || (s.x > view.left - margin && s.x < view.right + margin && s.y > view.top - margin && s.y < view.bottom + margin);

  // Moonlight glinting on the river, under everything.
  additive(ctx, () => {
    for (let n = 0; n < 80; n++) {
      const x = -520 + n * 26 + (n % 3) * 7;
      const y = RIVER.top + 12 + ((n * 37) % 84);
      const a = project({ x, y });
      if (!seen(a)) continue;
      const alpha = .08 + .1 * Math.sin(seconds * 1.5 + n * 1.7);
      if (alpha > 0) line(ctx, a, project({ x: x + 9 + (n % 4) * 3, y }), `rgba(170,200,255,${alpha.toFixed(3)})`, .9);
    }
  });

  withNight(() => drawMobilityFlow(ctx, scene, seconds, compact, view));

  const time = scene.traffic.time + scene.traffic.accumulator;
  const alpha = stepAlpha(scene.traffic);
  additive(ctx, () => {
    // Lamp heads.
    for (const o of scene.scenery) {
      if (o.kind === 'lamp') {
        const head = project(o, o.height);
        if (!seen(head)) continue;
        glow(ctx, head, 9, '255,214,140', .7);
        dot(ctx, head, 1.3, '#fff3d1');
      } else if (o.kind === 'building' && o.height > 90) {
        const top = project({ x: o.x + o.width / 2, y: o.y + o.depth / 2 }, o.height + 3);
        if (seen(top) && Math.sin(seconds * 2.2 + o.x) > .3) {
          glow(ctx, top, 10, '255,70,70', .6);
          dot(ctx, top, 1.2, '#ff8080');
        }
      }
    }
    // Traffic signals.
    for (let row = 1; row <= 5; row++) for (let col = 1; col <= 6; col++) {
      const p = { x: col * STEP - 34, y: row * STEP - 34 };
      if (scene.facilities.some((f) => p.x > f.x - 4 && p.x < f.x + f.width + 4 && p.y > f.y - 4 && p.y < f.y + f.depth + 4)) continue;
      if (signalBlocked(scene, p)) continue;
      const s = project({ x: p.x + 2, y: p.y + 2 }, 26);
      if (!seen(s)) continue;
      const green = signalPhase(time, col, row) === 'horizontal';
      glow(ctx, s, 6, green ? '110,240,160' : '255,90,70', .8);
    }
    // The fair's wheels: a ring of chasing lights over the wheel the scene draws.
    for (const f of scene.facilities) {
      if (f.kind !== 'fair') continue;
      const c = project({ x: f.x + f.width / 2, y: f.y + f.depth / 2 }, 47);
      if (!seen(c, 80)) continue;
      glow(ctx, c, 46, '180,130,255', .16);
      const colors = ['#ffd45a', '#ff7aa8', '#6fe3ff', '#b08cff'];
      for (let i = 0; i < 24; i++) {
        const ang = (i / 24) * Math.PI * 2;
        const on = (i + Math.floor(seconds * 5)) % 3 === 0;
        dot(ctx, { x: c.x + Math.cos(ang) * 33, y: c.y + Math.sin(ang) * 33 }, on ? 1.5 : 1, on ? '#ffffff' : colors[i % 4]);
      }
    }
    // Road users: headlights ahead, taillights behind, lit cabins on buses and trains.
    for (const actor of scene.traffic.actors) {
      const p = renderPosition(actor, alpha);
      if (actor.kind === 'train') {
        for (let k = -1; k <= 1; k++) {
          const car = along(p, p.angle, k * TRAIN_CAR.pitch);
          const s = project(car, 8);
          if (!seen(s, 90)) continue;
          glow(ctx, s, 30, '255,235,180', .16, .5);
        }
        const nose = project(along(p, p.angle, TRAIN_CAR.pitch + TRAIN_CAR.length / 2 + 4), 5);
        if (seen(nose)) glow(ctx, nose, 18, '255,245,215', .55);
        continue;
      }
      const s = project(p);
      if (!seen(s, 40)) continue;
      if (actor.kind === 'walker') continue;
      if (actor.kind === 'scooter' || actor.kind === 'bike') {
        dot(ctx, project(along(p, p.angle, 5), 6), .9, '#fff8de');
        glow(ctx, project(along(p, p.angle, 12), 1), 7, '255,245,210', .22, .6);
        if (actor.kind === 'scooter') dot(ctx, project(along(p, p.angle, -4), 4), .8, '#ff5050');
        continue;
      }
      const half = actor.length / 2, side = actor.width * .3;
      for (const v of [-side, side]) {
        dot(ctx, project(along(p, p.angle, half, v), 4), 1, '#fffbe6');
        dot(ctx, project(along(p, p.angle, -half, v), 4), .9, '#ff3b3b');
      }
      glow(ctx, project(along(p, p.angle, half + 12), 1), 14, '255,240,200', .3, .6);
      glow(ctx, project(along(p, p.angle, -half - 3), 2), 6, '255,50,50', .25);
      if (actor.kind !== 'car') glow(ctx, project(p, 9), actor.length * .9, '255,225,160', .14, .45);
    }
  });
}
