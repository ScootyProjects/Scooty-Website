import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import type { MotionValue } from 'framer-motion';
import { LAND } from '../../data/landOutline';
import { LEAF_PATH, LEAF_SPAN } from '../../data/mapleLeaf';

/**
 * A maple leaf made of dots that lift off as a flock of Canada geese, which then fly on and land as the
 * continents of a turning globe, where arcs fan out from Ontario. `progress` 0 is the leaf, 0.5 the
 * flock in flight and 1 the globe. Places are unlabelled and the arcs are illustrative: they say where
 * SCOOTY is built, not where it operates.
 */

const ORIGIN = { lon: -79.4, lat: 43.7 };
const SAMPLES = 5600; // points spread over the whole sphere; about a quarter fall on land
const DESTINATIONS = 30;
const RAD = Math.PI / 180;
const YELLOW = '#FEC001';
const WIDE_FROM = 1024; // the leaf and the globe sit beside the words from here up, as CanadaStory lays them out

// Dot colours on each backdrop: the flag's red on white, goose brown on the sky, pale on the night.
const RED = [216, 6, 33] as const;
const BROWN = [70, 54, 38] as const;
const PALE = [226, 236, 250] as const;

/* The scroll, as shares of `progress`. A dot leaves on its own delay, so each range is where the first
   dot starts; DOT_STAGGER later the last one does. */
const LIFT_OFF = { from: 0.05, stagger: 0.1, takes: 0.27 }; // leaf to goose
const LANDING = { from: 0.6, stagger: 0.1, takes: 0.28 }; // goose to globe
const GEESE_IN = [0.34, 0.42] as const; // the drawn geese take over from their dots
const GEESE_OUT = [0.57, 0.64] as const; // and hand back to them
const SKY = [0.12, 0.3, 0.56, 0.66] as const; // clouds: in, held, and gone before the sky darkens
const GLOBE_BODY = [0.68, 0.9] as const;
const ARCS_IN = [0.86, 0.98] as const;

type Vec = { x: number; y: number; z: number };
type Arc = { a: Vec; b: Vec; angle: number; lift: number; offset: number; cycle: number; main: boolean };
/** Where a dot sits in its goose: on the body, or on a wing at `span` along it and `chord` across it. */
type Perch = { goose: number; x: number; y: number; wing: 0 | 1 | 2; span: number; chord: number };
type Dot = { lon: number; lat: number; v: Vec; lx: number; ly: number; delay: number; swirl: number; perch: Perch };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => { const k = clamp01(v); return k * k * (3 - 2 * k); };
const ramp = (p: number, [from, to]: readonly [number, number]) => smooth((p - from) / (to - from));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const noise = (n: number) => { const x = Math.sin(n * 91.7) * 43758.5453; return x - Math.floor(x); };
const toVec = (lon: number, lat: number): Vec => ({
  x: Math.cos(lat * RAD) * Math.sin(lon * RAD),
  y: Math.sin(lat * RAD),
  z: Math.cos(lat * RAD) * Math.cos(lon * RAD),
});
const angleBetween = (a: Vec, b: Vec) => Math.acos(Math.min(1, Math.max(-1, a.x * b.x + a.y * b.y + a.z * b.z)));

const onLand = (lon: number, lat: number) =>
  LAND.some((ring) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  });

/* ── The geese ──────────────────────────────────────────────────────────────────────────────────────
   A Canada goose in flight, side on and heading right, in its own units: about 110 long from tail to
   bill, with the middle of its body at 0,0 and y running down the screen. */

/** The flock: a V seen from a little above, so its far arm rises up the screen and sits smaller. Top to bottom. */
const FLOCK = [
  ...[4, 3, 2, 1].map((k) => ({ x: -82 * k, y: -33 * k, size: 1 - 0.055 * k })),
  { x: 0, y: 0, size: 1.06 },
  ...[1, 2, 3, 4].map((k) => ({ x: -90 * k, y: 43 * k, size: 1 + 0.03 * k })),
];
/** The flock's size in goose units, and the middle of that box measured from the lead goose. */
const FLOCK_BOX = { width: 480, height: 390, cx: -169, cy: 20 };

const WING_SPAN = 50;
const wingRoot = (near: boolean) => (near ? { x: 6, y: -2 } : { x: 9, y: -5 });
/** Half the wing's width at `span` along it: broad at the shoulder, a point at the tip. */
const wingHalf = (span: number) => 12.5 * Math.pow(1 - span, 0.6) + 1.2;
/**
 * The wing's middle line at `span`, for a wingbeat at `beat` (radians). Seen from the side a raised wing
 * runs up the screen and a lowered one down it; the near wing hangs lower than the far one throughout.
 */
