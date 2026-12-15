import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode, Ref } from 'react';
import { AnimatePresence, animate, motion, useReducedMotion } from 'framer-motion';
import { useInView } from 'react-intersection-observer';
import { ArrowDown, ArrowRight, Bike, BusFront, Check, ChevronDown, ChevronRight, Clock, Filter, Footprints, MapPin, Pause, Play, TrainFront } from 'lucide-react';
import { Tap } from './Tap';
import { ARTERIALS, BLOOR_YONGE, EGLINTON, FINCH, GO_RH, HOME, ISLANDS, LAKE, LINE1_SOUTH, LINE1_WEST, LINE2, OLD_CUMMER, UNION, VIVA_BLUE, rideAt, toD } from './storyMap';
import type { Pt } from './storyMap';

/*
 * Plan. Connect. Go., done rather than described: one trip from the RideGuide 2.0 prototype's sample morning,
 * drawn live in RideGuide's own design (its type, colours, sheet, plan rows and status band). A rider at Finch
 * asks for "Union by 9, happy to cycle", compares the ways there, picks Line 1, walks to the platform, rides
 * fifteen stops and gets off at Union. Times and lines are sample data.
 */

const FONT = "'Radio Canada', ui-sans-serif, system-ui, sans-serif";
const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

/** RideGuide's light theme, from the kit's tokens. */
const K = {
  page: '#F6F5F2',
  card: '#FFFFFF',
  sunken: '#EFEEEA',
  inverse: '#1D1C1A',
  hairline: '#DFDEDA',
  strong: '#C9C7C3',
  band: '#E6E5E1',
  ink: '#1D1C1A',
  ink2: '#52504B',
  ink3: '#69665F',
  live: '#04747E',
  liveTint: '#E3EEEF',
  you: '#2F59AB',
  land: '#FBF7EF',
  water: '#E1DDD9',
  roadEdge: '#EEE7D8',
  l1: '#F2BB31',
  l1Stroke: '#B5820C',
  l1Tint: '#FDF7E6',
  l1OnSoft: '#3D341D',
  l2: '#2E7B3F',
  go: '#0E6753',
  viva: '#1D60AD',
  bus: '#4B5763',
};
const FLOAT = '0 1px 2px rgba(29,28,26,.06), 0 6px 18px rgba(29,28,26,.10)';

const clock = (m: number) => `${Math.floor(m / 60)}:${String(Math.round(m) % 60).padStart(2, '0')}`;
const lerp = (a: Pt, b: Pt, f: number): Pt => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];

const QUERY = 'Union by 9, happy to cycle';

/* ── The script ───────────────────────────────────────────────────────────────────────────────── */

type BeatId = 'ask' | 'type' | 'send' | 'understood' | 'plans' | 'pick' | 'trip' | 'walk' | 'board' | 'ride' | 'arrive';

/** Each beat with how long it holds, and which of Plan, Connect and Go it belongs to. */
const BEATS: { id: BeatId; ms: number; step: number }[] = [
  { id: 'ask', ms: 1100, step: 0 },
  { id: 'type', ms: 2600, step: 0 },
  { id: 'send', ms: 900, step: 0 },
  { id: 'understood', ms: 2300, step: 0 },
  { id: 'plans', ms: 2900, step: 1 },
  { id: 'pick', ms: 1500, step: 1 },
  { id: 'trip', ms: 3100, step: 1 },
  { id: 'walk', ms: 2800, step: 2 },
  { id: 'board', ms: 2100, step: 2 },
  { id: 'ride', ms: 5800, step: 2 },
  { id: 'arrive', ms: 3600, step: 2 },
];
const AT = Object.fromEntries(BEATS.map((b, i) => [b.id, i])) as Record<BeatId, number>;

/** Where you and your train are on the map, `p` of the way through a beat. */
const poseAt = (id: BeatId, p: number): { you: Pt | null; train: Pt | null; t?: number } => {
  switch (id) {
    case 'walk':
      return { you: lerp(HOME, FINCH, p), train: null };
    case 'board':
      return { you: FINCH, train: FINCH };
    case 'ride': {
      const t = 482 + 30 * p;
      return { you: null, train: rideAt(t).at, t };
    }
    case 'arrive':
      return { you: UNION, train: null };
    default:
      return { you: HOME, train: null };
  }
};

/** The prototype's three plans for Finch to Union, arrive by 9:00, bike OK. */
type PlanLeg =
  | { kind: 'walk' | 'wait' | 'cycle'; from: number; to: number }
  | { kind: 'ride'; from: number; to: number; fill: string; on: string; label: string; bus?: boolean };
const PLANS: { key: string; tag?: string; leave: number; arrive: number; legs: PlanLeg[] }[] = [
  {
    key: 'line1',
    tag: 'Fastest',
    leave: 480,
    arrive: 512,
    legs: [
      { kind: 'walk', from: 480, to: 482 },
      { kind: 'ride', from: 482, to: 512, fill: K.l1, on: K.ink, label: '1' },
    ],
  },
  {
    key: 'bikego',
    leave: 480,
    arrive: 540,
    legs: [
      { kind: 'cycle', from: 480, to: 499 },
      { kind: 'wait', from: 499, to: 503 },
      { kind: 'ride', from: 503, to: 540, fill: K.go, on: '#FFFFFF', label: 'RH' },
    ],
  },
  {
    key: 'bus97',
    leave: 484,
    arrive: 529,
    legs: [
      { kind: 'walk', from: 484, to: 486 },
      { kind: 'ride', from: 486, to: 502, fill: K.bus, on: '#FFFFFF', label: '97', bus: true },
      { kind: 'walk', from: 502, to: 505 },
      { kind: 'ride', from: 505, to: 529, fill: K.l1, on: K.ink, label: '1' },
    ],
  },
];
const pct = (m: number) => ((m - 480) / 60) * 100; // the plans' axis: 8:00 to 9:00

