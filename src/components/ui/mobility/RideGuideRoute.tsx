import { useEffect, useRef, useState } from 'react';
import { animate, easeInOut, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform } from 'framer-motion';
import type { MotionValue } from 'framer-motion';
import { Footprints, TrainFront, Zap } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { project } from './scene';
import type { MapLayout } from './MobilityNetwork';

/**
 * The AI RideGuide journey, drawn over the hero's city (MobilityNetwork) along its own streets and GO
 * line: Walk → SCOOTY → Transit → Walk. Points are ground positions in the city's world units and are
 * projected with the same isometric camera, so the route sits on the roads at every screen size.
 */

const NAVY = '#0a2540';
const BLUE = '#3b82f6';
const YELLOW = '#FEC001';

type Pt = readonly [number, number];
type Mode = 'walk' | 'scooty' | 'transit';
type LegDef = {
  mode: Mode;
  title: string;
  note: string;
  color: string;
  /** World points, all on street centre lines (multiples of 112), so every leg stays on the roads. */
  world: Pt[];
  weight: number;
  /** Callout anchor relative to the leg's start, in map units; `alignEnd` grows the pill leftwards. */
  callout: Pt;
  alignEnd?: boolean;
};

const LEG_DEFS: LegDef[] = [
  // Crosses the city from the west edge to the east, stepping up a block at a time.
  { mode: 'walk', title: 'Walk', note: 'To a nearby SCOOTY', color: NAVY, world: [[-112, 448], [0, 448]], weight: 0.14, callout: [4, -50] },
  { mode: 'scooty', title: 'SCOOTY', note: 'Ride the first kilometre', color: YELLOW, world: [[0, 448], [224, 448], [224, 224], [336, 224]], weight: 0.36, callout: [30, -52] },
  { mode: 'transit', title: 'Transit', note: 'Connect to regional transit', color: BLUE, world: [[336, 224], [560, 224], [560, 112]], weight: 0.32, callout: [-20, 52], alignEnd: true },
  { mode: 'walk', title: 'Walk', note: 'The last few steps', color: NAVY, world: [[560, 112], [672, 112]], weight: 0.18, callout: [-20, -54], alignEnd: true },
];

const toScreen = ([x, y]: Pt): Pt => {
  const p = project({ x, y });
  return [p.x, p.y];
};

/** A polyline with rounded corners, so the route turns like the streets do. */
const rounded = (pts: readonly Pt[], r = 22) => {
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]];
    const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const rr = Math.min(r, l1 / 2, l2 / 2);
    const p1 = [b[0] - ((b[0] - a[0]) / l1) * rr, b[1] - ((b[1] - a[1]) / l1) * rr];
    const p2 = [b[0] + ((c[0] - b[0]) / l2) * rr, b[1] + ((c[1] - b[1]) / l2) * rr];
    d += ` L${p1[0].toFixed(1)} ${p1[1].toFixed(1)} Q${b[0].toFixed(1)} ${b[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  const z = pts[pts.length - 1];
  return `${d} L${z[0].toFixed(1)} ${z[1].toFixed(1)}`;
};

/** The whole trip in world units, for MobilityNetwork's `clearRoute`. */
export const RIDEGUIDE_PATH = LEG_DEFS.flatMap((l, i) => (i ? l.world.slice(1) : l.world)).map(([x, y]) => ({ x, y }));

const LEGS = LEG_DEFS.map((l) => {
  const pts = l.world.map(toScreen);
  return { ...l, pts, d: rounded(pts) };
});
const BOUNDS = LEGS.reduce<[number, number][]>((acc, l) => {
  const a = acc.length ? acc[acc.length - 1][1] : 0;
  return [...acc, [a, a + l.weight]];
}, []);
const FINISH = LEGS[LEGS.length - 1].pts[LEGS[LEGS.length - 1].pts.length - 1];
const JOURNEY_S = 7.5;
const MODE_ICON: Record<Mode, LucideIcon> = { walk: Footprints, scooty: Zap, transit: TrainFront };
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** Where the journey sits on the map, for MobilityNetwork's `focus`. */
export const RIDEGUIDE_FOCUS = (() => {
  const all = LEGS.flatMap((l) => l.pts);
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]);
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
})();

const Leg = ({ index, j, geomRef }: { index: number; j: MotionValue<number>; geomRef: (el: SVGPathElement | null) => void }) => {
  const [a, b] = BOUNDS[index];
  const len = useTransform(j, [a, b], [0, 1], { clamp: true, ease: easeInOut });
  const vis = useTransform(len, (v) => (v > 0.002 ? 1 : 0));
  const { mode, color, d } = LEGS[index];
  if (mode === 'walk') {
    const id = `rgr-walk-${index}`;
    return (
      <g>
        <path ref={geomRef} d={d} fill="none" stroke="none" />
        <mask id={id} maskUnits="userSpaceOnUse" x={-2000} y={-2000} width={6000} height={6000}>
          <motion.path d={d} fill="none" stroke="#fff" strokeWidth={18} strokeLinecap="round" strokeLinejoin="round" style={{ pathLength: len, opacity: vis }} />
        </mask>
        <g mask={`url(#${id})`}>
          <path d={d} fill="none" stroke="#fff" strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" />
          <path d={d} fill="none" stroke={NAVY} strokeWidth={4.5} strokeDasharray="0.1 9" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </g>
    );
  }
  return (
    <g>
      <path ref={geomRef} d={d} fill="none" stroke="none" />
      <motion.path d={d} fill="none" stroke="#fff" strokeWidth={14} strokeLinecap="round" strokeLinejoin="round" style={{ pathLength: len, opacity: vis }} />
      <motion.path d={d} fill="none" stroke={color} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" filter="url(#rgr-glow)" style={{ pathLength: len, opacity: vis }} />
    </g>
  );
};

