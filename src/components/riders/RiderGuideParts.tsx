import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AnimatePresence, animate, motion, useInView, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { AlertTriangle, Check, ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { ScooterRider } from '../ui/ScooterRider';
import { RiderEBike, RiderEScooter } from '../ui/riderVehicles';

/**
 * The building blocks of the rider guides (/riders/:topic): a little copy, a lot of picture. Each one
 * shows a kind of rule the guides keep returning to (steps in order, facts, dos and don'ts, speed zones,
 * vehicles) and moves once, as it scrolls into view, or in step with the scroll. Under reduced motion
 * nothing plays by itself. Keyframes are in index.css (.guide-*).
 */

const EASE = [0.16, 1, 0.3, 1] as const;
const CARD = 'rounded-[28px] border border-[var(--editorial-border)] bg-[var(--editorial-paper)]';
const INK = 'text-[var(--editorial-ink)]';
const MUTED = 'text-[var(--editorial-muted)]';
/** A soft yellow square for an icon, which fills in and tips when its card is pointed at. */
const ICON_TILE =
  'grid flex-none place-items-center rounded-2xl bg-[#FEC001]/20 text-[#7a5a00] transition duration-300 group-hover:-rotate-6 group-hover:scale-110 group-hover:bg-[#FEC001] group-hover:text-black dark:text-[#FEC001]';
const IN_VIEW = { once: true, margin: '-12% 0px' } as const;

export type GuideStep = { icon: LucideIcon; title: string; text: ReactNode };
export type GuideFact = { icon: LucideIcon; title: string; text?: ReactNode; tone?: 'go' | 'stop' | 'blue' | 'purple' };

// ─── Section ──────────────────────────────────────────────────────────────────

/** A titled band of a guide. `toc` names it on the contents board. */
export const GuideSection = ({ toc, eyebrow, title, children }: { toc: string; eyebrow?: string; title: string; children: ReactNode }) => (
  <section data-toc={toc} className="scroll-mt-24 py-10 sm:py-14">
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
      <motion.div initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={IN_VIEW} transition={{ duration: 0.6, ease: EASE }} className="mb-7 sm:mb-9">
        {eyebrow && <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#8a6400] dark:text-[#FEC001]">{eyebrow}</p>}
        <h2 className={`text-3xl font-extrabold sm:text-4xl ${INK}`}>{title}</h2>
      </motion.div>
      {children}
    </div>
  </section>
);

/** The one thing to know before anything else. */
export const RuleBanner = ({ children }: { children: ReactNode }) => (
  <div className="flex items-center gap-3 rounded-2xl border border-[#FEC001] bg-[#FEC001]/15 px-4 py-3">
    <span className="guide-nudge grid h-9 w-9 flex-none place-items-center rounded-full bg-[#FEC001] text-black"><AlertTriangle className="h-4 w-4" strokeWidth={2.5} /></span>
    <p className={`text-sm font-bold leading-snug ${INK}`}>{children}</p>
  </div>
);

// ─── Steps, as a route the scroll rides down ──────────────────────────────────

const RouteStop = ({ step, index }: { step: GuideStep; index: number }) => {
  const ref = useRef<HTMLLIElement>(null);
  // The rider keeps to a line 62% of the way down the screen (see StepRoute), so a stop is reached as
  // its middle comes up to that line.
  const { scrollYProgress } = useScroll({ target: ref, offset: ['center 68%', 'center 62%'] });
  const scale = useTransform(scrollYProgress, [0, 1], [0.5, 1]);
  const flip = index % 2 === 1;
  return (
    <li ref={ref} className="relative pl-[68px] lg:grid lg:grid-cols-2 lg:gap-x-24 lg:pl-0">
      <span aria-hidden className="absolute left-[26px] top-1/2 z-10 grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-[var(--editorial-border)] bg-[var(--editorial-paper)] lg:left-1/2">
        <motion.span className="absolute -inset-0.5 rounded-full border-2 border-[#c99700] bg-[#FEC001]" style={{ opacity: scrollYProgress, scale }} />
        <span className="relative text-sm font-extrabold text-[#17140b] dark:mix-blend-difference dark:text-white">{index + 1}</span>
      </span>
      <motion.div
        initial={{ opacity: 0, x: flip ? 36 : -36 }}
        whileInView={{ opacity: 1, x: 0 }}
        viewport={IN_VIEW}
        transition={{ duration: 0.6, ease: EASE }}
        className={`${CARD} group flex items-center gap-4 p-5 sm:p-6 ${flip ? 'lg:col-start-2' : 'lg:flex-row-reverse lg:text-right'}`}
      >
        <span className={`${ICON_TILE} h-14 w-14`}><step.icon className="h-6 w-6" /></span>
        <div className="min-w-0">
          <h3 className={`text-lg font-extrabold ${INK}`}>{step.title}</h3>
          <p className={`mt-1 text-sm leading-relaxed ${MUTED}`}>{step.text}</p>
        </div>
      </motion.div>
    </li>
  );
};

/**
 * Steps laid out down a road, cards to either side of it. A rider on a scooter travels the road as the
 * page scrolls, each stop lighting up as they reach it and the road behind them turning yellow.
 */
export const StepRoute = ({ steps }: { steps: GuideStep[] }) => {
  const ref = useRef<HTMLOListElement>(null);
  const rider = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 62%', 'end 62%'] });
  const top = useTransform(scrollYProgress, (v) => `${v * 100}%`);
  const ridden = useTransform(scrollYProgress, (v) => `inset(0 0 ${100 - v * 100}% 0)`);
  // Leaning into it while the page moves, upright once it rests.
  const settle = useRef(0);
  useMotionValueEvent(scrollYProgress, 'change', () => {
    rider.current?.setAttribute('data-riding', '');
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => rider.current?.removeAttribute('data-riding'), 180);
  });
  useEffect(() => () => window.clearTimeout(settle.current), []);

  return (
    <ol ref={ref} className="relative space-y-4 py-2 lg:space-y-5">
      <li aria-hidden className="pointer-events-none absolute inset-y-0 left-[26px] w-2 -translate-x-1/2 lg:left-1/2">
        <span className="guide-road absolute inset-0 text-[var(--editorial-border)]" />
        <motion.span className="guide-road absolute inset-0 text-[#FEC001]" style={{ clipPath: ridden }} />
        <motion.div ref={rider} style={{ top }} className={`absolute left-1/2 z-20 h-11 w-11 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#c99700] bg-[var(--editorial-paper)] p-1.5 ${INK}`}>
          <ScooterRider />
        </motion.div>
      </li>
      {steps.map((step, i) => <RouteStop key={step.title} step={step} index={i} />)}
    </ol>
  );
};

// ─── Steps, as a player that walks through them ───────────────────────────────

const STEP_MS = 4200;
const ROUND_BUTTON = `grid h-10 w-10 flex-none place-items-center rounded-full border border-[var(--editorial-border)] ${INK} transition hover:border-[#c99700] hover:bg-[#FEC001] hover:text-black`;

/**
 * One step at a time on a stage, with the whole sequence as a row of icons above it. It plays through
 * by itself while in view, and stops for good as soon as a step is picked by hand.
 */
export const StepPlayer = ({ steps, label }: { steps: GuideStep[]; label: string }) => {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.4 });
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const running = playing && inView && !reduce;
  const total = steps.length;

  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => setIndex((i) => (i + 1) % total), STEP_MS);
    return () => window.clearTimeout(timer);
  }, [running, index, total]);

  const pick = (to: number) => {
    setIndex((to + total) % total);
    setPlaying(false);
  };
  const step = steps[index];

  return (
    <div ref={ref} role="group" aria-label={label} className={`${CARD} p-4 sm:p-7`}>
      <ol className="scrollbar-hide -mx-1 mb-6 flex items-center overflow-x-auto px-1 py-2 sm:mb-8">
        {steps.map((each, i) => (
          <li key={each.title} className="flex flex-1 items-center last:flex-none">
            <button
              type="button"
              onClick={() => pick(i)}
              aria-label={`Step ${i + 1}: ${each.title}`}
              aria-current={i === index ? 'step' : undefined}
              className={`grid h-10 w-10 flex-none place-items-center rounded-full border-2 transition duration-300 sm:h-12 sm:w-12 ${
                i === index
                  ? 'scale-110 border-[#17140b] bg-[#FEC001] text-black dark:border-white'
                  : i < index
                    ? 'border-[#c99700] bg-[#FEC001]/25 text-[#7a5a00] dark:text-[#FEC001]'
                    : `border-[var(--editorial-border)] ${MUTED} hover:border-[#c99700]`
              }`}
            >
              <each.icon className="h-[18px] w-[18px] sm:h-5 sm:w-5" />
            </button>
            {i < total - 1 && (
              <span aria-hidden className="mx-1 h-1 min-w-3 flex-1 overflow-hidden rounded-full bg-[var(--editorial-border)]">
                <span className="block h-full rounded-full bg-[#FEC001] transition-[width] duration-500" style={{ width: i < index ? '100%' : '0%' }} />
              </span>
            )}
          </li>
        ))}
      </ol>

      <div className="grid items-center gap-5 sm:grid-cols-[auto_1fr] sm:gap-8">
        <div className="relative mx-auto h-28 w-28 sm:h-36 sm:w-36">
          <AnimatePresence initial={false}>
            <motion.div
              key={index}
              initial={{ opacity: 0, scale: 0.7, rotate: -10 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              exit={{ opacity: 0, scale: 0.85, rotate: 8 }}
              transition={{ duration: 0.45, ease: EASE }}
              className="absolute inset-0 grid place-items-center rounded-[32px] bg-[#FEC001] text-black"
            >
              <step.icon className="h-12 w-12 sm:h-16 sm:w-16" strokeWidth={1.75} />
            </motion.div>
          </AnimatePresence>
        </div>
        {/* Read out when stepped through by hand; left alone while it plays itself. */}
        <div aria-live={playing ? 'off' : 'polite'} className="min-h-[9.5rem] text-center sm:min-h-[8rem] sm:text-left">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={index} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3, ease: EASE }}>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8a6400] dark:text-[#FEC001]">Step {index + 1} of {total}</p>
              <h3 className={`mt-1.5 text-2xl font-extrabold sm:text-3xl ${INK}`}>{step.title}</h3>
              <p className={`mt-2 text-base leading-relaxed ${MUTED}`}>{step.text}</p>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <div className="mt-5 flex items-center gap-2.5">
        <button type="button" onClick={() => pick(index - 1)} aria-label="Previous step" className={ROUND_BUTTON}><ChevronLeft className="h-5 w-5" /></button>
        {!reduce && (
          <button type="button" onClick={() => setPlaying((value) => !value)} aria-label={playing ? 'Pause the steps' : 'Play the steps'} className={ROUND_BUTTON}>
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
        )}
        <button type="button" onClick={() => pick(index + 1)} aria-label="Next step" className={ROUND_BUTTON}><ChevronRight className="h-5 w-5" /></button>
        {/* While it plays, the time left on this step; otherwise how far through the steps you are. */}
        <span aria-hidden className="ml-1 h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--editorial-border)]">
          {running
            ? <span key={index} className="guide-step-timer block h-full rounded-full bg-[#FEC001]" style={{ animationDuration: `${STEP_MS}ms` }} />
            : <span className="block h-full rounded-full bg-[#FEC001] transition-[width] duration-300" style={{ width: `${((index + 1) / total) * 100}%` }} />}
        </span>
      </div>
    </div>
  );
};

// ─── Facts ────────────────────────────────────────────────────────────────────

const TONE = {
  go: 'bg-emerald-500/15 text-emerald-700 group-hover:bg-emerald-500 group-hover:text-white dark:text-emerald-300',
  stop: 'bg-red-500/15 text-red-700 group-hover:bg-red-500 group-hover:text-white dark:text-red-300',
  blue: 'bg-blue-500/15 text-blue-700 group-hover:bg-blue-600 group-hover:text-white dark:text-blue-300',
  purple: 'bg-purple-500/15 text-purple-700 group-hover:bg-purple-600 group-hover:text-white dark:text-purple-300',
};

/** A grid of facts, each an icon and a line or two. */
export const IconTiles = ({ items, columns = 3 }: { items: GuideFact[]; columns?: 2 | 3 }) => (
  <ul className={`grid gap-4 sm:grid-cols-2 ${columns === 3 ? 'lg:grid-cols-3' : ''}`}>
    {items.map((item, i) => (
      <motion.li
        key={item.title}
        initial={{ opacity: 0, y: 22 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={IN_VIEW}
        transition={{ duration: 0.55, delay: (i % 3) * 0.07, ease: EASE }}
        className={`${CARD} group p-5 transition-colors duration-300 hover:border-[#c99700] sm:p-6`}
      >
        <span className={`${ICON_TILE} h-12 w-12 ${item.tone ? TONE[item.tone] : ''}`}><item.icon className="h-[22px] w-[22px]" /></span>
        <h3 className={`mt-4 text-base font-extrabold leading-snug ${INK}`}>{item.title}</h3>
        {item.text && <p className={`mt-1.5 text-sm leading-relaxed ${MUTED}`}>{item.text}</p>}
      </motion.li>
    ))}
  </ul>
);

/** Small pills, for a list of things a vehicle has. */
export const FeatureChips = ({ items }: { items: { icon: LucideIcon; label: string }[] }) => (
  <ul className="flex flex-wrap gap-2.5">
    {items.map((item, i) => (
      <motion.li
        key={item.label}
        initial={{ opacity: 0, scale: 0.85 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={IN_VIEW}
        transition={{ duration: 0.4, delay: i * 0.04, ease: EASE }}
        className={`group flex items-center gap-2.5 rounded-full border border-[var(--editorial-border)] bg-[var(--editorial-paper)] py-2 pl-2 pr-4 text-sm font-bold transition-colors duration-300 hover:border-[#c99700] ${INK}`}
      >
        <span className={`${ICON_TILE} h-8 w-8 !rounded-full`}><item.icon className="h-4 w-4" /></span>
        {item.label}
      </motion.li>
    ))}
  </ul>
);

const DoDontColumn = ({ kind, items }: { kind: 'do' | 'dont'; items: string[] }) => {
  const good = kind === 'do';
  const Mark = good ? Check : X;
  return (
    <motion.div
      initial={{ opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={IN_VIEW}
      transition={{ duration: 0.55, delay: good ? 0 : 0.1, ease: EASE }}
      className={`${CARD} overflow-hidden`}
    >
      <p className={`flex items-center gap-2.5 px-5 py-3.5 text-sm font-extrabold uppercase tracking-[0.14em] text-white sm:px-6 ${good ? 'bg-emerald-600' : 'bg-red-600'}`}>
        <Mark className="h-4 w-4" strokeWidth={3} />
        {good ? 'Do' : 'Don’t'}
      </p>
      <ul className="space-y-3.5 p-5 sm:p-6">
        {items.map((item, i) => (
          <motion.li
            key={item}
            initial={{ opacity: 0, x: -12 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={IN_VIEW}
            transition={{ duration: 0.4, delay: 0.15 + i * 0.08, ease: EASE }}
            className={`flex items-start gap-3 text-[15px] font-semibold leading-snug ${INK}`}
          >
            <span className={`mt-0.5 grid h-6 w-6 flex-none place-items-center rounded-full text-white ${good ? 'bg-emerald-600' : 'bg-red-600'}`}><Mark className="h-3.5 w-3.5" strokeWidth={3} /></span>
            {item}
          </motion.li>
        ))}
      </ul>
    </motion.div>
  );
};

/** Two lists side by side, green ticks against red crosses, with the consequence spelled out beneath. */
export const DoDont = ({ dos, donts, note }: { dos: string[]; donts: string[]; note?: string }) => (
  <div className="grid gap-4 md:grid-cols-2">
    <DoDontColumn kind="do" items={dos} />
    <DoDontColumn kind="dont" items={donts} />
    {note && (
      <p className="flex items-center gap-3 rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-bold text-red-800 dark:text-red-200 md:col-span-2">
        <AlertTriangle className="h-4 w-4 flex-none" />
        {note}
      </p>
    )}
  </div>
);

// ─── Speed zones ──────────────────────────────────────────────────────────────

export type SpeedZone = { name: string; colour: string; speed: number; where?: string };
const TOP_SPEED = 20;
const DIAL = 'M14 62A46 46 0 0 1 106 62'; // a half circle, left to right over the top

const ZoneDial = ({ zone, index }: { zone: SpeedZone; index: number }) => {
  const ref = useRef<HTMLLIElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.5 });
  const shown = useMotionValue(0);
  const reading = useTransform(shown, (v) => Math.round(v));
  useEffect(() => {
    if (!inView) return;
    const run = animate(shown, zone.speed, { duration: 1.3, delay: 0.15 + index * 0.12, ease: [...EASE] });
    return () => run.stop();
  }, [inView, index, shown, zone.speed]);
  const share = zone.speed / TOP_SPEED;
  return (
    <motion.li
      ref={ref}
      initial={{ opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={IN_VIEW}
      transition={{ duration: 0.55, delay: index * 0.08, ease: EASE }}
      className={`${CARD} relative overflow-hidden p-5 text-center sm:p-6`}
    >
      <span aria-hidden className="absolute inset-x-0 top-0 h-1.5" style={{ background: zone.colour }} />
      <svg viewBox="0 0 120 72" className="mx-auto w-full max-w-[190px]" aria-hidden>
        <path d={DIAL} fill="none" stroke="var(--editorial-border)" strokeWidth="10" strokeLinecap="round" />
        {share > 0 && (
          <motion.path
            d={DIAL} fill="none" stroke={zone.colour} strokeWidth="10" strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={inView ? { pathLength: share } : {}}
            transition={{ duration: 1.3, delay: 0.15 + index * 0.12, ease: EASE }}
          />
        )}
        {/* The needle swings from the left stop round to the zone's limit. */}
        <motion.g
          style={{ transformOrigin: '60px 62px' }}
          initial={{ rotate: -90 }}
          animate={inView ? { rotate: -90 + 180 * share } : {}}
          transition={{ duration: 1.3, delay: 0.15 + index * 0.12, ease: EASE }}
        >
          <path d="M60 62V28" stroke="var(--editorial-ink)" strokeWidth="3.5" strokeLinecap="round" />
        </motion.g>
        <circle cx="60" cy="62" r="6" fill="var(--editorial-ink)" />
      </svg>
      <p className={`mt-1 text-5xl font-extrabold tabular-nums tracking-tight ${INK}`}>
        <motion.span>{reading}</motion.span>
        <span className={`ml-1.5 text-base font-bold tracking-normal ${MUTED}`}>km/h</span>
      </p>
      <h3 className={`mt-3 flex items-center justify-center gap-2 text-base font-extrabold ${INK}`}>
        <span aria-hidden className="h-3 w-3 flex-none rounded-full" style={{ background: zone.colour }} />
        {zone.name}
      </h3>
      {zone.where && <p className={`mt-1 text-sm leading-relaxed ${MUTED}`}>{zone.where}</p>}
    </motion.li>
  );
};

/** A speedometer for each zone: its needle swings to the limit and the figure counts up to it. */
export const ZoneDials = ({ zones }: { zones: SpeedZone[] }) => (
  <ul className="grid gap-4 sm:grid-cols-3">
    {zones.map((zone, i) => <ZoneDial key={zone.name} zone={zone} index={i} />)}
  </ul>
);

/* The zone map's loop of road, and the slow zone it passes through (an ellipse), in the map's own units. */
const ROUTE = 'M92 118C170 70 250 96 322 112S452 120 506 168 568 268 502 300 372 318 318 276 262 190 190 196 60 168 92 118Z';
const SLOW = { cx: 478, cy: 222, rx: 118, ry: 96 };
const LAP_MS = 15000;

/**
 * A made-up neighbourhood, to show what the zones do rather than where they are: a rider loops through
 * the regular zone and a slow zone, skirting a no-ride zone, and the speed limit above them changes as
 * they cross from one to the other.
 */
export const ZoneMap = ({ regular, slow, stop }: { regular: SpeedZone; slow: SpeedZone; stop: SpeedZone }) => {
  const reduce = useReducedMotion();
  const host = useRef<HTMLDivElement>(null);
  const route = useRef<SVGPathElement>(null);
  const rider = useRef<SVGGElement>(null);
  const inView = useInView(host, { amount: 0.3 });
  const [inSlow, setInSlow] = useState(false);

  useEffect(() => {
    const path = route.current, piece = rider.current;
    if (!path || !piece) return;
    const length = path.getTotalLength();
    let lap = 0.04, frame = 0, last = performance.now();
    const place = () => {
      const at = path.getPointAtLength(lap * length);
      const slowNow = ((at.x - SLOW.cx) / SLOW.rx) ** 2 + ((at.y - SLOW.cy) / SLOW.ry) ** 2 < 1;
      piece.setAttribute('transform', `translate(${at.x.toFixed(1)} ${at.y.toFixed(1)})`);
      setInSlow(slowNow);
      return slowNow;
    };
    place();
    if (!inView || reduce) return;
    const tick = (now: number) => {
      const elapsed = Math.min(now - last, 100);
      last = now;
      // Slower through the slow zone, by the same share as its limit.
      lap = (lap + (elapsed / LAP_MS) * (place() ? slow.speed / regular.speed : 1)) % 1;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [inView, reduce, regular.speed, slow.speed]);

  const zone = inSlow ? slow : regular;
  return (
    <motion.div
      ref={host}
      initial={{ opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={IN_VIEW}
      transition={{ duration: 0.6, ease: EASE }}
      className="relative mb-4 overflow-hidden rounded-[28px] border border-[var(--editorial-border)] bg-[#eef2e6]"
    >
      <svg viewBox="0 0 640 400" className="block w-full" role="img" aria-label={`An example map: a rider travels through a ${regular.name.toLowerCase()} and a ${slow.name.toLowerCase()}, and around a ${stop.name.toLowerCase()}.`}>
        {/* Blocks and streets. */}
        <rect width="640" height="400" fill="#eef2e6" />
        <g stroke="#fff" strokeWidth="9" strokeLinecap="round">
          <path d="M-10 90H650M-10 200H650M-10 318H650M118-10V410M262-10V410M410-10V410M560-10V410" />
        </g>
        {/* The service area: the regular riding zone. */}
        <path d="M34 44 318 22 606 52 618 352 330 380 44 356Z" fill={regular.colour} fillOpacity=".1" stroke={regular.colour} strokeWidth="3" strokeDasharray="9 7" strokeLinejoin="round" />
        {/* The slow zone: a park. */}
        <ellipse cx={SLOW.cx} cy={SLOW.cy} rx={SLOW.rx} ry={SLOW.ry} fill={slow.colour} fillOpacity=".3" stroke={slow.colour} strokeWidth="3" />
        {[[430, 180], [520, 172], [548, 248], [452, 268], [494, 222]].map(([x, y]) => (
          <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
            <path d="M0 4v12" stroke="#6f5a37" strokeWidth="3" strokeLinecap="round" />
            <circle r="10" fill="#5f9a69" />
          </g>
        ))}
        {/* The no-ride zone. */}
        <g>
          <rect x="70" y="232" width="150" height="104" rx="18" fill={stop.colour} fillOpacity=".22" stroke={stop.colour} strokeWidth="3" />
          <g transform="translate(145 284)" fill="none" stroke={stop.colour} strokeWidth="5" strokeLinecap="round">
            <circle className="guide-pulse" r="20" />
            <path d="M-14 14 14-14" />
          </g>
        </g>
        {/* Parking. */}
        {[[262, 62], [350, 348]].map(([x, y]) => (
          <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
            <rect x="-13" y="-13" width="26" height="26" rx="7" fill="#2563eb" />
            <text y="6" textAnchor="middle" fontSize="17" fontWeight="900" fill="#fff" fontFamily="inherit">P</text>
          </g>
        ))}
        {/* The ride. */}
        <path ref={route} d={ROUTE} fill="none" stroke="#17140b" strokeOpacity=".5" strokeWidth="3" strokeDasharray="2 9" strokeLinecap="round" />
        <g ref={rider}>
          <circle className="guide-pulse" r="17" fill="none" stroke={zone.colour} strokeWidth="3" />
          <circle r="11" fill="#FEC001" stroke="#17140b" strokeWidth="3" />
          <circle r="3.5" fill="#17140b" />
        </g>
      </svg>
      {/* The limit where the rider is now: a strip under a phone's small map, a badge on a larger one. */}
      <div className="flex items-center gap-3 bg-[#0d0f0c] px-3 py-2.5 text-white sm:absolute sm:left-5 sm:top-5 sm:rounded-2xl sm:bg-[#0d0f0c]/85 sm:py-2 sm:pl-2 sm:pr-4 sm:backdrop-blur-md">
        <span className="grid h-12 w-12 place-items-center rounded-full border-4 bg-white text-lg font-extrabold tabular-nums text-black transition-colors duration-300 sm:h-14 sm:w-14 sm:text-xl" style={{ borderColor: zone.colour }}>
          {zone.speed}
        </span>
        <span className="text-left leading-tight">
          <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-white/65">Speed limit</span>
          <span className="block text-sm font-extrabold sm:text-base">{zone.name}</span>
        </span>
      </div>
      <p className="absolute right-4 top-3 text-[11px] font-semibold text-[#3d4638]/80 sm:bottom-3 sm:top-auto">Example map</p>
    </motion.div>
  );
};

// ─── Vehicles ─────────────────────────────────────────────────────────────────

type VehicleCardProps = { kind: 'scooter' | 'bike'; name: string; text: string; specs: { icon: LucideIcon; label: string }[] };

/** A vehicle, ridden across its card: wheels turning, road sliding by. */
export const VehicleCard = ({ kind, name, text, specs }: VehicleCardProps) => {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { amount: 0.3 });
  const running = inView && !reduce;
  return (
    <motion.article
      ref={ref}
      initial={{ opacity: 0, y: 26 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={IN_VIEW}
      transition={{ duration: 0.6, delay: kind === 'bike' ? 0.1 : 0, ease: EASE }}
      className={`${CARD} group overflow-hidden`}
    >
      {/* .riders-scene runs the wheels, road and riders (index.css), paused whenever data-running is false. */}
      <div className="riders-scene !rounded-none" data-running={running}>
        <svg viewBox="0 0 380 250" role="img" aria-label={`A rider in a SCOOTY helmet on a SCOOTY ${name.toLowerCase()}`}>
          <rect width="380" height="250" fill="#e7eee0" />
          <circle cx="312" cy="54" r="26" fill="#f6ce62" />
          <path d="M0 150Q95 96 190 142T380 120V214H0Z" fill="#d0ddc8" />
          <path d="M0 196H380V250H0Z" fill="#ccd5c7" />
          <path d="M0 200H380" stroke="#f6f6e9" strokeWidth="3" />
          <g className="riding-road" stroke="#f6f6e9" strokeWidth="3" strokeDasharray="48 48"><path d="M0 232H760" /></g>
          {kind === 'bike'
            ? <g transform="translate(88 -34) scale(.62)"><RiderEBike running={running} /></g>
            : <g transform="translate(132 -40) scale(.62)"><RiderEScooter /></g>}
        </svg>
      </div>
      <div className="p-5 sm:p-7">
        <h3 className={`text-2xl font-extrabold ${INK}`}>{name}</h3>
        <p className={`mt-2 text-[15px] leading-relaxed ${MUTED}`}>{text}</p>
        <ul className="mt-5 flex flex-wrap gap-2">
          {specs.map((spec) => (
            <li key={spec.label} className={`flex items-center gap-2 rounded-full bg-[#FEC001]/20 px-3.5 py-1.5 text-[13px] font-bold ${INK}`}>
              <spec.icon className="h-4 w-4 text-[#7a5a00] dark:text-[#FEC001]" />
              {spec.label}
            </li>
          ))}
        </ul>
      </div>
    </motion.article>
  );
};

/** A pair of labelled choices, for a guide with two versions of the same steps. */
export const Toggle = ({ options, value, onChange }: { options: string[]; value: number; onChange: (index: number) => void }) => (
  <div role="tablist" className="mb-5 inline-flex rounded-full border border-[var(--editorial-border)] bg-[var(--editorial-paper)] p-1">
    {options.map((option, i) => (
      <button
        key={option}
        type="button"
        role="tab"
        aria-selected={i === value}
        onClick={() => onChange(i)}
        className={`relative rounded-full px-5 py-2.5 text-sm font-extrabold transition-colors duration-200 ${i === value ? 'text-black' : `${MUTED} hover:text-[var(--editorial-ink)]`}`}
      >
        {i === value && <motion.span layoutId="guide-toggle" className="absolute inset-0 rounded-full bg-[#FEC001]" transition={{ duration: 0.35, ease: EASE }} />}
        <span className="relative">{option}</span>
      </button>
    ))}
  </div>
);