/* ── Layout: a floating sheet beside the map when there's room, a bottom sheet when there isn't ──── */

const SHEET_H = 356;
const layoutFor = (w: number, h: number) => {
  const wide = w >= 720;
  const sheet = wide
    ? { left: 16, top: 16, width: Math.min(372, Math.round(w * 0.42)), height: h - 32 }
    : { left: 0, top: h - SHEET_H, width: w, height: SHEET_H };
  const free = wide ? { x: sheet.left + sheet.width, y: 0, w: w - sheet.left - sheet.width, h } : { x: 0, y: 0, w, h: h - SHEET_H + 20 };
  // Fit Finch, Old Cummer GO, the GO line and Union into the map that shows.
  const box = { x0: 400, x1: 575, y0: 55, y1: 512 };
  const s = Math.max(0.2, Math.min((free.h - (wide ? 120 : 76)) / (box.y1 - box.y0), (free.w - 230) / (box.x1 - box.x0)));
  const tx = free.x + free.w / 2 - ((box.x0 + box.x1) / 2) * s;
  const ty = free.y + free.h / 2 - ((box.y0 + box.y1) / 2) * s + (wide ? 8 : 2);
  return { wide, sheet, free, s, tx, ty };
};
type Layout = ReturnType<typeof layoutFor>;

/* ── The map ──────────────────────────────────────────────────────────────────────────────────── */

const Label = ({ at: [x, y], side = 'left', children }: { at: Pt; side?: 'left' | 'right'; children: ReactNode }) => (
  <text
    x={side === 'left' ? x - 11 : x + 11}
    y={y + 4.5}
    textAnchor={side === 'left' ? 'end' : 'start'}
    fontSize="13"
    fontWeight="700"
    fill={K.ink}
    stroke={K.land}
    strokeWidth="3.5"
    strokeLinejoin="round"
    paintOrder="stroke"
  >
    {children}
  </text>
);