const Callout = ({ index, stage }: { index: number; stage: number }) => {
  const leg = LEGS[index];
  const [sx, sy] = leg.pts[0];
  const [dx, dy] = leg.callout;
  const shown = stage >= index;
  const open = stage === index;
  const titleW = leg.title.length * 9;
  const noteW = leg.note.length * 6.3;
  const w = (open ? Math.max(titleW, noteW) : titleW) + 54;
  const h = open ? 46 : 30;
  const x0 = leg.alignEnd ? sx + dx - w : sx + dx;
  const yc = sy + dy;
  const Icon = MODE_ICON[leg.mode];
  const dark = leg.color !== YELLOW;
  return (
    <motion.g initial={false} animate={shown ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.7 }} transition={{ type: 'spring', stiffness: 300, damping: 22 }}>
      <line x1={sx} y1={sy} x2={leg.alignEnd ? sx + dx - 6 : x0 + 6} y2={yc} stroke="#fff" strokeOpacity={0.55} strokeWidth={1.6} strokeDasharray="2 4" />
      <motion.rect
        initial={false}
        animate={{ x: x0, y: yc - h / 2, width: w, height: h, rx: h / 2 }}
        transition={{ type: 'spring', stiffness: 260, damping: 26 }}
        fill="#fffdf3" stroke={NAVY} strokeOpacity={0.14} strokeWidth={1.2}
        style={{ filter: 'drop-shadow(0 5px 12px rgba(10,37,64,.22))' }}
      />
      <motion.g initial={false} animate={{ x: x0 }} transition={{ type: 'spring', stiffness: 260, damping: 26 }}>
        <circle cx={19} cy={yc} r={12} fill={leg.color} />
        <Icon x={12} y={yc - 7} width={14} height={14} color={dark ? '#fff' : NAVY} strokeWidth={2.4} />
        <motion.text initial={false} x={38} animate={{ y: open ? yc - 3 : yc + 4.5 }} fill={NAVY} fontSize="12" fontWeight={800} letterSpacing="1.2">
          {leg.title.toUpperCase()}
        </motion.text>
        <motion.text initial={false} x={38} y={yc + 13} animate={{ opacity: open ? 0.72 : 0 }} fill={NAVY} fontSize="11" fontWeight={600}>
          {leg.note}
        </motion.text>
      </motion.g>
    </motion.g>
  );
};