const wingLine = (span: number, beat: number, near: boolean) => {
  const lift = 0.15 + 0.62 * Math.sin(beat);
  const tip = near ? WING_SPAN * (0.26 - lift) : WING_SPAN * 0.9 * (-0.3 - lift);
  const root = wingRoot(near);
  return {
    x: root.x - 15 * Math.pow(span, 1.35), // swept back toward the tip
    y: root.y + tip * span + 5 * Math.cos(beat) * Math.sin(Math.PI * span), // the tip trails the beat
  };
};
/** A point on the wing: `chord` runs from -1 at the trailing edge to 1 at the leading edge. */
const wingPoint = (span: number, chord: number, beat: number, near: boolean) => {
  const line = wingLine(span, beat, near);
  return { x: line.x + chord * wingHalf(span) * (chord > 0 ? 0.9 : 1.3), y: line.y };
};

const NECK = { ax: 19, ay: -3, bx: 50, by: -9.5 };
/** Whether a point is on the goose's body, neck, head, bill or tail. */
const onGoose = (x: number, y: number) => {
  if ((x * x) / (27 * 27) + (y * y) / (9.5 * 9.5) <= 1) return true;
  if (((x - 54) * (x - 54)) / (6.6 * 6.6) + ((y + 10.5) * (y + 10.5)) / (4.4 * 4.4) <= 1) return true;
  const dx = NECK.bx - NECK.ax, dy = NECK.by - NECK.ay;
  const k = clamp01(((x - NECK.ax) * dx + (y - NECK.ay) * dy) / (dx * dx + dy * dy));
  if (Math.hypot(x - (NECK.ax + dx * k), y - (NECK.ay + dy * k)) <= 3.1) return true;
  if (x > 59 && x < 68 && Math.abs(y + 10) < (68 - x) * 0.28) return true; // bill
  return x < -24 && x > -41 && Math.abs(y - (x + 24) * -0.1) < (x + 41) * 0.3; // tail
};

/** A resting place in one of the geese for dot `i`: just under half of them make up the wings. */
const perchFor = (i: number, goose: number): Perch => {
  const pick = noise(i * 1.37 + 0.2);
  if (pick < 0.46) {
    let span = 0;
    for (let k = 0; k < 8; k++) {
      span = noise(i * 2.11 + k * 5.3);
      if (noise(i * 0.77 + k * 3.1) < wingHalf(span) / wingHalf(0)) break; // more dots where the wing is broad
    }
    return { goose, x: 0, y: 0, wing: pick < 0.28 ? 1 : 2, span, chord: noise(i * 4.9 + 0.6) * 2 - 1 };
  }
  let x = 0, y = 0;
  for (let k = 0; k < 24; k++) {
    x = -41 + noise(i * 7.13 + k * 1.7) * 109;
    y = -15 + noise(i * 3.71 + k * 2.9) * 25;
    if (onGoose(x, y)) break;
  }
  return { goose, x, y, wing: 0, span: 0, chord: 0 };
};

type Pose = { x: number; y: number; size: number; beat: number };

/** One goose, drawn solid: black neck and head, white chinstrap, brown body and wings. */
const drawGoose = (ctx: CanvasRenderingContext2D, { x, y, size, beat }: Pose) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  const wing = (near: boolean, from: number, colour: string) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    const STEPS = 9;
    for (let i = 0; i <= STEPS; i++) {
      const p = wingPoint(lerp(from, 1, i / STEPS), 1, beat, near);
      if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y);
    }
    for (let i = STEPS; i >= 0; i--) {
      const p = wingPoint(lerp(from, 1, i / STEPS), -1, beat, near);
      ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.fill();
  };
  const oval = (cx: number, cy: number, rx: number, ry: number, colour: string, turn = 0) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, turn, 0, Math.PI * 2);
    ctx.fill();
  };
  const shape = (colour: string, points: number[]) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    for (let i = 0; i < points.length; i += 2) {
      if (i) ctx.lineTo(points[i], points[i + 1]); else ctx.moveTo(points[i], points[i + 1]);
    }
    ctx.closePath();
    ctx.fill();
  };

  wing(false, 0, '#4a3b2c'); // the far wing, behind the body
  shape('#17140f', [-23, -5.5, -41, -2.5, -24, 5.5]); // tail
  oval(0, 0, 27, 9.5, '#7d6850');
  oval(11, 2.6, 14, 6.2, '#bdac90'); // pale breast
  oval(-20.5, 1, 6, 6.6, '#f3eee2'); // white rump
  shape('#17140f', [17, -7.5, 50, -12.4, 51.5, -6.6, 20, 2.4]); // neck
  oval(54, -10.5, 6.6, 4.4, '#17140f');
  shape('#17140f', [59, -12.8, 68.5, -9.6, 59.5, -7.6]); // bill
  oval(51.6, -8.5, 3.1, 2, '#f7f3ea', -0.55); // chinstrap
  wing(true, 0, '#5f4c39');
  wing(true, 0.52, '#3a2d21'); // darker flight feathers

  ctx.restore();
};