const MapLayer = ({ layout, beat, youRef, trainRef, still }: { layout: Layout; beat: number; youRef: Ref<SVGGElement>; trainRef: Ref<SVGGElement>; still: boolean }) => {
  const { s, tx, ty } = layout;
  const sc = ([x, y]: Pt): Pt => [tx + x * s, ty + y * s];
  const px = (n: number) => n / s; // a width in screen pixels, inside the scaled map
  const comparing = beat >= AT.plans && beat < AT.trip;
  const routeOn = beat >= AT.plans;
  const pinOn = beat >= AT.understood;
  const walkOn = beat >= AT.understood && beat <= AT.walk;
  const [finch, union, eglinton, bloor, cummer, home] = [FINCH, UNION, EGLINTON, BLOOR_YONGE, OLD_CUMMER, HOME].map(sc);
  const route = toD(LINE1_SOUTH.map((st) => st.at));

  return (
    <svg className="absolute inset-0 h-full w-full" style={{ fontFamily: FONT }}>
      <defs>
        <pattern id="rg-story-streets" width="13.4" height="13.4" patternUnits="userSpaceOnUse" patternTransform="rotate(-16)">
          <path d="M0 0H13.4M0 0V13.4" stroke="#FFFFFF" strokeWidth="1.3" fill="none" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={K.land} />

      <g transform={`translate(${tx.toFixed(1)} ${ty.toFixed(1)}) scale(${s.toFixed(4)})`}>
        <rect x={-700} y={-700} width={2400} height={2000} fill="url(#rg-story-streets)" opacity={0.6} />
        {ARTERIALS.map(([a, b], i) => (
          <g key={i}>
            <path d={toD([a, b])} stroke={K.roadEdge} strokeWidth={px(5)} fill="none" />
            <path d={toD([a, b])} stroke="#FFFFFF" strokeWidth={px(3)} fill="none" />
          </g>
        ))}
        <path d={`${toD(LAKE)}Z`} fill={K.water} />
        <path d={`${toD(ISLANDS)}Z`} fill={K.land} />

        {/* The network, quiet, with the trip's own line drawn over it once there's a plan. */}
        <path d={toD(LINE2)} stroke={K.l2} strokeOpacity={0.35} strokeWidth={px(4)} fill="none" strokeLinejoin="round" />
        <path d={toD(VIVA_BLUE)} stroke={K.viva} strokeOpacity={0.35} strokeWidth={px(4)} fill="none" strokeLinejoin="round" />
        <path d={toD(LINE1_WEST)} stroke={K.l1} strokeOpacity={0.4} strokeWidth={px(5)} fill="none" strokeLinejoin="round" />
        <path d={route} stroke={K.l1} strokeOpacity={0.4} strokeWidth={px(5)} fill="none" strokeLinejoin="round" />
        <motion.path
          d={toD(GO_RH)}
          stroke={K.go}
          strokeWidth={px(4)}
          fill="none"
          strokeLinejoin="round"
          initial={false}
          animate={{ strokeOpacity: comparing ? (beat === AT.pick ? 0.2 : 0.8) : 0.3 }}
          transition={{ duration: 0.5, delay: beat === AT.pick ? 0.45 : 0 }}
        />
        {[{ stroke: K.l1Stroke, width: 9 }, { stroke: K.l1, width: 6 }].map((line) => (
          <motion.path
            key={line.width}
            d={route}
            stroke={line.stroke}
            strokeWidth={px(line.width)}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={false}
            animate={{ pathLength: routeOn ? 1 : 0, opacity: routeOn ? 1 : 0 }}
            transition={{ duration: still ? 0 : routeOn ? 1.3 : 0.4, ease: EASE }}
          />
        ))}
      </g>

      {/* Bike to the GO, while the plans are compared. */}
      <motion.line
        x1={home[0]} y1={home[1]} x2={cummer[0]} y2={cummer[1]}
        stroke={K.ink} strokeWidth="3.5" strokeLinecap="round" strokeDasharray="0 7"
        initial={false}
        animate={{ opacity: comparing && beat !== AT.pick ? 0.75 : 0 }}
        transition={{ duration: 0.4 }}
      />
      {/* The walk to the platform. */}
      <motion.line
        x1={home[0]} y1={home[1]} x2={finch[0]} y2={finch[1]}
        stroke={K.ink} strokeWidth="3.5" strokeLinecap="round" strokeDasharray="0 7"
        initial={false}
        animate={{ opacity: walkOn ? 0.8 : 0 }}
        transition={{ duration: 0.4 }}
      />

      <motion.g initial={false} animate={{ opacity: comparing ? 1 : 0 }} transition={{ duration: 0.4 }}>
        <circle cx={cummer[0]} cy={cummer[1]} r="5" fill="#FFFFFF" stroke={K.go} strokeWidth="2.5" />
        <Label at={cummer} side="right">Old Cummer GO</Label>
      </motion.g>
      <circle cx={eglinton[0]} cy={eglinton[1]} r="3.5" fill="#FFFFFF" stroke={K.l1Stroke} strokeWidth="2" />
      <circle cx={bloor[0]} cy={bloor[1]} r="7" fill="#FFFFFF" stroke={K.ink} strokeWidth="3" />
      <circle cx={finch[0]} cy={finch[1]} r="5" fill="#FFFFFF" stroke={K.l1Stroke} strokeWidth="2.5" />
      <circle cx={union[0]} cy={union[1]} r="7" fill={K.l1} stroke="#FFFFFF" strokeWidth="2" />
      <Label at={finch}>Finch</Label>
      <Label at={eglinton}>Eglinton</Label>
      <Label at={bloor}>Bloor–Yonge</Label>
      <Label at={union} side="right">Union</Label>

      {/* Where you asked to go. */}
      <g transform={`translate(${union[0].toFixed(1)} ${union[1].toFixed(1)})`}>
        <motion.g initial={false} animate={{ opacity: pinOn ? 1 : 0, y: pinOn ? 0 : -16 }} transition={{ duration: 0.5, ease: EASE }}>
          <path d="M0 -6 L-7.4 -17 A9 9 0 1 1 7.4 -17 Z" fill={K.ink} />
          <circle cy={-22.1} r="3.4" fill="#FFFFFF" />
        </motion.g>
      </g>

      {/* Your train: Line 1's colour, its number, and a glow, because it's yours. */}
      <g ref={trainRef} style={{ opacity: 0, transition: 'opacity .35s' }}>
        <circle r="21" fill={K.l1} opacity="0.25" />
        <circle r="12.5" fill="#FFFFFF" />
        <circle r="11" fill={K.l1} />
        <text y="4.6" textAnchor="middle" fontSize="13" fontWeight="700" fill={K.ink}>1</text>
      </g>

      {/* You: a blue disc in a white ring. */}
      <g ref={youRef} style={{ opacity: 0, transition: 'opacity .35s' }}>
        {!still && <motion.circle r={11} fill="none" stroke={K.you} strokeWidth={2} animate={{ r: [11, 26], opacity: [0.45, 0] }} transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }} />}
        <circle r="17.6" fill={K.you} opacity="0.16" />
        <circle r="11" fill="#FFFFFF" />
        <circle r="8" fill={K.you} />
      </g>
    </svg>
  );
};

/* ── The sheet's parts ────────────────────────────────────────────────────────────────────────── */

const Bead = () => (
  <svg width="16" height="14" viewBox="0 0 16 14" aria-hidden className="flex-shrink-0">
    <path d="M1 7h14" stroke={K.live} strokeWidth="2" strokeLinecap="round" />
    <circle cx="8" cy="7" r="3.4" fill={K.live} />
  </svg>
);

const Caret = () => (
  <motion.span className="ml-px inline-block h-[20px] w-[2px] translate-y-[3px]" style={{ background: K.ink }} animate={{ opacity: [1, 1, 0, 0] }} transition={{ duration: 1, repeat: Infinity, times: [0, 0.5, 0.5, 1] }} />
);

const InkChip = ({ icon, children, sunken = false }: { icon: ReactNode; children: ReactNode; sunken?: boolean }) => (
  <span className="inline-flex h-8 flex-shrink-0 items-center gap-1.5 rounded-[12px] px-3 text-[13px] font-bold" style={sunken ? { background: K.sunken, color: K.ink } : { background: K.inverse, color: K.page }}>
    {icon}
    {children}
  </span>
);

const Title = ({ children, center = false }: { children: ReactNode; center?: boolean }) => (
  <p className={`text-[28px] font-bold leading-[34px] tracking-[-0.01em] ${center ? 'text-center' : ''}`}>{children}</p>
);