const Finish = ({ done }: { done: boolean }) => {
  const [x, y] = FINISH;
  return (
    <motion.g initial={false} animate={done ? { scale: 1, opacity: 1 } : { scale: 0, opacity: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 13 }} style={{ originX: `${x}px`, originY: `${y}px` }}>
      {[0, 1].map((k) => (
        <motion.circle
          key={k} cx={x} cy={y} r={10} fill="none" stroke={BLUE} strokeWidth={2.5}
          animate={done ? { r: [10, 46], opacity: [0.85, 0] } : { opacity: 0 }}
          transition={{ duration: 2.2, repeat: Infinity, delay: k * 1.1, ease: 'easeOut' }}
        />
      ))}
      {Array.from({ length: 14 }).map((_, i) => {
        const a = (i / 14) * Math.PI * 2;
        return (
          <motion.rect
            key={i} x={x - 3} y={y - 30} width={6} height={6} rx={1.5}
            fill={[YELLOW, BLUE, '#e0605a', '#7cc6a4'][i % 4]}
            initial={false}
            animate={done ? { x: [0, Math.cos(a) * 72], y: [0, Math.sin(a) * 72 + 30], opacity: [1, 0], rotate: [0, 200] } : { opacity: 0 }}
            transition={{ duration: 1.5, ease: 'easeOut' }}
          />
        );
      })}
      <circle cx={x} cy={y} r={9} fill="#fff" stroke={NAVY} strokeWidth={2.5} />
      <line x1={x} y1={y} x2={x} y2={y - 60} stroke="#e8edf5" strokeWidth={2.5} strokeLinecap="round" />
      <motion.g style={{ originX: `${x}px`, originY: `${y - 60}px` }} animate={{ skewY: [0, -5, 0, 4, 0] }} transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}>
        {Array.from({ length: 12 }).map((_, i) => {
          const c = i % 4;
          const r = Math.floor(i / 4);
          return <rect key={i} x={x + c * 10} y={y - 60 + r * 10} width={10} height={10} fill={(c + r) % 2 ? NAVY : '#fff'} />;
        })}
        <rect x={x} y={y - 60} width={40} height={30} fill="none" stroke={NAVY} strokeWidth={1.6} />
      </motion.g>
      <rect x={x + 14} y={y - 10} width={72} height={24} rx={12} fill={NAVY} />
      <text x={x + 50} y={y + 6} textAnchor="middle" fill="#fff" fontSize="11" fontWeight={800} letterSpacing="2.2">FINISH</text>
    </motion.g>
  );
};

/** The journey overlay. `layout` comes from MobilityNetwork's `onLayout`, so both share one camera. */
export const RideGuideRoute = ({ play, layout }: { play: boolean; layout: MapLayout | null }) => {
  const reduce = useReducedMotion();

  // One clock (j, 0–1) drives every leg, the traveller and the callouts.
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

  if (!layout) return null;
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute inset-0 h-full w-full"
      viewBox={`0 0 ${layout.width} ${layout.height}`}
      preserveAspectRatio="none"
    >
      <defs>
        <filter id="rgr-glow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="3.5" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <g transform={`translate(${layout.offsetX} ${layout.offsetY}) scale(${layout.scale})`}>
        {/* the whole trip, faintly, before it's travelled */}
        <motion.g initial={{ opacity: 0 }} animate={play ? { opacity: 1 } : {}} transition={{ delay: 0.6, duration: 0.8 }}>
          {LEGS.map((l, i) => (
            <path key={i} d={l.d} fill="none" stroke="#fff" strokeOpacity={0.35} strokeWidth={3} strokeDasharray="2 8" strokeLinecap="round" />
          ))}
        </motion.g>

        {LEGS.map((_, i) => (
          <Leg key={i} index={i} j={j} geomRef={(el) => { legPaths.current[i] = el; }} />
        ))}

        {LEGS.map((l, i) => (
          <motion.circle
            key={i} cx={l.pts[0][0]} cy={l.pts[0][1]} r={7} fill="#fff" stroke={NAVY} strokeWidth={2.5}
            style={{ originX: `${l.pts[0][0]}px`, originY: `${l.pts[0][1]}px` }}
            initial={false} animate={{ scale: stage >= i ? 1 : 0 }} transition={{ type: 'spring', stiffness: 320, damping: 16 }}
          />
        ))}

        <Finish done={done} />
        {LEGS.map((_, i) => <Callout key={i} index={i} stage={stage} />)}

        <motion.g style={{ x: tx, y: ty }} initial={{ opacity: 0 }} animate={{ opacity: stage >= 0 && !done ? 1 : 0 }}>
          <motion.circle r={20} fill={leg.color} opacity={0.25} animate={{ scale: [1, 1.3, 1] }} transition={{ duration: 1.4, repeat: Infinity }} />
          <circle r={12} fill={leg.color} stroke="#fff" strokeWidth={3} />
          <TravellerIcon x={-7} y={-7} width={14} height={14} color={leg.color === YELLOW ? NAVY : '#fff'} strokeWidth={2.4} />
        </motion.g>
      </g>
    </svg>
  );
};
