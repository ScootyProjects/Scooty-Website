import { useEffect, useRef, useState } from 'react';
import type { ComponentType, ReactNode } from 'react';
import {
  animate,
  easeInOut,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'framer-motion';
import type { MotionValue, Variants } from 'framer-motion';
import { Footprints, TrainFront, Zap } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

/**
 * The AI RideGuide slide's world: one continuous illustrated city, drawn as stacked full-bleed layers
 * (ground, buildings, route, foreground) that drift at different speeds with the cursor.
 *
 * Neighbourhood A fills the first frame (viewBox 0 0 1600 900). A journey plays across it on reveal:
 * Walk → SCOOTY → Transit → Walk. Scrolling (`progress`, 0–1) then pans the camera along the blue
 * line to neighbourhood B, one frame to the right.
 */

export const PAPER = '#f4efe1';
const NAVY = '#0a2540';
const BLUE = '#3b82f6';
const YELLOW = '#FEC001';
const EASE = [0.16, 1, 0.3, 1] as const;
const VB = { w: 1600, h: 900 };
const PAN = { x: 1600, y: -150 }; // where neighbourhood B sits relative to A

type Pt = readonly [number, number];
type Rect = readonly [number, number, number, number]; // x1 y1 x2 y2

/* ------------------------------------------------------------------ */
/* Geometry helpers                                                    */
/* ------------------------------------------------------------------ */
/** A polyline with rounded corners, so streets and routes turn like real ones. */
const rounded = (pts: readonly Pt[], r = 40) => {
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]];
    const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const rr = Math.min(r, l1 / 2, l2 / 2);
    const p1 = [b[0] - ((b[0] - a[0]) / l1) * rr, b[1] - ((b[1] - a[1]) / l1) * rr];
    const p2 = [b[0] + ((c[0] - b[0]) / l2) * rr, b[1] + ((c[1] - b[1]) / l2) * rr];
    d += ` L${p1[0].toFixed(1)} ${p1[1].toFixed(1)} Q${b[0]} ${b[1]} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  const z = pts[pts.length - 1];
  return `${d} L${z[0]} ${z[1]}`;
};

/** A smooth curve through points (Catmull-Rom), for rivers, shores and parks. */
const smooth = (pts: readonly Pt[], closed = false) => {
  const p = closed ? [pts[pts.length - 1], ...pts, pts[0], pts[1]] : [pts[0], ...pts, pts[pts.length - 1]];
  let d = `M${p[1][0]} ${p[1][1]}`;
  for (let i = 1; i < p.length - 2; i++) {
    const [p0, p1, p2, p3] = [p[i - 1], p[i], p[i + 1], p[i + 2]];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0]} ${p2[1]}`;
  }
  return closed ? `${d} Z` : d;
};