/** The globe's land dots, each paired with a resting place inside the leaf (-0.5 to 0.5 across it) and in a goose. */
const buildDots = (): Dot[] => {
  const land: { lon: number; lat: number; rank: number }[] = [];
  for (let i = 0; i < SAMPLES; i++) {
    const lat = Math.asin(1 - (2 * (i + 0.5)) / SAMPLES) / RAD;
    const lon = ((i * 137.50776405) % 360) - 180;
    if (onLand(lon, lat)) land.push({ lon, lat, rank: -Math.round(lat / 8) * 1000 + lon });
  }
  const ctx = document.createElement('canvas').getContext('2d');
  const path = new Path2D(LEAF_PATH);
  const leaf: { x: number; y: number; rank: number }[] = [];
  // A staggered grid, sized so the leaf holds about as many dots as the land does; like a halftone.
  const step = Math.sqrt((LEAF_SPAN * LEAF_SPAN * 0.36) / land.length);
  for (let row = 0, y = -2000; y < 2030; row++, y += step) {
    for (let x = -2015 + (row % 2 ? step / 2 : 0); x < 2015; x += step) {
      if (ctx?.isPointInPath(path, x, y)) leaf.push({ x: x / LEAF_SPAN, y: (y - 15) / LEAF_SPAN, rank: row * 10 + x / LEAF_SPAN });
    }
  }
  // Pair top with top and left with left, so each flight reads as one movement, not a scramble: a band
  // of the leaf lifts off as one goose (the flock is listed top to bottom too), and lands as one band of the globe.
  land.sort((a, b) => a.rank - b.rank);
  leaf.sort((a, b) => a.rank - b.rank);
  return land.map((p, i) => {
    const spot = leaf[Math.floor((i / land.length) * leaf.length)] ?? { x: 0, y: 0 };
    const goose = Math.min(FLOCK.length - 1, Math.floor((i / land.length) * FLOCK.length));
    return { lon: p.lon, lat: p.lat, v: toVec(p.lon, p.lat), lx: spot.x, ly: spot.y, delay: noise(i), swirl: noise(i + 0.5) - 0.5, perch: perchFor(i, goose) };
  });
};

/** Arcs from Ontario to places spread evenly over the land, plus shorter hops between those places. */
const buildArcs = (dots: Dot[]): Arc[] => {
  const origin = toVec(ORIGIN.lon, ORIGIN.lat);
  const pool = dots.filter((d) => d.lat < 62 && d.lat > -46 && angleBetween(d.v, origin) > 0.14);
  const chosen: Vec[] = [];
  const nearest = pool.map((d) => angleBetween(d.v, origin));
  for (let n = 0; n < DESTINATIONS && pool.length; n++) {
    let far = 0;
    nearest.forEach((d, i) => { if (d > nearest[far]) far = i; });
    chosen.push(pool[far].v);
    pool.forEach((d, i) => { nearest[i] = Math.min(nearest[i], angleBetween(d.v, pool[far].v)); });
  }
  const arc = (a: Vec, b: Vec, i: number, main: boolean): Arc => {
    const angle = angleBetween(a, b);
    return { a, b, angle, lift: 0.06 + (angle / Math.PI) * (main ? 0.28 : 0.22), offset: noise(i + 3.3), cycle: 5200 + noise(i + 7.7) * 2600, main };
  };
  const arcs = chosen.map((v, i) => arc(origin, v, i, true));
  chosen.forEach((v, i) => {
    chosen
      .map((o, j) => ({ o, j, d: angleBetween(v, o) }))
      .filter(({ j }) => j > i)
      .sort((p, q) => p.d - q.d)
      .slice(0, 2)
      .forEach(({ o, j }) => arcs.push(arc(v, o, 100 + i * 40 + j, false)));
  });
  return arcs;
};

