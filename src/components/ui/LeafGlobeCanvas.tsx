import { useEffect, useRef } from 'react';
import type { MotionValue } from 'framer-motion';
import { LAND } from '../../data/landOutline';
import { LEAF_PATH, LEAF_SPAN, leafSize } from '../../data/mapleLeaf';

/**
 * A maple leaf made of dots that fly apart and land as the continents of a turning globe, where arcs then
 * fan out from Ontario. `progress` 0 is the leaf and 1 the globe. Places are unlabelled and the arcs are
 * illustrative: they say where SCOOTY is built, not where it operates.
 */

const ORIGIN = { lon: -79.4, lat: 43.7 };
const SAMPLES = 5600; // points spread over the whole sphere; about a quarter fall on land
const DESTINATIONS = 30;
const RAD = Math.PI / 180;
const RED = [216, 6, 33] as const;
const YELLOW = '#FEC001';

type Vec = { x: number; y: number; z: number };
type Dot = { lon: number; lat: number; v: Vec; lx: number; ly: number; delay: number; swirl: number };
type Arc = { a: Vec; b: Vec; angle: number; lift: number; offset: number; cycle: number; main: boolean };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => { const k = clamp01(v); return k * k * (3 - 2 * k); };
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

/** The globe's land dots, each paired with a resting place inside the leaf (-0.5 to 0.5 across it). */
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
  // Pair top with top and left with left, so the flight reads as one movement, not a scramble.
  land.sort((a, b) => a.rank - b.rank);
  leaf.sort((a, b) => a.rank - b.rank);
  return land.map((p, i) => {
    const spot = leaf[Math.floor((i / land.length) * leaf.length)] ?? { x: 0, y: 0 };
    return { lon: p.lon, lat: p.lat, v: toVec(p.lon, p.lat), lx: spot.x, ly: spot.y, delay: noise(i), swirl: noise(i + 0.5) - 0.5 };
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

type Props = {
  progress: MotionValue<number>;
  /** Draws the finished globe once and never animates, for reduced motion. */
  still?: boolean;
  className?: string;
};

export const LeafGlobeCanvas = ({ progress, still = false, className = '' }: Props) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const { dots, arcs } = getGeometry();
    const origin = toVec(ORIGIN.lon, ORIGIN.lat);
    let W = 0, H = 0, dpr = 1, raf = 0, visible = false;
    let formedAt: number | null = null; // when the globe last came together; its arcs start then

    const draw = (now: number) => {
      const p = still ? 1 : progress.get();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const wide = W >= 900;
      const leaf = leafSize(W, H);
      const R = wide ? Math.min(H * 0.39, W * 0.29) : Math.min(W * 0.43, H * 0.27);
      const g = smooth((p - 0.12) / 0.6);
      const cx = W / 2 + (wide ? W * 0.18 : 0) * g;
      const cy = H / 2 - (wide ? 0 : H * 0.1) * g;

      if (p > 0.72) formedAt ??= now;
      else if (p < 0.4) formedAt = null;
      const since = formedAt === null ? 0 : now - formedAt;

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
      const body = smooth((p - 0.45) / 0.35);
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

      // The dots, leaving the leaf one after another.
      const dotsIn = smooth((p - 0.02) / 0.12);
      const lit = smooth((p - 0.16) / 0.14); // red on the white field, pale once the field goes dark
      const mix = (from: number, to: number) => Math.round(from + (to - from) * lit);
      const ink = `${mix(RED[0], 226)},${mix(RED[1], 236)},${mix(RED[2], 250)}`;
      if (dotsIn > 0) {
        for (const d of dots) {
          const k = smooth((p - 0.12 - d.delay * 0.2) / 0.42);
          const v = turn(d.v);
          const end = at(v);
          const sx = W / 2 + d.lx * leaf, sy = H / 2 + d.ly * leaf;
          const bow = Math.sin(Math.PI * k) * d.swirl * Math.min(W, H) * 0.3;
          const x = sx + (end.x - sx) * k + bow;
          const y = sy + (end.y - sy) * k - Math.abs(bow) * 0.4;
          const facing = v.z > 0 ? 0.35 + 0.65 * v.z : 0.07; // the far side shows through, faintly
          const alpha = dotsIn * (1 + (facing - 1) * k);
          const r = leaf * 0.0052 * (1 - k) + (R * 0.0066 + 0.35) * k;
          ctx.fillStyle = `rgba(${ink},${alpha.toFixed(3)})`;
          ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        }
      }

      // The arcs.
      const arcsIn = smooth((p - 0.7) / 0.2);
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
          const spread = R * 0.085 * (1 - Math.exp(-3.5 * life));
          ctx.beginPath();
          for (let q = 0; q < 12; q++) {
            const a = (q / 12) * Math.PI * 2 + arc.offset * 6;
            ctx.moveTo(s.x + Math.cos(a) * spread * 0.55, s.y + Math.sin(a) * spread * 0.55);
            ctx.lineTo(s.x + Math.cos(a) * spread, s.y + Math.sin(a) * spread);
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
      draw(performance.now());
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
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
  }, [progress, still]);

  return <canvas ref={canvasRef} aria-hidden className={`block ${className}`} />;
};