const segDist = (p: Pt, a: Pt, b: Pt) => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
};
const polyDist = (p: Pt, pts: readonly Pt[]) => {
  let m = Infinity;
  for (let i = 1; i < pts.length; i++) m = Math.min(m, segDist(p, pts[i - 1], pts[i]));
  return m;
};
const inPoly = (p: Pt, pts: readonly Pt[]) => {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
const inRect = (r: Rect, x: number, y: number) => x > r[0] && x < r[2] && y > r[1] && y < r[3];
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/* ------------------------------------------------------------------ */
/* The map                                                             */
/* ------------------------------------------------------------------ */
// Areas kept clear so the copy, heading and carousel navigation can breathe.
const ZONES: Rect[] = [
  [-600, 470, 700, 1400], // A: headline, bottom-left
  [-600, -600, 540, 235], // A: section heading, top-left
  [1060, -600, 1800, 262], // A: navigation, top-right
  [520, -600, 1080, 100], // A: centred section heading
  [2120, -600, 2680, 50], // B: centred section heading
  [1600, 380, 2590, 1400], // B: copy
  [1600, -600, 2160, 85], // B: heading
  [2600, -600, 3400, 110], // B: navigation
];

const ROADS: Pt[][] = [
  [[820, 1300], [820, 720], [1640, 720]],
  [[1120, 1300], [1120, -500]],
  [[820, 720], [820, 430], [1120, 430]],
  [[-400, 280], [2150, 280], [2150, 20], [3600, 20]],
  [[1320, 720], [1320, 1300]],
  [[1320, 430], [1640, 430]],
  [[1450, 430], [1450, 500]],
  [[2560, 20], [2560, 462]],
  [[2860, 20], [2860, 240]],
  [[2560, 462], [3600, 440]],
];
const RAIL: Pt[] = [[1060, 540], [1320, 540], [1320, 330], [1900, 330], [2000, 250], [3600, 250]];
const RIVER: Pt[] = [[-500, 480], [-120, 430], [150, 385], [330, 425], [500, 390], [610, 290], [660, 160], [700, 30], [760, -150], [800, -500]];
const LAKE: Pt[] = [[2640, 488], [2760, 466], [2900, 456], [3080, 444], [3600, 432], [3600, 1300], [2630, 1300], [2615, 900], [2625, 660]];
const PARKS: Pt[][] = [
  [[1350, 765], [1500, 748], [1660, 772], [1680, 930], [1360, 935]],
  [[706, 482], [800, 474], [804, 690], [702, 700]],
  [[700, 40], [1070, 28], [1088, 140], [712, 150]],
  [[1150, 30], [1620, 20], [1640, 250], [1160, 256]],
  [[1640, 110], [2120, 100], [2130, 300], [1650, 312]],
];
const TINTS: [number, number, number, number, keyof typeof TINT][] = [
  [380, 330, 460, 230, 'sky'], [960, 330, 420, 260, 'butter'], [1100, 640, 380, 240, 'peach'],
  [1470, 560, 300, 260, 'lilac'], [300, 720, 640, 340, 'mint'], [1450, 860, 300, 160, 'mint'],
  [2150, 140, 420, 220, 'peach'], [2650, 160, 420, 220, 'butter'], [1950, 640, 620, 360, 'mint'],
  [2900, 300, 420, 220, 'lilac'], [-300, 150, 420, 320, 'butter'], [3300, -100, 420, 320, 'peach'],
];
const TINT = { sky: '#cfe4fb', butter: '#fde3a0', peach: '#ffcfbd', lilac: '#e1d3fb', mint: '#cbe9b2' };

/* The journey ------------------------------------------------------- */
type Mode = 'walk' | 'scooty' | 'transit';
const LEGS: { mode: Mode; title: string; note: string; color: string; pts: Pt[]; weight: number; callout: Pt }[] = [
  { mode: 'walk', title: 'Walk', note: 'To a nearby SCOOTY', color: NAVY, pts: [[820, 830], [820, 720], [940, 720]], weight: 0.2, callout: [26, 0] },
  { mode: 'scooty', title: 'SCOOTY', note: 'Ride the first kilometre', color: YELLOW, pts: [[940, 720], [1120, 720], [1120, 540]], weight: 0.3, callout: [18, 46] },
  { mode: 'transit', title: 'Transit', note: 'Connect to regional transit', color: BLUE, pts: [[1120, 540], [1320, 540], [1320, 430]], weight: 0.3, callout: [26, 44] },
  { mode: 'walk', title: 'Walk', note: 'The last few steps', color: NAVY, pts: [[1320, 430], [1450, 430], [1450, 480]], weight: 0.2, callout: [20, -52] },
];
const LEG_D = LEGS.map((l) => rounded(l.pts, 50));
const BOUNDS = LEGS.reduce<[number, number][]>((acc, l) => {
  const a = acc.length ? acc[acc.length - 1][1] : 0;
  return [...acc, [a, a + l.weight]];
}, []);
const FINISH: Pt = [1450, 480];
const JOURNEY_S = 5.2;
const ONWARD: Pt[] = [[1320, 430], [1320, 330], [1900, 330], [2000, 250], [2400, 250]]; // drawn as you scroll
const ONWARD_D = rounded(ONWARD, 50);
const MODE_ICON: Record<Mode, LucideIcon> = { walk: Footprints, scooty: Zap, transit: TrainFront };

/* ------------------------------------------------------------------ */
/* Landmarks                                                           */
/* ------------------------------------------------------------------ */
const ink = { stroke: NAVY, strokeWidth: 2.5, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
const LIFT: Variants = { rest: { y: 0 }, hover: { y: -7, transition: { type: 'spring', stiffness: 380, damping: 16 } } };
const glow = (base: string): Variants => ({ rest: { fill: base }, hover: { fill: '#ffd34d' } });

const Win = ({ x, y, w = 9, h = 11, base = '#cfe3f5' }: { x: number; y: number; w?: number; h?: number; base?: string }) => (
  <motion.rect x={x} y={y} width={w} height={h} rx={1.5} variants={glow(base)} {...ink} strokeWidth={1.8} />
);

/** A clock face whose hands sweep round on hover. */
const Clock = ({ cy, r }: { cy: number; r: number }) => (
  <g transform={`translate(0 ${cy})`}>
    <circle r={r} fill="#fff" {...ink} />
    <motion.g style={{ originX: '0px', originY: '0px' }} variants={{ rest: { rotate: 0, transition: { duration: 0.6 } }, hover: { rotate: 360, transition: { duration: 1.5, ease: EASE } } }}>
      <line x1={0} y1={0} x2={0} y2={-r * 0.72} stroke={NAVY} strokeWidth={2.4} strokeLinecap="round" />
    </motion.g>
    <motion.g style={{ originX: '0px', originY: '0px' }} variants={{ rest: { rotate: 90, transition: { duration: 0.6 } }, hover: { rotate: 120, transition: { duration: 1.5, ease: EASE } } }}>
      <line x1={0} y1={0} x2={0} y2={-r * 0.48} stroke={NAVY} strokeWidth={2.4} strokeLinecap="round" />
    </motion.g>
    <circle r={1.8} fill={NAVY} />
  </g>
);

const ClockTower = () => (
  <g>
    <rect x={-22} y={-150} width={44} height={150} fill="#eaa983" {...ink} />
    <rect x={-30} y={-20} width={60} height={20} fill="#c9825a" {...ink} />
    <Win x={-5} y={-80} w={10} h={16} />
    <Clock cy={-117} r={15} />
    <path d="M-29 -150 L0 -196 L29 -150 Z" fill="#2f7d6d" {...ink} />
    {[-1, 1].map((s) => (
      <motion.path
        key={s}
        d={`M${s * 40} -178 q${s * 8} 12 0 24 M${s * 50} -184 q${s * 12} 18 0 36`}
        fill="none" stroke={NAVY} strokeWidth={2.2} strokeLinecap="round"
        variants={{ rest: { opacity: 0 }, hover: { opacity: [0, 1, 0], transition: { duration: 0.9, repeat: Infinity } } }}
      />
    ))}
    <path d="M-8 0 V-28 A8 8 0 0 1 8 -28 V0 Z" fill={NAVY} />
  </g>
);

const TownHall = ({ dome = '#7cc6a4', wall = '#fff4dc' }: { dome?: string; wall?: string }) => (
  <g>
    <rect x={-70} y={-60} width={140} height={60} fill={wall} {...ink} />
    {[-50, -25, 0, 25, 50].map((cx) => <rect key={cx} x={cx - 5} y={-55} width={10} height={50} fill="#f0d9a8" {...ink} strokeWidth={2} />)}
    <path d="M-80 -60 L0 -88 L80 -60 Z" fill={wall} {...ink} />
    <rect x={-26} y={-104} width={52} height={18} fill={wall} {...ink} />
    {[-16, -2, 12].map((x) => <Win key={x} x={x - 2} y={-100} w={7} h={10} />)}
    <path d="M-30 -104 A30 30 0 0 1 30 -104 Z" fill={dome} {...ink} />
    <line x1={0} y1={-134} x2={0} y2={-168} stroke={NAVY} strokeWidth={2.5} />
    <motion.path
      d="M0 -168 L22 -162 L0 -156 Z" fill="#e0605a" {...ink} strokeWidth={2}
      variants={{ rest: { y: 18, opacity: 0 }, hover: { y: 0, opacity: 1, transition: { type: 'spring', stiffness: 220, damping: 14 } } }}
    />
    <circle cx={0} cy={-136} r={4} fill={YELLOW} />
  </g>
);
const MarketHall = () => <TownHall dome="#e98a74" wall="#fdecc8" />;

const Station = () => (
  <g>
    <rect x={-72} y={-64} width={144} height={64} fill="#f7e3c8" {...ink} />
    <path d="M-80 -64 L-62 -86 H62 L80 -64 Z" fill="#5d7fb8" {...ink} />
    <rect x={-20} y={-112} width={40} height={28} fill="#f7e3c8" {...ink} />
    <Clock cy={-98} r={9} />
    {[-56, -30, 18, 44].map((x) => (
      <motion.path key={x} d={`M${x} -10 V-36 A6 6 0 0 1 ${x + 12} -36 V-10 Z`} variants={glow('#cfe3f5')} {...ink} strokeWidth={1.8} />
    ))}
    <path d="M-10 0 V-34 A10 10 0 0 1 10 -34 V0 Z" fill={NAVY} />
  </g>
);

const Castle = () => (
  <g>
    <rect x={-60} y={-70} width={120} height={70} fill="#d9d2c5" {...ink} />
    {[-60, 30].map((x) => (
      <g key={x}>
        <rect x={x} y={-115} width={30} height={115} fill="#cbc2b2" {...ink} />
        <path d={`M${x - 4} -115 L${x + 15} -146 L${x + 34} -115 Z`} fill="#e0605a" {...ink} />
        <Win x={x + 10} y={-96} w={10} h={14} base="#8aa0b8" />
      </g>
    ))}
    {[-26, -8, 10].map((x) => <rect key={x} x={x} y={-82} width={12} height={12} fill="#d9d2c5" {...ink} />)}
    <path d="M-14 0 V-30 A14 14 0 0 1 14 -30 V0 Z" fill={NAVY} />
    <line x1={-45} y1={-146} x2={-45} y2={-176} stroke={NAVY} strokeWidth={2.5} />
    <motion.path
      d="M-45 -176 L-20 -169 L-45 -162 Z" fill={YELLOW} {...ink} strokeWidth={2}
      style={{ originX: '-45px', originY: '-169px' }}
      animate={{ skewY: [0, -10, 0] }} transition={{ duration: 1.8, repeat: Infinity }}
    />
  </g>
);

const Chapel = () => (
  <g>
    <rect x={-50} y={-60} width={100} height={60} fill="#ffe9e1" {...ink} />
    <path d="M-58 -60 L0 -100 L58 -60 Z" fill="#c75c5c" {...ink} />
    <rect x={-14} y={-150} width={28} height={60} fill="#ffe9e1" {...ink} />
    <motion.g
      style={{ originX: '0px', originY: '-140px' }}
      variants={{ rest: { rotate: 0 }, hover: { rotate: [0, 22, -22, 0], transition: { duration: 1, repeat: Infinity } } }}
    >
      <path d="M-6 -140 Q-7 -126 -9 -122 H9 Q7 -126 6 -140 Z" fill={YELLOW} {...ink} strokeWidth={1.8} />
    </motion.g>
    <path d="M-18 -150 L0 -186 L18 -150 Z" fill="#c75c5c" {...ink} />
    <path d="M0 -202 V-186 M-6 -196 H6" stroke={NAVY} strokeWidth={2.5} />
    <Win x={-24} y={-44} w={10} h={16} />
    <Win x={14} y={-44} w={10} h={16} />
    <path d="M-10 0 V-24 A10 10 0 0 1 10 -24 V0 Z" fill={NAVY} />
  </g>
);

const Fountain = () => (
  <g>
    <ellipse cx={0} cy={-10} rx={70} ry={16} fill="#8fd9e8" {...ink} />
    <rect x={-6} y={-52} width={12} height={42} fill="#e8dcc6" {...ink} />
    <ellipse cx={0} cy={-52} rx={26} ry={7} fill="#e8dcc6" {...ink} />
    <motion.g style={{ originX: '0px', originY: '-14px' }} variants={{ rest: { scaleY: 1 }, hover: { scaleY: 1.45, transition: { type: 'spring', stiffness: 200, damping: 10 } } }}>
      {[-1, 1].map((d) => (
        <motion.path
          key={d} d={`M0 -58 Q${d * 22} -96 ${d * 40} -18`} fill="none" stroke="#5bb8e8" strokeWidth={3} strokeLinecap="round" strokeDasharray="6 8"
          animate={{ strokeDashoffset: [0, -28] }} transition={{ duration: 0.9, repeat: Infinity, ease: 'linear' }}
        />
      ))}
    </motion.g>
  </g>
);

const Bridge = () => (
  <g>
    <path d="M-110 -32 H110 V-16 H-110 Z" fill="#cbb89a" {...ink} />
    {[-70, 0, 70].map((cx) => (
      <path key={cx} d={`M${cx - 32} -16 V0 H${cx - 22} A22 22 0 0 1 ${cx + 22} 0 H${cx + 32} V-16 Z`} fill="#d9c7a8" {...ink} />
    ))}
    {[-96, -32, 32, 96].map((x) => (
      <g key={x}>
        <line x1={x} y1={-32} x2={x} y2={-54} stroke={NAVY} strokeWidth={2} />
        <motion.circle cx={x} cy={-57} r={4.5} variants={glow('#fff')} {...ink} strokeWidth={1.8} />
      </g>
    ))}
  </g>
);

const Windmill = () => (
  <g>
    <path d="M-22 0 L-14 -90 L14 -90 L22 0 Z" fill="#f2c6a0" {...ink} />
    <path d="M-18 -90 L0 -110 L18 -90 Z" fill="#8b5e3c" {...ink} />
    <g transform="translate(0 -92)">
      <motion.g style={{ originX: '0px', originY: '0px' }} animate={{ rotate: 360 }} transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}>
        <motion.g style={{ originX: '0px', originY: '0px' }} variants={{ rest: { rotate: 0, transition: { duration: 0.8 } }, hover: { rotate: 720, transition: { duration: 1.6, ease: EASE } } }}>
          {[0, 90, 180, 270].map((r) => (
            <rect key={r} x={-5} y={-62} width={10} height={58} fill="#fff" {...ink} strokeWidth={2} transform={`rotate(${r})`} />
          ))}
        </motion.g>
      </motion.g>
      <circle r={5} fill={NAVY} />
    </g>
    <path d="M-7 0 V-20 A7 7 0 0 1 7 -20 V0 Z" fill={NAVY} />
  </g>
);

const Lighthouse = () => (
  <g>
    <path d="M-20 0 L-12 -130 L12 -130 L20 0 Z" fill="#fff" {...ink} />
    <path d="M-17.5 -40 L17.5 -40 L16 -60 L-16 -60 Z M-14.5 -85 L14.5 -85 L13.3 -105 L-13.3 -105 Z" fill="#e0605a" />
    <motion.rect x={-16} y={-152} width={32} height={22} variants={glow(YELLOW)} {...ink} />
    <path d="M-20 -152 L0 -172 L20 -152 Z" fill="#e0605a" {...ink} />
    <motion.path d="M0 -141 L-150 -176 L-150 -106 Z" fill={YELLOW} animate={{ opacity: [0, 0.3, 0] }} transition={{ duration: 2.6, repeat: Infinity }} />
    <motion.path
      d="M0 -141 L170 -184 L170 -98 Z" fill={YELLOW}
      variants={{ rest: { opacity: 0 }, hover: { opacity: [0.15, 0.55, 0.15], transition: { duration: 1.2, repeat: Infinity } } }}
    />
  </g>
);

type LandmarkDef = { id: string; label: string; x: number; y: number; w: number; h: number; above?: boolean; Art: ComponentType };
const LANDMARKS: LandmarkDef[] = [
  { id: 'bridge', label: 'Stone Bridge', x: 615, y: 296, w: 230, h: 60, Art: Bridge },
  { id: 'hall', label: 'Old Town Hall', x: 960, y: 262, w: 170, h: 170, Art: TownHall },
  { id: 'clock', label: 'Clock Tower', x: 980, y: 690, w: 80, h: 200, above: true, Art: ClockTower },
  { id: 'station', label: 'Central Station', x: 1215, y: 524, w: 170, h: 116, above: true, Art: Station },
  { id: 'castle', label: 'Castle', x: 1505, y: 700, w: 140, h: 176, Art: Castle },
  { id: 'chapel', label: 'Heritage Chapel', x: 1240, y: 885, w: 120, h: 205, above: true, Art: Chapel },
  { id: 'fountain', label: 'Fountain Square', x: 1000, y: 872, w: 150, h: 100, above: true, Art: Fountain },
  { id: 'bstation', label: 'Waterfront Station', x: 2420, y: 234, w: 170, h: 116, above: true, Art: Station },
  { id: 'market', label: 'Market Hall', x: 2700, y: 425, w: 170, h: 170, Art: MarketHall },
  { id: 'mill', label: 'Old Mill', x: 2880, y: 232, w: 130, h: 160, Art: Windmill },
  { id: 'lighthouse', label: 'Lighthouse', x: 3000, y: 650, w: 80, h: 180, above: true, Art: Lighthouse },
];

/* ------------------------------------------------------------------ */
/* Procedural neighbourhoods: houses and trees fill the gaps            */
/* ------------------------------------------------------------------ */
const blocked = (x: number, y: number, m: number) =>
  ZONES.some((z) => inRect(z, x, y)) ||
  ROADS.some((r) => polyDist([x, y], r) < m + 12) ||
  polyDist([x, y], RAIL) < m + 12 ||
  polyDist([x, y], RIVER) < m + 44 ||
  inPoly([x, y], LAKE) ||
  polyDist([x, y], [...LAKE, LAKE[0]]) < m + 10 ||
  Math.hypot((x - 1000) / 115, (y - 862) / 52) < 1 ||
  LANDMARKS.some((l) => x > l.x - l.w / 2 - m && x < l.x + l.w / 2 + m && y > l.y - l.h - m && y < l.y + 18 + m);

const WALLS = ['#fff6e6', '#ffe1d2', '#e4efff', '#efe5ff', '#fff0bf', '#e2f4e4'];
const ROOFS = ['#e98a74', '#5fb3a1', '#f2b84b', '#7b8fc7', '#d9706a', '#4f7cac'];
const GREENS = ['#6cbf73', '#58ad66', '#86cf8a', '#4f9e64', '#79c48b'];

type Item = { x: number; y: number; el: JSX.Element };

const HOUSE_AREAS: [number, number, number, number][] = [
  [845, 455, 95, 225], [1015, 455, 85, 225], [845, 300, 255, 105], [1160, 300, 140, 100], [1345, 520, 80, 160],
  [845, 750, 60, 120], [1140, 745, 160, 130], [1345, 760, 200, 120], [1180, 150, 380, 90], [30, 285, 440, 70],
  [2160, 40, 160, 180], [2600, 120, 230, 110], [2950, 120, 250, 100], [2440, 290, 160, 100], [2800, 290, 300, 110], [1880, 130, 240, 110],
];
const TREE_AREAS: [number, number, number, number, number][] = [
  [0, 240, 800, 230, 30], [700, 470, 110, 230, 7], [1340, 760, 300, 150, 12], [700, 20, 400, 120, 9], [1180, 20, 420, 140, 8],
  [1620, 90, 520, 230, 16], [2620, 290, 580, 130, 8], [3100, 30, 300, 220, 8], [-300, 240, 300, 600, 10],
];

type HouseProps = { x: number; y: number; w: number; h: number; wall: string; roof: string; kind: number };
const House = ({ x, y, w, h, wall, roof, kind }: HouseProps) => {
  const top = y - h;
  return (
    <g className="rg-pop" style={{ animationDelay: `${0.25 + (Math.abs(x - 1000) + Math.abs(y - 500)) / 2600}s` }}>
      <ellipse cx={x + 5} cy={y + 1} rx={w * 0.62} ry={5} fill={NAVY} opacity={0.1} />
      <rect x={x - w / 2} y={top} width={w} height={h} fill={wall} {...ink} strokeWidth={2} />
      {kind < 0.55 ? (
        <path d={`M${x - w / 2 - 4} ${top} L${x} ${top - w * 0.5} L${x + w / 2 + 4} ${top} Z`} fill={roof} {...ink} strokeWidth={2} />
      ) : kind < 0.8 ? (
        <rect x={x - w / 2 - 3} y={top - 7} width={w + 6} height={8} rx={2} fill={roof} {...ink} strokeWidth={2} />
      ) : (
        <path d={`M${x - w / 2 - 3} ${top} A${w / 2 + 3} ${w / 2.4} 0 0 1 ${x + w / 2 + 3} ${top} Z`} fill={roof} {...ink} strokeWidth={2} />
      )}
      <rect x={x - w / 2 + 6} y={top + 6} width={7} height={8} rx={1} fill="#bcd9f2" />
      {w > 36 && <rect x={x + w / 2 - 13} y={top + 6} width={7} height={8} rx={1} fill="#bcd9f2" />}
      <rect x={x + (kind > 0.5 ? -3 : 4)} y={y - 11} width={7} height={11} rx={1} fill={NAVY} opacity={0.75} />
    </g>
  );
};

const Tree = ({ x, y, s, c, pine }: { x: number; y: number; s: number; c: string; pine?: boolean }) => (
  <g className="rg-pop" style={{ animationDelay: `${0.35 + (Math.abs(x - 1000) + Math.abs(y - 500)) / 2400}s` }}>
    <ellipse cx={x + 4} cy={y + 1} rx={s * 0.9} ry={s * 0.28} fill={NAVY} opacity={0.1} />
    <rect x={x - 2} y={y - s * 0.7} width={4} height={s * 0.7} fill="#8b5e3c" />
    {pine ? (
      <path d={`M${x} ${y - s * 2.3} L${x + s * 0.85} ${y - s * 0.55} H${x - s * 0.85} Z`} fill={c} stroke={NAVY} strokeOpacity={0.35} strokeWidth={1.6} strokeLinejoin="round" />
    ) : (
      <>
        <circle cx={x} cy={y - s * 1.25} r={s} fill={c} stroke={NAVY} strokeOpacity={0.3} strokeWidth={1.6} />
        <circle cx={x - s * 0.32} cy={y - s * 1.55} r={s * 0.38} fill="#fff" opacity={0.22} />
      </>
    )}
  </g>
);

const SCENERY: Item[] = (() => {
  const items: Item[] = [];
  const r = rng(7);
  HOUSE_AREAS.forEach(([ax, ay, aw, ah]) => {
    const cols = Math.max(1, Math.floor(aw / 56));
    const rows = Math.max(1, Math.floor(ah / 58));
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const x = Math.round(ax + ((col + 0.5) * aw) / cols + (r() - 0.5) * 12);
        const y = Math.round(ay + ((row + 0.5) * ah) / rows + 20 + (r() - 0.5) * 10);
        if (r() < 0.12 || blocked(x, y, 14) || blocked(x, y - 46, 6)) continue;
        const house: HouseProps = {
          x, y,
          w: 30 + Math.round(r() * 16),
          h: 22 + Math.round(r() * 16),
          wall: WALLS[Math.floor(r() * WALLS.length)],
          roof: ROOFS[Math.floor(r() * ROOFS.length)],
          kind: r(),
        };
        items.push({ x, y, el: <House key={`h${x}-${y}`} {...house} /> });
      }
    }
  });
  const houses = items.slice();
  TREE_AREAS.forEach(([ax, ay, aw, ah, n]) => {
    for (let tries = 0, made = 0; tries < n * 6 && made < n; tries++) {
      const x = Math.round(ax + r() * aw);
      const y = Math.round(ay + r() * ah);
      if (blocked(x, y, 6) || houses.some((h) => Math.abs(h.x - x) < 34 && y > h.y - 60 && y < h.y + 26)) continue;
      if (items.some((t) => Math.hypot(t.x - x, t.y - y) < 26)) continue;
      const s = 9 + r() * 7;
      items.push({ x, y, el: <Tree key={`t${x}-${y}`} x={x} y={y} s={s} c={GREENS[Math.floor(r() * GREENS.length)]} pine={r() < 0.22} /> });
      made++;
    }
  });
  return items;
})();