// Built on first use and kept: the same for every mount.
let cache: { dots: Dot[]; arcs: Arc[] } | null = null;
const getGeometry = () => {
  if (!cache) {
    const dots = buildDots();
    cache = { dots, arcs: buildArcs(dots) };
  }
  return cache;
};

/** A few clouds for the geese to fly past, as [x, y, size] in shares of the stage. */
const CLOUDS = [
  [0.12, 0.16, 1], [0.58, 0.1, 0.7], [0.86, 0.3, 1.15], [0.34, 0.8, 0.85], [0.72, 0.86, 0.6],
] as const;

type Props = {
  progress: MotionValue<number>;
  /** The square the solid leaf is drawn in, so the dots start exactly on it. Without one, the middle of the stage. */
  leafBox?: RefObject<HTMLElement | null>;
  /** Draws `progress` as it stands, once, and never animates: for reduced motion. */
  still?: boolean;
  className?: string;
};

export const LeafGlobeCanvas = ({ progress, leafBox, still = false, className = '' }: Props) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const { dots, arcs } = getGeometry();
    const origin = toVec(ORIGIN.lon, ORIGIN.lat);
    let W = 0, H = 0, dpr = 1, raf = 0, visible = false;
    let leaf = { cx: 0, cy: 0, size: 0 };
    let formedAt: number | null = null; // when the globe last came together; its arcs start then
    const poses: Pose[] = FLOCK.map(() => ({ x: 0, y: 0, size: 1, beat: 0 }));

    const draw = (now: number) => {
      const p = progress.get();
      const time = still ? 900 : now;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const wide = W >= WIDE_FROM;
      const R = wide ? Math.min(H * 0.39, W * 0.29) : Math.min(W * 0.43, H * 0.27);
      const cx = W / 2 + (wide ? W * 0.18 : 0);
      const cy = H / 2 - (wide ? 0 : H * 0.1);

      if (p > ARCS_IN[0] + 0.04) formedAt ??= now;
      else if (p < GLOBE_BODY[0]) formedAt = null;
      const since = formedAt === null ? 0 : now - formedAt;

      // The sky the geese cross: a few clouds drifting the other way.
      const sky = ramp(p, [SKY[0], SKY[1]]) * (1 - ramp(p, [SKY[2], SKY[3]]));
      if (sky > 0) {
        ctx.fillStyle = '#fff';
        ctx.globalAlpha = sky * 0.92;
        CLOUDS.forEach(([u, v, scale], i) => {
          const unit = Math.min(W, H) * 0.045 * scale;
          const reach = W + unit * 12;
          const x = ((((u * reach - time * 0.012 * (0.6 + scale * 0.5)) % reach) + reach) % reach) - unit * 6;
          const y = v * H + Math.sin(time * 0.0004 + i) * unit * 0.3;
          // One puff at a time: a path of several ellipses would join them with stray lines.
          for (const [dx, dy, rx, ry] of [[0, 0, 3.4, 0.95], [-1.3, -0.7, 1.3, 1.05], [0.5, -1.05, 1.6, 1.3], [1.9, -0.45, 1.1, 0.8]]) {
            ctx.beginPath();
            ctx.ellipse(x + dx * unit, y + dy * unit, rx * unit, ry * unit, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        });
        ctx.globalAlpha = 1;
      }

      // Sways rather than spins, so Ontario never leaves the near side.
      const lon0 = (still ? -62 : -66 + 34 * Math.sin(now * 0.00022)) * RAD;
      const cosL = Math.cos(lon0), sinL = Math.sin(lon0);
      const cosT = Math.cos(20 * RAD), sinT = Math.sin(20 * RAD);
      const turn = (v: Vec): Vec => {
        const x = v.x * cosL - v.z * sinL;
        const z = v.z * cosL + v.x * sinL;
        return { x, y: v.y * cosT - z * sinT, z: v.y * sinT + z * cosT };
      };
      const at = (v: Vec) => ({ x: cx + v.x * R, y: cy - v.y * R });

      // The sphere itself.
      const body = ramp(p, GLOBE_BODY);
      if (body > 0) {
        const sphere = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
        sphere.addColorStop(0, `rgba(56,86,128,${0.5 * body})`);
        sphere.addColorStop(1, `rgba(20,34,58,${0.55 * body})`);
        ctx.fillStyle = sphere;
        ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = `rgba(140,176,224,${0.35 * body})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // The flock. It gathers over the leaf, spreads into its V where the leaf was, and holds there,
      // beating its wings, until the scroll sends it on toward where the globe will be.
      const gather = ramp(p, [LIFT_OFF.from, LIFT_OFF.from + LIFT_OFF.takes + LIFT_OFF.stagger]);
      const leave = ramp(p, [GEESE_OUT[0], LANDING.from + LANDING.takes + LANDING.stagger]);
      const unit = wide
        ? Math.min((W * 0.36) / FLOCK_BOX.width, (H * 0.56) / FLOCK_BOX.height)
        : Math.min((W * 0.86) / FLOCK_BOX.width, (H * 0.34) / FLOCK_BOX.height);
      const homeX = leaf.cx, homeY = leaf.cy; // the flock takes the leaf's place, clear of the words beside it
      const midX = lerp(lerp(leaf.cx, homeX, gather), cx, leave);
      const midY = lerp(lerp(leaf.cy, homeY, gather), cy, leave);
      const spread = lerp(0.3, 1, gather) * lerp(1, 0.45, leave);
      const grown = unit * lerp(0.5, 1, gather) * lerp(1, 0.7, leave);
      FLOCK.forEach((place, j) => {
        const pose = poses[j];
        pose.size = grown * place.size;
        pose.x = midX + (place.x - FLOCK_BOX.cx) * unit * spread + Math.sin(time * 0.0011 + j * 2.3) * 4 * unit;
        pose.y = midY + (place.y - FLOCK_BOX.cy) * unit * spread + Math.sin(time * 0.0017 + j * 1.7) * 3.5 * unit;
        pose.beat = time * 0.0076 + j * 0.9;
      });

      // The dots: off the leaf and into the geese, then out of the geese and onto the globe.
      const dotsIn = ramp(p, [0.01, 0.09]);
      const solid = ramp(p, GEESE_IN) * (1 - ramp(p, GEESE_OUT));
      if (dotsIn > 0 && solid < 1) {
        const toBrown = ramp(p, [0.08, 0.28]), toPale = ramp(p, [0.6, 0.76]);
        const ink = [0, 1, 2].map((c) => Math.round(lerp(lerp(RED[c], BROWN[c], toBrown), PALE[c], toPale))).join(',');
        const bowBy = Math.min(W, H);
        for (const d of dots) {
          const k1 = smooth((p - LIFT_OFF.from - d.delay * LIFT_OFF.stagger) / LIFT_OFF.takes);
          const k2 = smooth((p - LANDING.from - d.delay * LANDING.stagger) / LANDING.takes);
          const pose = poses[d.perch.goose];
          const local = d.perch.wing ? wingPoint(d.perch.span, d.perch.chord, pose.beat, d.perch.wing === 1) : d.perch;
          const gx = pose.x + local.x * pose.size, gy = pose.y + local.y * pose.size;
          let x: number, y: number, alpha = dotsIn * (1 - solid);
          let r = lerp(leaf.size * 0.0052, Math.max(1, pose.size * 1.5), k1);
          if (k2 <= 0) {
            const bow = Math.sin(Math.PI * k1) * d.swirl * bowBy * 0.12;
            x = lerp(leaf.cx + d.lx * leaf.size, gx, k1) + bow;
            y = lerp(leaf.cy + d.ly * leaf.size, gy, k1) - Math.abs(bow) * 0.4;
          } else {
            const v = turn(d.v);
            const end = at(v);
            const bow = Math.sin(Math.PI * k2) * d.swirl * bowBy * 0.24;
            x = lerp(gx, end.x, k2) + bow;
            y = lerp(gy, end.y, k2) - Math.abs(bow) * 0.4;
            const facing = v.z > 0 ? 0.35 + 0.65 * v.z : 0.07; // the far side shows through, faintly
            alpha *= 1 + (facing - 1) * k2;
            r = lerp(r, R * 0.0066 + 0.35, k2);
          }
          ctx.fillStyle = `rgba(${ink},${alpha.toFixed(3)})`;
          ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        }
      }
      if (solid > 0) {
        ctx.globalAlpha = solid;
        poses.forEach((pose) => drawGoose(ctx, pose));
        ctx.globalAlpha = 1;
      }

      // The arcs.
      const arcsIn = ramp(p, ARCS_IN);
      if (arcsIn > 0) {
        ctx.lineCap = 'round';
        for (const arc of arcs) {
          const sinA = Math.sin(arc.angle) || 1;
          const point = (k: number) => {
            const wa = Math.sin((1 - k) * arc.angle) / sinA, wb = Math.sin(k * arc.angle) / sinA;
            const up = 1 + arc.lift * Math.sin(Math.PI * k);
            return turn({ x: (arc.a.x * wa + arc.b.x * wb) * up, y: (arc.a.y * wa + arc.b.y * wb) * up, z: (arc.a.z * wa + arc.b.z * wb) * up });
          };
          // Each arc draws itself, holds, then lets go from its tail, over and over.
          const started = since - arc.offset * 2200 - (arc.main ? 0 : 1300);
          if (!still && started < 0) continue;
          const t = still ? 2000 : started % arc.cycle;
          const head = smooth(t / 1300);
          const tail = smooth((t - arc.cycle + 1500) / 1300);
          if (tail >= 1) continue;
          ctx.strokeStyle = YELLOW;
          ctx.globalAlpha = arcsIn * (arc.main ? 0.85 : 0.4);
          ctx.lineWidth = arc.main ? 1.6 : 1;
          ctx.beginPath();
          let pen = false;
          for (let i = 0; i <= 34; i++) {
            const v = point(tail + ((head - tail) * i) / 34);
            if (v.z > 0 || Math.hypot(v.x, v.y) > 1) {
              const s = at(v);
              if (pen) ctx.lineTo(s.x, s.y); else ctx.moveTo(s.x, s.y);
              pen = true;
            } else pen = false;
          }
          ctx.stroke();
          const tip = point(head);
          if (!still && head < 1 && tip.z > -0.05) {
            const s = at(tip);
            ctx.globalAlpha = arcsIn;
            ctx.fillStyle = '#fff';
            ctx.beginPath(); ctx.arc(s.x, s.y, arc.main ? 2.6 : 1.8, 0, Math.PI * 2); ctx.fill();
          }
          // A small firework where it lands, then a lit dot.
          const life = (t - 1250) / 900;
          const spot = turn(arc.b);
          if (!arc.main || spot.z < 0.05 || (!still && life <= 0)) continue;
          const s = at(spot);
          ctx.globalAlpha = arcsIn * 0.9 * (1 - tail);
          ctx.fillStyle = YELLOW;
          ctx.beginPath(); ctx.arc(s.x, s.y, 2.2, 0, Math.PI * 2); ctx.fill();
          if (still || life >= 1) continue;
          ctx.globalAlpha = arcsIn * (1 - life);
          ctx.lineWidth = 1.4;
          const burst = R * 0.085 * (1 - Math.exp(-3.5 * life));
          ctx.beginPath();
          for (let q = 0; q < 12; q++) {
            const a = (q / 12) * Math.PI * 2 + arc.offset * 6;
            ctx.moveTo(s.x + Math.cos(a) * burst * 0.55, s.y + Math.sin(a) * burst * 0.55);
            ctx.lineTo(s.x + Math.cos(a) * burst, s.y + Math.sin(a) * burst);
          }
          ctx.stroke();
        }
        // Where it all starts.
        const home = turn(origin);
        if (home.z > 0) {
          const s = at(home);
          const beat = still ? 0.4 : (now % 1800) / 1800;
          ctx.globalAlpha = arcsIn * (1 - beat);
          ctx.strokeStyle = '#ff5a6a';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(s.x, s.y, 5 + beat * R * 0.08, 0, Math.PI * 2); ctx.stroke();
          ctx.globalAlpha = arcsIn;
          ctx.fillStyle = '#e8172c';
          ctx.strokeStyle = '#fff';
          ctx.beginPath(); ctx.arc(s.x, s.y, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    };

    const tick = (now: number) => {
      draw(now);
      raf = visible ? requestAnimationFrame(tick) : 0;
    };
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = rect.width;
      H = rect.height;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      const box = leafBox?.current?.getBoundingClientRect();
      leaf = box
        ? { cx: box.left - rect.left + box.width / 2, cy: box.top - rect.top + box.height / 2, size: box.height }
        : { cx: W / 2, cy: H / 2, size: Math.min(W, H) * 0.5 };
      draw(performance.now());
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    if (leafBox?.current) ro.observe(leafBox.current);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !raf && !still) raf = requestAnimationFrame(tick);
    });
    io.observe(canvas);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, [progress, leafBox, still]);

  return <canvas ref={canvasRef} aria-hidden className={`block ${className}`} />;
};