const Sub = ({ children, center = false }: { children: ReactNode; center?: boolean }) => (
  <p className={`text-[17px] leading-[22px] ${center ? 'text-center' : ''}`} style={{ color: K.ink2 }}>{children}</p>
);

const RouteSquare = ({ children }: { children: ReactNode }) => (
  <span className="grid h-8 min-w-8 flex-shrink-0 place-items-center rounded-[8px] px-2 text-[17px] font-bold" style={{ background: K.l1, color: K.ink }}>{children}</span>
);

const LiveGlyph = () => (
  <span className="grid h-[11px] w-[11px] place-items-center rounded-full border-[1.5px] border-current">
    <span className="h-[3.5px] w-[3.5px] rounded-full bg-current" />
  </span>
);

/** A flap of the departure board: the number turns over when it changes. */
const Flap = ({ value }: { value: number }) => (
  <span className="flex gap-1">
    {String(value).split('').map((digit, i, all) => (
      <span key={all.length - i} className="relative grid h-[46px] w-[34px] place-items-center overflow-hidden rounded-[8px]" style={{ background: K.sunken, perspective: 240 }}>
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={digit}
            className="text-[28px] font-bold tabular-nums"
            initial={{ rotateX: -90, opacity: 0 }}
            animate={{ rotateX: 0, opacity: 1 }}
            exit={{ rotateX: 90, opacity: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
          >
            {digit}
          </motion.span>
        </AnimatePresence>
        <span className="absolute inset-x-0 top-1/2 h-px" style={{ background: '#FFFFFF' }} />
      </span>
    ))}
  </span>
);

const LegView = ({ leg }: { leg: PlanLeg }) => {
  const box = { left: `${pct(leg.from)}%`, width: `${pct(leg.to) - pct(leg.from)}%` };
  if (leg.kind === 'walk')
    return (
      <span className="absolute inset-y-0 flex items-center justify-center gap-[3px]" style={box}>
        <i className="h-[5px] w-[5px] flex-shrink-0 rounded-full" style={{ background: K.ink3 }} />
        <i className="h-[5px] w-[5px] flex-shrink-0 rounded-full" style={{ background: K.ink3 }} />
      </span>
    );
  if (leg.kind === 'wait') return <span className="absolute top-1/2 h-[2px] -translate-y-1/2" style={{ ...box, background: K.strong }} />;
  if (leg.kind === 'cycle')
    return (
      <span className="absolute inset-y-0 flex items-center gap-1.5 overflow-hidden rounded-[12px] px-2.5" style={{ ...box, background: K.band }}>
        <Bike className="h-[18px] w-[18px] flex-shrink-0" />
        <span className="leading-none">
          <span className="block text-[9px] font-bold" style={{ color: K.ink2 }}>about</span>
          <span className="block text-[13px] font-bold">19 min</span>
        </span>
      </span>
    );
  if (leg.kind !== 'ride') return null;
  const Icon = leg.bus ? BusFront : TrainFront;
  return (
    <span className="absolute inset-y-0 ml-[2px] flex items-center gap-1.5 overflow-hidden rounded-[12px] px-2.5" style={{ ...box, background: leg.fill, color: leg.on }}>
      <span className="absolute inset-x-0 top-0 h-[2px]" style={{ background: 'rgba(255,255,255,.28)' }} />
      <Icon className="h-4 w-4 flex-shrink-0" strokeWidth={2.4} />
      <span className="text-[17px] font-bold">{leg.label}</span>
    </span>
  );
};

const PlanRow = ({ plan, index, picked, tap }: { plan: (typeof PLANS)[number]; index: number; picked: boolean; tap: boolean }) => (
  <motion.div
    initial={{ opacity: 0, y: 12 }}
    animate={{ opacity: picked && index > 0 ? 0.42 : 1, y: 0 }}
    transition={{ duration: 0.4, delay: picked ? 0.5 : 0.2 + index * 0.18 }}
    className="relative -mx-4 border-b px-4 py-3"
    style={{ borderColor: K.hairline }}
  >
    {index === 0 && (
      <motion.span className="absolute inset-0" style={{ background: 'rgba(29,28,26,.05)' }} initial={false} animate={{ opacity: picked ? 1 : 0 }} transition={{ delay: picked ? 0.5 : 0 }} />
    )}
    {plan.tag && (
      <span className="absolute right-4 top-2.5 flex h-5 items-center rounded-[6px] px-[7px] text-[13px] font-bold" style={{ background: K.liveTint, color: K.live }}>{plan.tag}</span>
    )}
    <motion.div
      className="relative h-[30px]"
      style={{ marginTop: plan.tag ? 22 : 0 }}
      initial={{ clipPath: 'inset(0% 100% 0% 0%)' }}
      animate={{ clipPath: 'inset(0% 0% 0% 0%)' }}
      transition={{ duration: 0.8, delay: 0.3 + index * 0.18, ease: EASE }}
    >
      <span className="absolute inset-y-0 left-0 w-px" style={{ background: K.hairline }} />
      <span className="absolute inset-y-0 right-0 w-[1.5px]" style={{ background: K.ink, opacity: 0.55 }} />
      {plan.legs.map((leg, i) => <LegView key={i} leg={leg} />)}
    </motion.div>
    <div className="relative mt-2 flex items-baseline justify-between gap-2 text-[17px] font-bold leading-[22px] tabular-nums">
      <span>Leave {clock(plan.leave)} <span style={{ color: K.ink2 }}>{plan.arrive - plan.leave} min</span></span>
      <span>Arrive {clock(plan.arrive)}</span>
    </div>
    {tap && <Tap at={[32, 48]} delay={0.05} />}
  </motion.div>
);

const LineCard = ({ compact = false }: { compact?: boolean }) => (
  <div className="mt-3 rounded-[20px] p-4" style={{ background: K.l1, color: K.ink }}>
    <div className="flex items-center gap-3">
      <TrainFront className="h-6 w-6 flex-shrink-0" strokeWidth={2.2} />
      <span className="text-[28px] font-bold leading-none">1</span>
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 text-[17px] font-bold leading-[22px]">
          <span className="grid h-5 w-5 place-items-center rounded-full" style={{ background: K.ink }}>
            <ArrowDown className="h-3.5 w-3.5" style={{ color: K.l1 }} strokeWidth={3} />
          </span>
          Southbound
        </p>
        <p className="truncate text-[13px] leading-[18px]" style={{ color: K.l1OnSoft }}>Line 1 Yonge–University · to Union</p>
      </div>
    </div>
    <div className="relative mt-3 pl-7">
      <span className="absolute bottom-[11px] left-[5px] top-[29px] w-1 rounded-full" style={{ background: K.l1Stroke, opacity: 0.75 }} />
      {[
        { label: 'Board', name: 'Finch', time: '8:02' },
        ...(compact ? [] : [{ label: '', name: '15 stops', time: '' }]),
        { label: 'Get off', name: 'Union', time: '8:32' },
      ].map((row) =>
        row.label ? (
          <div key={row.name} className="relative flex items-end justify-between py-0.5">
            <span className="absolute -left-7 bottom-[6px] h-[14px] w-[14px] rounded-full" style={{ background: K.ink }} />
            <span>
              <span className="block text-[13px] font-bold leading-[18px]" style={{ color: K.l1OnSoft }}>{row.label}</span>
              <span className="block text-[17px] font-bold leading-[22px]">{row.name}</span>
            </span>
            <span className="text-[17px] leading-[22px] tabular-nums">{row.time}</span>
          </div>
        ) : (
          <p key={row.name} className="flex items-center gap-1 py-1.5 text-[17px] font-bold leading-[22px]">{row.name}<ChevronDown className="h-4 w-4" strokeWidth={2.6} /></p>
        ),
      )}
    </div>
  </div>
);

/* ── The sheet's screens ──────────────────────────────────────────────────────────────────────── */

const AskScreen = ({ beat, typed, running }: { beat: number; typed: number; running: boolean }) => {
  const focused = beat >= AT.type && beat <= AT.send;
  const understood = beat >= AT.understood;
  return (
    <div>
      <div className="flex min-h-[56px] items-center gap-2.5 rounded-[16px] pl-4 pr-2" style={{ background: K.card, boxShadow: FLOAT, border: `2px solid ${focused ? K.ink : 'transparent'}` }}>
        <Bead />
        <span className="min-w-0 flex-1 truncate text-[17px] leading-[22px]">
          {typed > 0 ? QUERY.slice(0, typed) : <span style={{ color: K.ink3 }}>Where are you headed?</span>}
          {focused && <Caret />}
        </span>
        <span className="relative grid h-10 w-10 flex-shrink-0 place-items-center rounded-full transition-colors duration-300" style={{ background: typed > 0 ? K.inverse : K.sunken }}>
          <ArrowRight className="h-4 w-4" strokeWidth={2.6} style={{ color: typed > 0 ? K.page : K.ink3 }} />
          {beat === AT.send && running && <Tap delay={0.1} />}
        </span>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {understood ? (
          <motion.div key="understood" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
            <p className="mt-5 text-[13px] leading-[18px]" style={{ color: K.ink3 }}>From Home · Yonge St at Finch Ave</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {[
                { icon: <MapPin className="h-4 w-4" />, label: 'Union' },
                { icon: <Clock className="h-4 w-4" />, label: 'Arrive by 9:00' },
                { icon: <Bike className="h-4 w-4" />, label: 'Bike OK' },
              ].map((chip, i) => (
                <motion.span key={chip.label} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.28, duration: 0.35, ease: EASE }}>
                  <InkChip icon={chip.icon}>{chip.label}</InkChip>
                </motion.span>
              ))}
            </div>
            <motion.p className="mt-5 flex items-center gap-2 text-[13px] leading-[18px]" style={{ color: K.ink2 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1 }}>
              <span className="flex gap-1">
                {[0, 1, 2].map((d) => (
                  <motion.i key={d} className="h-[6px] w-[6px] rounded-full" style={{ background: K.ink2 }} animate={{ opacity: [0.25, 1, 0.25] }} transition={{ duration: 0.9, repeat: Infinity, delay: d * 0.15 }} />
                ))}
              </span>
              Finding ways to Union
            </motion.p>
          </motion.div>
        ) : (
          <motion.div key="recent" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
            <p className="mb-1 mt-5 text-[13px] font-bold leading-[18px]" style={{ color: K.ink2 }}>Recent</p>
            {['York University', 'Is Line 1 running?'].map((name) => (
              <div key={name} className="flex h-12 items-center gap-3 border-b" style={{ borderColor: K.hairline }}>
                <Clock className="h-4 w-4 flex-shrink-0" style={{ color: K.ink3 }} />
                <span className="flex-1 truncate text-[17px] font-bold">{name}</span>
                <ChevronRight className="h-4 w-4" style={{ color: K.ink3 }} />
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const PlansScreen = ({ beat, running }: { beat: number; running: boolean }) => (
  <div>
    <Title>Finch to Union</Title>
    <div className="mt-3 flex gap-2 overflow-hidden whitespace-nowrap">
      <InkChip icon={<Clock className="h-4 w-4" />}>Arrive by 9:00</InkChip>
      <InkChip icon={<Bike className="h-4 w-4" />}>Bike OK</InkChip>
      <InkChip sunken icon={<Filter className="h-4 w-4" />}>Options</InkChip>
    </div>
    <div className="relative mt-4 h-[18px] text-[13px] leading-[18px] tabular-nums" style={{ color: K.ink3 }}>
      {[480, 495, 510, 525].map((m, i) => (
        <span key={m} className="absolute top-0" style={{ left: `${pct(m)}%`, transform: i ? 'translateX(-50%)' : undefined }}>{clock(m)}</span>
      ))}
      <span className="absolute right-0 top-0 font-bold" style={{ color: K.ink }}>By 9:00</span>
    </div>
    <div className="mt-1">
      {PLANS.map((plan, i) => (
        <PlanRow key={plan.key} plan={plan} index={i} picked={beat >= AT.pick} tap={beat === AT.pick && running && i === 0} />
      ))}
    </div>
  </div>
);

const TripScreen = ({ beat, running }: { beat: number; running: boolean }) => (
  <div>
    <div className="flex items-start justify-between gap-3">
      <div>
        <Title>Leave at 8:00</Title>
        <Sub>Arrive 8:32 · 32 min</Sub>
      </div>
      <span className="relative mt-1 inline-flex h-10 flex-shrink-0 items-center rounded-[12px] px-4 text-[17px] font-bold" style={{ background: K.inverse, color: K.page }}>
        Start
        {beat === AT.trip && running && <Tap delay={BEATS[AT.trip].ms / 1000 - 0.95} />}
      </span>
    </div>
    <div className="mt-3 inline-flex h-9 items-center gap-2 rounded-[12px] px-3 text-[13px] font-bold" style={{ background: K.l1Tint }}>
      <Footprints className="h-4 w-4" />
      Walk 2 min to platform 2
    </div>
    <LineCard />
  </div>
);

const GoScreen = ({ id, rideIndex }: { id: BeatId; rideIndex: number }) => {
  const next = LINE1_SOUTH[Math.min(rideIndex + 1, LINE1_SOUTH.length - 1)];
  const remaining = Math.max(0, LINE1_SOUTH.length - 2 - rideIndex); // stops before Union
  const progress = rideIndex / (LINE1_SOUTH.length - 1);
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div key={id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }}>
        {id === 'walk' && (
          <>
            <Title center>Walk to platform 2</Title>
            <Sub center>Finch Station · about 2 min</Sub>
            <div className="mt-5 flex items-center gap-3 rounded-[16px] p-3" style={{ background: K.card, boxShadow: FLOAT }}>
              <RouteSquare>1</RouteSquare>
              <div className="min-w-0 flex-1">
                <p className="text-[17px] font-bold leading-[22px]">The 8:02 train</p>
                <p className="truncate text-[13px] leading-[18px]" style={{ color: K.ink2 }}>Southbound to Union · platform 2</p>
              </div>
            </div>
          </>
        )}
        {id === 'board' && (
          <>
            <Title center>The 8:02 train</Title>
            <div className="mt-3 grid grid-cols-3 gap-1 text-center">
              {[
                { value: 'Due', state: 'Live', live: true },
                { value: '4 min', state: 'Scheduled' },
                { value: '7 min', state: 'Scheduled' },
              ].map((d) => (
                <div key={d.value} className="rounded-[16px] py-2" style={{ background: d.live ? K.l1Tint : undefined }}>
                  <p className="text-[17px] font-bold leading-[22px]">{d.value}</p>
                  <p className="flex items-center justify-center gap-1 text-[13px] leading-[18px]" style={{ color: d.live ? K.live : K.ink2 }}>
                    {d.live ? <LiveGlyph /> : <Clock className="h-3 w-3" />}
                    {d.state}
                  </p>
                </div>
              ))}
            </div>
            <LineCard compact />
          </>
        )}
        {id === 'ride' && (
          <>
            <Title center>Ride to Union</Title>
            <div className="mt-4 flex min-h-[46px] items-center justify-center gap-3">
              {remaining > 0 ? (
                <>
                  <Flap value={remaining} />
                  <span className="text-[17px] leading-[22px]" style={{ color: K.ink2 }}>{remaining === 1 ? 'stop' : 'stops'},<br />then Union</span>
                </>
              ) : (
                <span className="text-[17px] font-bold leading-[22px]">Union is next. Get off here.</span>
              )}
            </div>
            <div className="mt-5">
              <div className="relative h-2 rounded-full" style={{ background: K.l1Tint, boxShadow: `inset 0 0 0 1px ${K.l1Stroke}66` }}>
                <motion.div className="absolute inset-y-0 left-0 rounded-full" style={{ background: K.l1 }} initial={false} animate={{ width: `${progress * 100}%` }} transition={{ duration: 0.3, ease: 'linear' }} />
                <motion.span className="absolute top-1/2 -ml-2 h-4 w-4 -translate-y-1/2 rounded-full border-[3px] border-white" style={{ background: K.you }} initial={false} animate={{ left: `${progress * 100}%` }} transition={{ duration: 0.3, ease: 'linear' }} />
              </div>
              <div className="mt-2 flex justify-between text-[13px] leading-[18px] tabular-nums" style={{ color: K.ink2 }}>
                <span>Finch 8:02</span>
                <span>Union 8:32</span>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between gap-3 rounded-[16px] px-4 py-3" style={{ background: K.card, boxShadow: FLOAT }}>
              <div className="min-w-0">
                <p className="text-[13px] leading-[18px]" style={{ color: K.ink3 }}>{remaining > 0 ? 'Next stop' : 'Get off at'}</p>
                <p className="truncate text-[17px] font-bold leading-[22px]">{next.name}</p>
              </div>
              <p className="text-[17px] leading-[22px] tabular-nums">{clock(next.time)}</p>
            </div>
          </>
        )}
        {id === 'arrive' && (
          <>
            <Title center>Arrived at Union</Title>
            <Sub center>Line 1 · 30 min ride</Sub>
            <div className="mt-5 flex items-center justify-center gap-3 rounded-[16px] px-4 py-4" style={{ background: K.card, boxShadow: FLOAT }}>
              <span className="text-[28px] font-bold leading-[34px] tabular-nums">8:32</span>
              <span className="inline-flex h-7 items-center gap-1 rounded-[6px] px-2 text-[13px] font-bold" style={{ background: K.liveTint, color: K.live }}>
                <Check className="h-3.5 w-3.5" strokeWidth={3} />
                By 9:00
              </span>
            </div>
          </>
        )}
      </motion.div>
    </AnimatePresence>
  );
};

/* ── The story ────────────────────────────────────────────────────────────────────────────────── */

export const RideGuideStory = ({ title }: { title: string }) => {
  const still = useReducedMotion() ?? false;
  const [inViewRef, inView] = useInView({ threshold: 0.35 });
  const stageEl = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const stageRef = useCallback((el: HTMLDivElement | null) => {
    stageEl.current = el;
    inViewRef(el);
  }, [inViewRef]);

  // Without motion, it rests on the chosen plan until asked to play.
  const [beat, setBeat] = useState(still ? AT.trip : 0);
  const [playing, setPlaying] = useState(!still);
  const [typed, setTyped] = useState(0);
  const [rideIndex, setRideIndex] = useState(0);
  const running = playing && inView && size.w > 0;
  const { id, step } = BEATS[beat];

  useLayoutEffect(() => {
    const el = stageEl.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // On a wide screen the sheet floats at the height of what it shows.
  const [contentHeight, setContentHeight] = useState(0);
  const contentObserver = useRef<ResizeObserver | null>(null);
  const contentRef = useCallback((el: HTMLDivElement | null) => {
    contentObserver.current?.disconnect();
    if (!el) return;
    const measure = () => setContentHeight(el.offsetHeight);
    measure();
    contentObserver.current = new ResizeObserver(measure);
    contentObserver.current.observe(el);
  }, []);

  const layout = layoutFor(size.w, size.h);
  const layoutRef = useRef(layout);
  layoutRef.current = layout;

  // You and your train move every frame, so they're placed directly rather than through React.
  const youRef = useRef<SVGGElement>(null);
  const trainRef = useRef<SVGGElement>(null);
  const pose = useRef<{ you: Pt | null; train: Pt | null }>({ you: HOME, train: null });
  const place = useCallback(() => {
    const { s, tx, ty } = layoutRef.current;
    const put = (el: SVGGElement | null, p: Pt | null) => {
      if (!el) return;
      if (p) el.setAttribute('transform', `translate(${(tx + p[0] * s).toFixed(1)} ${(ty + p[1] * s).toFixed(1)})`);
      el.style.opacity = p ? '1' : '0';
    };
    put(youRef.current, pose.current.you);
    put(trainRef.current, pose.current.train);
  }, []);
  useLayoutEffect(place, [layout.s, layout.tx, layout.ty, place]);

  // Each beat holds for its time, then the next one plays. Out of view, it waits.
  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => setBeat((b) => (b + 1) % BEATS.length), BEATS[beat].ms);
    return () => window.clearTimeout(timer);
  }, [running, beat]);

  // The question types itself out.
  useEffect(() => {
    if (beat !== AT.type) {
      setTyped(beat < AT.type ? 0 : QUERY.length);
      return;
    }
    if (!running) return;
    const timer = window.setInterval(() => setTyped((n) => Math.min(QUERY.length, n + 1)), (BEATS[AT.type].ms - 500) / QUERY.length);
    return () => window.clearInterval(timer);
  }, [beat, running]);

  // The walk to the platform and the ride to Union play out on the map.
  useEffect(() => {
    const apply = (p: number) => {
      const next = poseAt(id, p);
      pose.current = next;
      place();
      if (next.t !== undefined) {
        const index = rideAt(next.t).index;
        setRideIndex((current) => (current === index ? current : index));
      }
    };
    if (id !== 'walk' && id !== 'ride') {
      apply(1);
      setRideIndex(id === 'arrive' ? LINE1_SOUTH.length - 1 : 0);
      return;
    }
    if (still) {
      apply(1);
      return;
    }
    if (!running) return;
    const controls = animate(0, 1, {
      duration: (BEATS[beat].ms - (id === 'ride' ? 900 : 400)) / 1000,
      ease: id === 'ride' ? 'linear' : 'easeInOut',
      onUpdate: apply,
    });
    return () => controls.stop();
  }, [beat, id, running, still, place]);

  const words = title.split(' ');
  const going = beat >= AT.walk;
  const screen = beat <= AT.understood ? 'ask' : beat <= AT.pick ? 'plans' : beat === AT.trip ? 'trip' : 'go';
  const liveClock = id === 'walk' ? '8:00' : id === 'board' ? '8:01' : clock(LINE1_SOUTH[rideIndex].time);
  const { sheet, wide, free } = layout;

  return (
    <div>
      {/* The heading lights up word by word as the story reaches each step. */}
      <h2 className="font-display font-bold tracking-tight">
        {words.map((word, i) => (
          <span
            key={word}
            className={`transition-colors duration-500 ${i === step ? 'text-[#1d5fd1] dark:text-[#5aa9ff]' : i < step ? 'text-gray-900 dark:text-white' : 'text-gray-300 dark:text-white/25'}`}
          >
            {word}
            {i < words.length - 1 ? ' ' : ''}
          </span>
        ))}
      </h2>

      <div
        ref={stageRef}
        className="relative mt-8 h-[640px] overflow-hidden rounded-[28px] md:h-[clamp(460px,calc(100svh_-_330px),580px)]"
        style={{ fontFamily: FONT, color: K.ink, background: K.land, boxShadow: '0 30px 60px -30px rgba(15,23,42,.35), 0 0 0 1px rgba(29,28,26,.06)' }}
      >
        <p className="sr-only">
          An animated example: a rider at Finch asks RideGuide for “{QUERY}”, compares three ways there, picks Line 1 (leave 8:00, arrive 8:32), walks to platform 2, rides fifteen stops and gets off at Union at 8:32.
        </p>
        {size.w > 0 && (
          <div aria-hidden className="absolute inset-0">
            <MapLayer layout={layout} beat={beat} youRef={youRef} trainRef={trainRef} still={still} />

            {/* The trip's arrival time, over the map, once there's a plan. */}
            <AnimatePresence>
              {beat >= AT.trip && (
                <motion.span
                  key={id === 'arrive' ? 'arrived' : 'arrive'}
                  className="absolute top-4 flex h-9 -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-[12px] border px-3 text-[17px] tabular-nums"
                  style={{ left: free.x + free.w / 2, borderColor: K.hairline, background: 'rgba(246,245,242,.92)', color: K.ink2 }}
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.3 }}
                >
                  {id === 'arrive' ? 'Arrived' : 'Arrive'} <b style={{ color: K.ink }}>8:32</b>
                </motion.span>
              )}
            </AnimatePresence>

            {/* RideGuide's sheet: floating beside the map on a wide screen, rising from the bottom on a phone. */}
            <motion.div
              className="absolute overflow-hidden"
              initial={false}
              animate={{ height: wide ? Math.min(sheet.height, Math.max(160, contentHeight + 20)) : sheet.height }}
              transition={{ duration: 0.45, ease: EASE }}
              style={{
                left: sheet.left,
                top: sheet.top,
                width: sheet.width,
                background: K.page,
                borderRadius: wide ? 28 : '28px 28px 0 0',
                boxShadow: wide ? '0 1px 2px rgba(29,28,26,.08), 0 16px 40px rgba(29,28,26,.16)' : '0 -2px 24px rgba(29,28,26,.12)',
              }}
            >
              <AnimatePresence initial={false}>
                {going && (
                  <motion.div
                    className="absolute inset-x-0 top-0 z-[1] flex h-7 items-center justify-between px-4 text-[13px]"
                    style={{ background: K.inverse, color: K.page }}
                    initial={{ y: -28 }}
                    animate={{ y: 0 }}
                    exit={{ y: -28 }}
                    transition={{ duration: 0.35, ease: EASE }}
                  >
                    <span className="flex items-center gap-2 font-bold">
                      {id === 'arrive' ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : <LiveGlyph />}
                      {id === 'arrive' ? 'Arrived' : 'On time'}
                    </span>
                    <span className="tabular-nums">{id === 'arrive' ? 'Union, 8:32' : `Live ${liveClock}`}</span>
                  </motion.div>
                )}
              </AnimatePresence>
              <span className="absolute left-1/2 top-2 h-[5px] w-9 -translate-x-1/2 rounded-full transition-opacity" style={{ background: K.strong, opacity: going ? 0 : 1 }} />
              <div ref={contentRef} className="px-4 transition-[padding] duration-300" style={{ paddingTop: going ? 44 : 24 }}>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div key={screen} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3, ease: EASE }}>
                    {screen === 'ask' && <AskScreen beat={beat} typed={typed} running={running} />}
                    {screen === 'plans' && <PlansScreen beat={beat} running={running} />}
                    {screen === 'trip' && <TripScreen beat={beat} running={running} />}
                    {screen === 'go' && <GoScreen id={id} rideIndex={rideIndex} />}
                  </motion.div>
                </AnimatePresence>
              </div>
            </motion.div>
          </div>
        )}

        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? 'Pause the story' : 'Play the story'}
          className="absolute top-4 grid h-11 w-11 place-items-center rounded-full"
          // Top right beside the sheet; top left on a phone, clear of the stations' names.
          style={{ ...(wide ? { right: 16 } : { left: 16 }), background: K.card, color: K.ink, boxShadow: FLOAT }}
        >
          {playing ? <Pause className="h-4 w-4" fill="currentColor" /> : <Play className="h-4 w-4" fill="currentColor" />}
        </button>
      </div>
    </div>
  );
};