/* ------------------------------------------------------------------ */
/* Layers                                                              */
/* ------------------------------------------------------------------ */
const POP_CSS = `
.rg-pop{opacity:0}
.rg-play .rg-pop{opacity:1}
@media (prefers-reduced-motion:no-preference){
  .rg-play .rg-pop{transform-box:fill-box;transform-origin:50% 100%;animation:rg-pop .8s cubic-bezier(.16,1,.3,1) both}
}
@keyframes rg-pop{from{opacity:0;transform:translateY(10px) scale(.6)}}
`;

const Layer = ({ sx, sy, depth, className = '', children }: { sx: MotionValue<number>; sy: MotionValue<number>; depth: number; className?: string; children: ReactNode }) => {
  const x = useTransform(sx, (v) => -v * depth);
  const y = useTransform(sy, (v) => -v * depth * 0.6);
  return (
    <motion.div className="pointer-events-none absolute inset-0" style={{ x, y }}>
      <svg
        viewBox={`0 0 ${VB.w} ${VB.h}`}
        preserveAspectRatio="xMidYMid slice"
        className={`absolute inset-0 h-full w-full ${className}`}
        style={{ overflow: 'visible' }}
        aria-hidden
      >
        {children}
      </svg>
    </motion.div>
  );
};

const Ground = () => (
  <g>
    <defs>
      {Object.entries(TINT).map(([id, c]) => (
        <radialGradient key={id} id={`rg-tint-${id}`}>
          <stop offset="0" stopColor={c} stopOpacity={0.95} />
          <stop offset="0.6" stopColor={c} stopOpacity={0.5} />
          <stop offset="1" stopColor={c} stopOpacity={0} />
        </radialGradient>
      ))}
      <linearGradient id="rg-water" x1="0" x2="1" y1="0" y2="1">
        <stop offset="0" stopColor="#7ccbf0" />
        <stop offset="1" stopColor="#98dcea" />
      </linearGradient>
    </defs>
    <rect x={-1600} y={-1400} width={6400} height={3600} fill={PAPER} />
    {TINTS.map(([cx, cy, rx, ry, c], i) => <ellipse key={i} cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#rg-tint-${c})`} />)}
    {PARKS.map((p, i) => (
      <path key={i} d={smooth(p, true)} fill="#c3e5a6" stroke="#d6eec0" strokeWidth={18} strokeLinejoin="round" opacity={0.85} />
    ))}

    {/* water */}
    <path d={smooth(RIVER)} fill="none" stroke="#cdeefa" strokeWidth={96} strokeLinecap="round" />
    <path d={smooth(RIVER)} fill="none" stroke="url(#rg-water)" strokeWidth={70} strokeLinecap="round" />
    <motion.path
      d={smooth(RIVER)} fill="none" stroke="#fff" strokeOpacity={0.65} strokeWidth={2.5} strokeDasharray="14 26" strokeLinecap="round"
      animate={{ strokeDashoffset: [0, -80] }} transition={{ duration: 3, repeat: Infinity, ease: 'linear' }}
    />
    <path d={smooth(LAKE, true)} fill="url(#rg-water)" stroke="#cdeefa" strokeWidth={26} strokeLinejoin="round" />
    {[0, 1, 2].map((i) => (
      <motion.path
        key={i} d={`M${2760 + i * 170} ${580 + i * 70} q24 -10 48 0 t48 0`} fill="none" stroke="#fff" strokeOpacity={0.7} strokeWidth={2.5} strokeLinecap="round"
        animate={{ x: [0, 18, 0] }} transition={{ duration: 4 + i, repeat: Infinity, ease: 'easeInOut' }}
      />
    ))}
    <rect x={2990} y={440} width={20} height={205} fill="#d9c7a8" {...ink} strokeWidth={2} />
    <ellipse cx={3000} cy={650} rx={42} ry={14} fill="#d9c7a8" {...ink} strokeWidth={2} />

    {/* streets */}
    {ROADS.map((r, i) => <path key={`e${i}`} d={rounded(r)} fill="none" stroke="#e4d8c0" strokeWidth={32} strokeLinecap="round" strokeLinejoin="round" />)}
    {ROADS.map((r, i) => <path key={`f${i}`} d={rounded(r)} fill="none" stroke="#fffaf0" strokeWidth={23} strokeLinecap="round" strokeLinejoin="round" />)}
    <ellipse cx={1000} cy={862} rx={118} ry={50} fill="#efe3c9" stroke="#e4d8c0" strokeWidth={4} />

    {/* the rail line the blue route rides */}
    <path d={rounded(RAIL, 50)} fill="none" stroke="#ddd5c6" strokeWidth={20} strokeLinecap="round" strokeLinejoin="round" />
    <path d={rounded(RAIL, 50)} fill="none" stroke="#b5ab99" strokeWidth={14} strokeDasharray="3 9" strokeLinejoin="round" />
    <path d={rounded(RAIL, 50)} fill="none" stroke="#9c9282" strokeWidth={2} strokeLinejoin="round" />
  </g>
);

/** Buildings, trees and landmarks, painted back to front so nearer things overlap farther ones. */
const Buildings = ({ play, active, setActive }: { play: boolean; active: string | null; setActive: (id: string | null) => void }) => {
  const landmarks: Item[] = LANDMARKS.map((l, i) => ({
    x: l.x,
    y: l.y,
    el: (
      <motion.g
        key={l.id}
        initial={{ opacity: 0, y: 26 }}
        animate={play ? { opacity: 1, y: 0 } : {}}
        transition={{ type: 'spring', stiffness: 170, damping: 15, delay: 0.35 + i * 0.07 }}
      >
        <motion.g
          initial="rest"
          animate={active === l.id ? 'hover' : 'rest'}
          data-landmark={l.id}
          style={{ pointerEvents: 'auto', cursor: 'pointer' }}
          onPointerEnter={(e) => e.pointerType === 'mouse' && setActive(l.id)}
          onPointerLeave={(e) => e.pointerType === 'mouse' && setActive(null)}
          onPointerUp={(e) => e.pointerType !== 'mouse' && setActive(active === l.id ? null : l.id)}
        >
          <g transform={`translate(${l.x} ${l.y})`}>
            <motion.ellipse cx={4} cy={2} rx={l.w * 0.42} ry={9} fill={NAVY} variants={{ rest: { opacity: 0.12 }, hover: { opacity: 0.06 } }} />
            <rect x={-l.w / 2} y={-l.h} width={l.w} height={l.h + 10} fill="transparent" />
            <motion.g variants={LIFT}>
              <l.Art />
            </motion.g>
            <motion.g variants={{ rest: { opacity: 0, y: l.above ? 6 : -6 }, hover: { opacity: 1, y: 0 } }}>
              <rect x={-l.label.length * 4.7 - 14} y={l.above ? -l.h - 44 : 12} width={l.label.length * 9.4 + 28} height={28} rx={14} fill={NAVY} />
              <text x={0} y={l.above ? -l.h - 25 : 31} textAnchor="middle" fill="#fff" fontSize="13" fontWeight={700} letterSpacing="1.2">
                {l.label.toUpperCase()}
              </text>
            </motion.g>
          </g>
        </motion.g>
      </motion.g>
    ),
  }));
  return <g>{[...SCENERY, ...landmarks].sort((a, b) => a.y - b.y).map((it) => it.el)}</g>;
};

/* Route overlay ------------------------------------------------------ */
const Leg = ({ index, j, geomRef }: { index: number; j: MotionValue<number>; geomRef: (el: SVGPathElement | null) => void }) => {
  const [a, b] = BOUNDS[index];
  const len = useTransform(j, [a, b], [0, 1], { clamp: true, ease: easeInOut });
  const vis = useTransform(len, (v) => (v > 0.002 ? 1 : 0));
  const leg = LEGS[index];
  const d = LEG_D[index];
  if (leg.mode === 'walk') {
    const id = `rg-walk-${index}`;
    return (
      <g>
        <path ref={geomRef} d={d} fill="none" stroke="none" />
        <mask id={id} maskUnits="userSpaceOnUse" x={-2000} y={-2000} width={8000} height={6000}>
          <motion.path d={d} fill="none" stroke="#fff" strokeWidth={26} strokeLinecap="round" strokeLinejoin="round" style={{ pathLength: len, opacity: vis }} />
        </mask>
        <g mask={`url(#${id})`}>
          <path d={d} fill="none" stroke="#fff" strokeWidth={16} strokeLinecap="round" strokeLinejoin="round" />
          <path d={d} fill="none" stroke={NAVY} strokeWidth={6.5} strokeDasharray="0.1 13" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </g>
    );
  }
  return (
    <g>
      <path ref={geomRef} d={d} fill="none" stroke="none" />
      <motion.path d={d} fill="none" stroke="#fff" strokeWidth={21} strokeLinecap="round" strokeLinejoin="round" style={{ pathLength: len, opacity: vis }} />
      <motion.path d={d} fill="none" stroke={leg.color} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" filter="url(#rg-glow)" style={{ pathLength: len, opacity: vis }} />
    </g>
  );
};

const Callout = ({ index, stage }: { index: number; stage: number }) => {
  const leg = LEGS[index];
  const [sx, sy] = leg.pts[0];
  const [dx, dy] = leg.callout;
  const shown = stage >= index;
  const open = stage === index;
  const titleW = leg.title.length * 10.4;
  const noteW = leg.note.length * 7.3;
  const w = (open ? Math.max(titleW, noteW) : titleW) + 62;
  const h = open ? 54 : 34;
  const x0 = sx + dx;
  const yc = sy + dy;
  const Icon = MODE_ICON[leg.mode];
  const dark = leg.color !== YELLOW;
  return (
    <motion.g initial={false} animate={shown ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.7 }} transition={{ type: 'spring', stiffness: 300, damping: 22 }}>
      <line x1={sx} y1={sy} x2={x0 + 6} y2={yc} stroke={NAVY} strokeOpacity={0.3} strokeWidth={2} strokeDasharray="2 4" />
      <motion.rect
        initial={false} x={x0}
        animate={{ y: yc - h / 2, width: w, height: h, rx: h / 2 }}
        transition={{ type: 'spring', stiffness: 260, damping: 26 }}
        fill="#fff" stroke={NAVY} strokeOpacity={0.12} strokeWidth={1.5}
        style={{ filter: 'drop-shadow(0 6px 14px rgba(10,37,64,.14))' }}
      />
      <circle cx={x0 + 22} cy={yc} r={14} fill={leg.color} />
      <Icon x={x0 + 14} y={yc - 8} width={16} height={16} color={dark ? '#fff' : NAVY} strokeWidth={2.4} />
      <motion.text
        initial={false} x={x0 + 44}
        animate={{ y: open ? yc - 4 : yc + 5 }}
        fill={NAVY} fontSize="14" fontWeight={800} letterSpacing="1.4"
      >
        {leg.title.toUpperCase()}
      </motion.text>
      <motion.text initial={false} x={x0 + 44} y={yc + 15} animate={{ opacity: open ? 0.7 : 0 }} fill={NAVY} fontSize="12.5" fontWeight={600}>
        {leg.note}
      </motion.text>
    </motion.g>
  );
};

const Finish = ({ done }: { done: boolean }) => {
  const [x, y] = FINISH;
  return (
    <motion.g initial={false} animate={done ? { scale: 1, opacity: 1 } : { scale: 0, opacity: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 13 }}>
      {[0, 1].map((k) => (
        <motion.circle
          key={k} cx={x} cy={y} r={14} fill="none" stroke={BLUE} strokeWidth={3}
          animate={done ? { r: [14, 64], opacity: [0.8, 0] } : { opacity: 0 }}
          transition={{ duration: 2.2, repeat: Infinity, delay: k * 1.1, ease: 'easeOut' }}
        />
      ))}
      {Array.from({ length: 16 }).map((_, i) => {
        const a = (i / 16) * Math.PI * 2;
        return (
          <motion.rect
            key={i} x={x - 4} y={y - 40} width={8} height={8} rx={2}
            fill={[YELLOW, BLUE, '#e0605a', '#7cc6a4'][i % 4]}
            initial={false}
            animate={done ? { x: [0, Math.cos(a) * 100], y: [0, Math.sin(a) * 100 + 40], opacity: [1, 0], rotate: [0, 200] } : { opacity: 0 }}
            transition={{ duration: 1.5, ease: 'easeOut' }}
          />
        );
      })}
      <circle cx={x} cy={y} r={12} fill="#fff" stroke={NAVY} strokeWidth={3} />
      <line x1={x} y1={y} x2={x} y2={y - 80} stroke={NAVY} strokeWidth={3} strokeLinecap="round" />
      <motion.g style={{ originX: `${x}px`, originY: `${y - 80}px` }} animate={{ skewY: [0, -5, 0, 4, 0] }} transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}>
        {Array.from({ length: 12 }).map((_, i) => {
          const c = i % 4;
          const r = Math.floor(i / 4);
          return <rect key={i} x={x + c * 13} y={y - 80 + r * 13} width={13} height={13} fill={(c + r) % 2 ? NAVY : '#fff'} />;
        })}
        <rect x={x} y={y - 80} width={52} height={39} fill="none" stroke={NAVY} strokeWidth={2} />
      </motion.g>
      <rect x={x + 20} y={y - 12} width={88} height={30} rx={15} fill={NAVY} />
      <text x={x + 64} y={y + 8} textAnchor="middle" fill="#fff" fontSize="13" fontWeight={800} letterSpacing="2.5">FINISH</text>
    </motion.g>
  );
};

/** Pulls into the station on hover. */
const Train = ({ x, y, here }: { x: number; y: number; here: boolean }) => (
  <motion.g initial={false} animate={here ? { x: 0, opacity: 1 } : { x: 170, opacity: 0 }} transition={{ type: 'spring', stiffness: 90, damping: 18 }}>
    <g transform={`translate(${x} ${y})`}>
      {[0, 64].map((dx, i) => (
        <g key={dx}>
          <rect x={dx} y={-13} width={60} height={26} rx={i === 0 ? 13 : 6} fill={BLUE} stroke={NAVY} strokeWidth={2.2} />
          {[10, 26, 42].map((wx) => <rect key={wx} x={dx + wx - (i === 0 && wx === 10 ? -2 : 0)} y={-7} width={10} height={8} rx={2} fill="#fff" />)}
        </g>
      ))}
    </g>
  </motion.g>
);

/* ------------------------------------------------------------------ */
/* World                                                               */
/* ------------------------------------------------------------------ */
export const RideGuideWorld = ({ play, progress }: { play: boolean; progress: MotionValue<number> }) => {
  const reduce = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);

  // Viewport fit: user units → pixels (k), a zoom-out on phones, and a nudge towards the route on narrow screens.
  const k = useMotionValue(1);
  const base = useMotionValue(1);
  const focus = useMotionValue(0);
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width: W, height: H } = entry.contentRect;
      if (!W || !H) return;
      const kk = Math.max(W / VB.w, H / VB.h);
      const b = W / kk < 900 ? 0.8 : 1;
      const visible = W / (kk * b);
      k.set(kk);
      base.set(b);
      // keep the route's far end (x ≈ 1580) on screen when the frame is narrower than 16:9
      focus.set(Math.min(340, Math.max(0, 780 - visible / 2)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [k, base, focus]);

  // Cursor parallax.
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 45, damping: 16, mass: 0.9 });
  const sy = useSpring(my, { stiffness: 45, damping: 16, mass: 0.9 });
  useEffect(() => {
    if (reduce) return;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const r = rootRef.current?.getBoundingClientRect();
      if (!r || e.clientY < r.top || e.clientY > r.bottom) return;
      mx.set(((e.clientX - r.left) / r.width) * 2 - 1);
      my.set(((e.clientY - r.top) / r.height) * 2 - 1);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [reduce, mx, my]);

  // The journey: one clock (j, 0–1) drives every leg, the traveller and the callouts.
  const j = useMotionValue(0);
  const legPaths = useRef<(SVGPathElement | null)[]>([]);
  const tx = useMotionValue(LEGS[0].pts[0][0]);
  const ty = useMotionValue(LEGS[0].pts[0][1]);
  const [stage, setStage] = useState(-1);
  useEffect(() => {
    if (!play) return;
    if (reduce) {
      j.set(1);
      return;
    }
    j.set(0);
    const run = animate(j, 1, { duration: JOURNEY_S, delay: 1, ease: 'linear' });
    return () => run.stop();
  }, [play, reduce, j]);
  useMotionValueEvent(j, 'change', (v) => {
    let i = BOUNDS.findIndex(([, b]) => v < b);
    if (i === -1) i = LEGS.length - 1;
    const [a, b] = BOUNDS[i];
    const p = legPaths.current[i];
    if (p) {
      const pt = p.getPointAtLength(p.getTotalLength() * easeInOut(clamp01((v - a) / (b - a))));
      tx.set(pt.x);
      ty.set(pt.y);
    }
    setStage(v >= 1 ? LEGS.length : i);
  });
  const leg = LEGS[Math.min(Math.max(stage, 0), LEGS.length - 1)];
  const TravellerIcon = MODE_ICON[leg.mode];
  const done = stage >= LEGS.length;

  // Camera: drifts after the traveller during the journey, then follows the blue line to B as you scroll.
  const pe = useTransform(progress, (v) => (reduce ? 0 : easeInOut(clamp01(v / 0.92))));
  const zoom = (p: number) => 1 - 0.08 * Math.sin(Math.PI * p);
  const camS = useTransform([pe, base] as MotionValue<number>[], (v: number[]) => v[1] * zoom(v[0]));
  const camX = useTransform([tx, pe, k, base, focus] as MotionValue<number>[], (v: number[]) => {
    const [x, p, kk, b, f] = v;
    const cx = 800 + f * (1 - p) + (x - 1080) * 0.1 * (1 - p) + PAN.x * p;
    return -(cx - 800) * kk * b * zoom(p);
  });
  const camY = useTransform([ty, pe, k, base] as MotionValue<number>[], (v: number[]) => {
    const [y, p, kk, b] = v;
    const cy = 450 + (y - 640) * 0.1 * (1 - p) + PAN.y * p;
    return -(cy - 450) * kk * b * zoom(p);
  });

  // The blue line keeps going: drawn ahead of the camera as you scroll, with a train riding its tip.
  const onward = useTransform(progress, [0.04, 0.82], [0, 1], { clamp: true });
  const onwardVis = useTransform(onward, (v) => (v > 0.002 ? 1 : 0));
  const onwardRef = useRef<SVGPathElement>(null);
  const ox = useMotionValue(ONWARD[0][0]);
  const oy = useMotionValue(ONWARD[0][1]);
  useMotionValueEvent(onward, 'change', (v) => {
    const p = onwardRef.current;
    if (!p) return;
    const pt = p.getPointAtLength(p.getTotalLength() * v);
    ox.set(pt.x);
    oy.set(pt.y);
  });
  const arrived = useTransform(progress, [0.8, 0.9], [0, 1]);

  const [active, setActive] = useState<string | null>(null);

  return (
    <div ref={rootRef} className="absolute inset-0 overflow-hidden" style={{ background: PAPER }}>
      <motion.div
        className="absolute inset-0"
        initial={{ scale: reduce ? 1 : 1.1, opacity: 0 }}
        animate={play ? { scale: 1, opacity: 1 } : {}}
        transition={{ duration: 1.8, ease: EASE }}
      >
        <motion.div className="absolute inset-0 will-change-transform" style={{ x: camX, y: camY, scale: camS }}>
          <Layer sx={sx} sy={sy} depth={7}>
            <Ground />
          </Layer>

          <Layer sx={sx} sy={sy} depth={12} className={play ? 'rg-play' : ''}>
            <style>{POP_CSS}</style>
            <Buildings play={play} active={active} setActive={setActive} />
          </Layer>

          <Layer sx={sx} sy={sy} depth={7}>
            <defs>
              <filter id="rg-glow" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="5" result="b" />
                <feMerge>
                  <feMergeNode in="b" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            {/* the whole trip, faintly, before it's travelled */}
            <motion.g initial={{ opacity: 0 }} animate={play ? { opacity: 1 } : {}} transition={{ delay: 0.6, duration: 0.8 }}>
              {LEG_D.map((d, i) => (
                <path key={i} d={d} fill="none" stroke={NAVY} strokeOpacity={0.18} strokeWidth={4} strokeDasharray="2 10" strokeLinecap="round" />
              ))}
            </motion.g>

            <path ref={onwardRef} d={ONWARD_D} fill="none" stroke="none" />
            <motion.path d={ONWARD_D} fill="none" stroke="#fff" strokeWidth={21} strokeLinecap="round" strokeLinejoin="round" style={{ pathLength: onward, opacity: onwardVis }} />
            <motion.path d={ONWARD_D} fill="none" stroke={BLUE} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" filter="url(#rg-glow)" style={{ pathLength: onward, opacity: onwardVis }} />

            {LEGS.map((_, i) => (
              <Leg key={i} index={i} j={j} geomRef={(el) => { legPaths.current[i] = el; }} />
            ))}

            <Train x={1150} y={540} here={active === 'station'} />
            <Train x={2440} y={250} here={active === 'bstation'} />

            {LEGS.map((l, i) => (
              <motion.circle
                key={i} cx={l.pts[0][0]} cy={l.pts[0][1]} r={10} fill="#fff" stroke={NAVY} strokeWidth={3}
                initial={false} animate={{ scale: stage >= i ? 1 : 0 }} transition={{ type: 'spring', stiffness: 320, damping: 16 }}
              />
            ))}
            <motion.g style={{ opacity: arrived, scale: arrived }}>
              <circle cx={2400} cy={250} r={12} fill="#fff" stroke={NAVY} strokeWidth={3} />
              <motion.circle cx={2400} cy={250} r={12} fill="none" stroke={BLUE} strokeWidth={3} animate={{ r: [12, 46], opacity: [0.8, 0] }} transition={{ duration: 2, repeat: Infinity }} />
            </motion.g>

            <Finish done={done} />
            {LEGS.map((_, i) => <Callout key={i} index={i} stage={stage} />)}

            <motion.g style={{ x: ox, y: oy, opacity: onwardVis }}>
              <circle r={16} fill={BLUE} stroke="#fff" strokeWidth={4} />
              <TrainFront x={-8} y={-8} width={16} height={16} color="#fff" strokeWidth={2.4} />
            </motion.g>
            <motion.g style={{ x: tx, y: ty }} initial={{ opacity: 0 }} animate={{ opacity: stage >= 0 && !done ? 1 : 0 }}>
              <motion.circle r={28} fill={leg.color} opacity={0.22} animate={{ scale: [1, 1.3, 1] }} transition={{ duration: 1.4, repeat: Infinity }} />
              <circle r={16} fill={leg.color} stroke="#fff" strokeWidth={4} />
              <TravellerIcon x={-8} y={-8} width={16} height={16} color={leg.color === YELLOW ? NAVY : '#fff'} strokeWidth={2.4} />
            </motion.g>
          </Layer>

          <Layer sx={sx} sy={sy} depth={26}>
            <Foreground />
          </Layer>
        </motion.div>
      </motion.div>
    </div>
  );
};

/* Foreground: the nearest things, which move most -------------------- */
const BigTree = ({ x, y, r, c }: { x: number; y: number; r: number; c: string }) => (
  <g>
    <ellipse cx={x + 10} cy={y + 4} rx={r} ry={r * 0.3} fill={NAVY} opacity={0.1} />
    <rect x={x - 4} y={y - r * 0.8} width={8} height={r * 0.8} fill="#8b5e3c" />
    <circle cx={x} cy={y - r * 1.3} r={r} fill={c} stroke={NAVY} strokeOpacity={0.3} strokeWidth={2} />
    <circle cx={x - r * 0.35} cy={y - r * 1.65} r={r * 0.4} fill="#fff" opacity={0.2} />
  </g>
);

const Balloon = ({ x, y, body, stripe, drift }: { x: number; y: number; body: string; stripe: string; drift: number }) => (
  <motion.g animate={{ y: [0, -16, 0], x: [0, drift, 0] }} transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}>
    <g transform={`translate(${x} ${y})`}>
      <path d="M0 -60 C 40 -60 44 -14 10 16 H-10 C -44 -14 -40 -60 0 -60 Z" fill={body} {...ink} />
      <path d="M0 -60 C 14 -60 16 -14 4 16 M0 -60 C -14 -60 -16 -14 -4 16" fill="none" stroke={stripe} strokeWidth={3} />
      <path d="M-10 16 L-8 30 M10 16 L8 30" stroke={NAVY} strokeWidth={2} />
      <rect x={-10} y={30} width={20} height={14} rx={3} fill="#8b5e3c" {...ink} />
    </g>
  </motion.g>
);

const Foreground = () => (
  <g>
    <motion.g animate={{ x: [-200, 3400] }} transition={{ duration: 46, repeat: Infinity, ease: 'linear' }}>
      {[[0, 70], [26, 58], [50, 78]].map(([x, y], i) => (
        <motion.path
          key={i} d={`M${x} ${y} q8 -8 14 0 q6 -8 14 0`} fill="none" stroke={NAVY} strokeWidth={2.2} strokeLinecap="round"
          animate={{ y: [0, -4, 0] }} transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.2 }}
        />
      ))}
    </motion.g>
    <Balloon x={830} y={140} body={YELLOW} stripe="#e0605a" drift={14} />
    <Balloon x={2100} y={60} body="#7cc6a4" stripe="#fff" drift={-12} />
    <BigTree x={1652} y={812} r={46} c="#58ad66" />
    <BigTree x={1596} y={950} r={40} c="#6cbf73" />
    <BigTree x={940} y={-6} r={38} c="#4f9e64" />
    <BigTree x={2475} y={840} r={46} c="#6cbf73" />
    <BigTree x={3170} y={790} r={44} c="#58ad66" />
  </g>
);
