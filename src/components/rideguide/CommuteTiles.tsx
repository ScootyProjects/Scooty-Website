import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion';
import type { MotionValue, Variants } from 'framer-motion';
import { Check, Footprints, LifeBuoy, MessageCircle, Radio, Route, Train } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { ScooterIcon } from '../tech/RideGuideDemo';
import { PROMPTS } from '../tech/rideGuidePrompts';
import { glideToY } from '../../hooks/usePageGlide';

/*
 * "Made for the daily commute." as a scroll story: the section holds still while scrolling carries its five
 * tiles across the screen, one a step, and each tile plays as it reaches the middle. The row slides in from
 * the right as the section arrives. With reduced motion it's a still grid of the same tiles.
 */

const BLUE = '#3b82f6';
const SKY = '#5aa9ff';
const INK = '#0a2540';
const LINE_1 = '#F2BB31';
const EASE = [0.16, 1, 0.3, 1] as const;
const BACKGROUND = `linear-gradient(180deg, ${INK} 0%, #07182b 100%)`;

/** Scroll per tile, in svh: under the glide's 85% page (pageGlide.ts), so one glide moves exactly one tile. */
const STEP = 75;
/** How far right the row starts, in tiles, as the section scrolls in. */
const ENTER_FROM = 1.4;
const GAP = 24; // px between tiles

const prompt = (id: string) => PROMPTS.find((p) => p.id === id)!;

type Play = { on: boolean; loop: boolean };

/* ── The tiles' pictures, each built up once its tile reaches the middle ──────────────────────── */

const build = (stagger: number, delay = 0.15): Variants => ({
  hidden: {},
  shown: { transition: { staggerChildren: stagger, delayChildren: delay } },
});
const rise: Variants = {
  hidden: { opacity: 0, y: 16, scale: 0.96 },
  shown: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.55, ease: EASE } },
};
const Part = ({ children, className }: { children: ReactNode; className?: string }) => (
  <motion.div variants={rise} className={className}>
    {children}
  </motion.div>
);
const Built = ({ on, stagger, className, children }: { on: boolean; stagger: number; className?: string; children: ReactNode }) => (
  <motion.div className={className} variants={build(stagger)} initial={on ? false : 'hidden'} animate={on ? 'shown' : 'hidden'}>
    {children}
  </motion.div>
);

const Bubble = ({ from, children }: { from: 'user' | 'ai'; children: ReactNode }) => (
  <div className={`flex ${from === 'user' ? 'justify-end' : 'justify-start'}`}>
    <span
      className={`max-w-[86%] rounded-[20px] px-4 py-2.5 text-[14px] leading-snug sm:text-[15px] ${
        from === 'user' ? 'rounded-br-md bg-[#FEC001] font-semibold text-black' : 'rounded-bl-md bg-white/[0.09] text-white/90'
      }`}
    >
      {children}
    </span>
  </div>
);

const Leg = ({ icon, label, tone, big = false }: { icon: ReactNode; label: string; tone: string; big?: boolean }) => (
  <div className="flex flex-col items-center gap-2.5 text-center">
    <span className={`grid place-items-center rounded-full ${tone} ${big ? 'h-16 w-16 [&>svg]:h-7 [&>svg]:w-7' : 'h-12 w-12'}`}>{icon}</span>
    <span className={`font-bold text-white/85 ${big ? 'text-[13px] sm:text-sm' : 'text-xs sm:text-[13px]'}`}>{label}</span>
  </div>
);

const Panel = ({ className = '', children }: { className?: string; children: ReactNode }) => (
  <div className={`rounded-2xl border border-white/10 bg-[#0c1a29] ${className}`}>{children}</div>
);

const Chat = ({ on }: Play) => {
  const { text, reply } = prompt('fastest');
  return (
    <Built on={on} stagger={0.5} className="w-full space-y-3">
      <Part><Bubble from="user">{text}</Bubble></Part>
      <Part><Bubble from="ai">{reply}</Bubble></Part>
      <Part>
        <Panel className="flex items-start justify-around px-2 py-4">
          <Leg icon={<Footprints className="h-5 w-5 text-white" />} label="Walk" tone="bg-[#2f80ed]" />
          <span className="mt-3.5 text-white/30">›</span>
          <Leg icon={<ScooterIcon />} label="SCOOTY" tone="bg-[#FEC001]" />
          <span className="mt-3.5 text-white/30">›</span>
          <Leg icon={<Train className="h-5 w-5 text-white" />} label="GO Train" tone="bg-[#1b6b3a]" />
        </Panel>
      </Part>
    </Built>
  );
};

const Updates = ({ on, loop }: Play) => (
  <Built on={on} stagger={0.4} className="w-full space-y-7">
    <Part className="relative mx-4 h-8">
      <span className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full" style={{ background: LINE_1 }} />
      {[0, 1 / 3, 2 / 3, 1].map((x) => (
        <span key={x} className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] bg-[#0c1a29]" style={{ left: `${x * 100}%`, borderColor: LINE_1 }} />
      ))}
      <motion.span
        className="absolute top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white"
        style={{ background: BLUE }}
        initial={{ left: '0%' }}
        animate={on && loop ? { left: ['0%', '100%'] } : { left: '0%' }}
        transition={on && loop ? { duration: 5, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut', delay: 0.8 } : { duration: 0 }}
      />
    </Part>
    <Part>
      <Panel className="flex items-center gap-3.5 px-4 py-4">
        <span className="relative grid h-10 w-10 flex-shrink-0 place-items-center rounded-full bg-emerald-500/15">
          {loop && <span aria-hidden className="absolute inset-0 animate-ping rounded-full bg-emerald-400/20" />}
          <Check className="h-5 w-5 text-emerald-400" strokeWidth={3} />
        </span>
        <div>
          <div className="text-[15px] font-bold text-white">No disruptions on your route</div>
          <div className="text-xs text-white/50">Checked just now · I’ll let you know if that changes</div>
        </div>
      </Panel>
    </Part>
  </Built>
);

const Routing = ({ on }: Play) => (
  <svg viewBox="0 0 240 120" className="h-auto w-full max-w-[460px]" aria-hidden>
    <g stroke="#ffffff" strokeOpacity=".07" strokeWidth="8" strokeLinecap="round">
      <path d="M10 30H230M10 90H230M60 10V110M130 10V110M190 10V110" />
    </g>
    <path d="M24 90H130V30H214" fill="none" stroke="#ffffff" strokeOpacity=".22" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="2 7" />
    <motion.g initial={false} animate={{ scale: on ? 1 : 0, opacity: on ? 1 : 0 }} transition={on ? { delay: 0.3, type: 'spring', stiffness: 320, damping: 15 } : { duration: 0 }}>
      <circle cx="130" cy="60" r="9" fill="#2a1a12" stroke="#f97316" strokeWidth="2" />
      <path d="M130 55v6M130 64.5v.5" stroke="#f97316" strokeWidth="2.2" strokeLinecap="round" />
    </motion.g>
    <motion.path
      d="M24 90H190V30H214"
      fill="none"
      stroke={SKY}
      strokeWidth="4"
      strokeLinecap="round"
      strokeLinejoin="round"
      initial={false}
      animate={{ pathLength: on ? 1 : 0 }}
      transition={on ? { duration: 1.4, ease: EASE, delay: 0.8 } : { duration: 0 }}
    />
    <circle cx="24" cy="90" r="6" fill={BLUE} stroke="#fff" strokeWidth="2" />
    <circle cx="214" cy="30" r="7" fill="#1b6b3a" stroke="#fff" strokeWidth="2" />
  </svg>
);

const Support = ({ on }: Play) => {
  const { text, reply } = prompt('parking');
  return (
    <Built on={on} stagger={0.5} className="w-full space-y-3">
      <Part><Bubble from="user">{text}</Bubble></Part>
      <Part><Bubble from="ai">{reply}</Bubble></Part>
      <Part>
        <Panel className="relative h-20 overflow-hidden">
          <span aria-hidden className="absolute inset-y-3 left-[60%] right-4 rounded-xl border-2 border-dashed" style={{ borderColor: BLUE, background: `${BLUE}22` }}>
            <span className="absolute left-2 top-1 text-[11px] font-bold" style={{ color: SKY }}>P</span>
          </span>
          <motion.span
            className="absolute top-1/2 grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[#FEC001]"
            initial={false}
            animate={{ left: on ? '78%' : '14%' }}
            transition={on ? { duration: 1.2, ease: EASE, delay: 1.5 } : { duration: 0 }}
          >
            <ScooterIcon />
          </motion.span>
        </Panel>
      </Part>
    </Built>
  );
};

const Modes = ({ on, loop }: Play) => (
  <Built on={on} stagger={0.3} className="relative flex w-full items-start">
    <span aria-hidden className="absolute left-[16.67%] right-[16.67%] top-8 h-0.5 bg-white/15" />
    <span aria-hidden className="absolute left-[16.67%] right-[16.67%] top-8">
      <motion.span
        className="absolute top-0 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{ background: SKY }}
        initial={{ left: '0%' }}
        animate={on ? (loop ? { left: ['0%', '100%'] } : { left: '100%' }) : { left: '0%' }}
        transition={on && loop ? { duration: 3.2, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut', delay: 1 } : { duration: 0 }}
      />
    </span>
    <Part className="relative w-1/3"><Leg big icon={<Footprints className="text-white" />} label="Walking" tone="bg-[#2f80ed]" /></Part>
    <Part className="relative w-1/3"><Leg big icon={<ScooterIcon />} label="Shared mobility" tone="bg-[#FEC001]" /></Part>
    <Part className="relative w-1/3"><Leg big icon={<Train className="text-white" />} label="Regional transit" tone="bg-[#1b6b3a]" /></Part>
  </Built>
);

const TILES: { icon: LucideIcon; title: string; Visual: (play: Play) => JSX.Element }[] = [
  { icon: MessageCircle, title: 'Conversational AI', Visual: Chat },
  { icon: Radio, title: 'Real-time service updates', Visual: Updates },
  { icon: Route, title: 'Dynamic routing', Visual: Routing },
  { icon: LifeBuoy, title: 'Customer support', Visual: Support },
  { icon: Footprints, title: 'Every mode, one trip', Visual: Modes },
];
const LAST = TILES.length - 1;

/* ── The tile, and the scene that carries the row across ─────────────────────────────────────── */

const TileCard = ({ icon: Icon, title, dim, children }: { icon: LucideIcon; title: string; dim?: MotionValue<number>; children: ReactNode }) => (
  <article className="relative flex h-full flex-col overflow-hidden rounded-[28px] border border-white/10 bg-[#0f2236]/90 p-6 sm:p-8" style={{ boxShadow: '0 40px 90px -40px rgba(0,0,0,.75)' }}>
    <div className="grid min-h-0 flex-1 place-items-center">{children}</div>
    <div className="mt-6 flex items-center gap-3">
      <span className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-full bg-white/[0.07]">
        <Icon className="h-5 w-5" style={{ color: SKY }} />
      </span>
      <h3 className="font-display text-xl font-bold tracking-tight text-white sm:text-2xl">{title}</h3>
    </div>
    {/* Tiles away from the middle sink back into the dark. */}
    {dim && <motion.div aria-hidden className="pointer-events-none absolute inset-0 bg-[#07182b]" style={{ opacity: dim }} />}
  </article>
);

/** One tile on the row: `index - progress` tiles from the middle, turned a little to face it. */
const MovingTile = ({ index, progress, children }: { index: number; progress: MotionValue<number>; children: (dim: MotionValue<number>) => ReactNode }) => {
  const transform = useTransform(progress, (p) => {
    const d = index - p;
    const turn = Math.max(-1, Math.min(1, d)) * -12;
    const scale = 1 - Math.min(Math.abs(d), 1.5) * 0.1;
    return `translate(-50%, -50%) translateX(calc(${d * 100}% + ${d * GAP}px)) rotateY(${turn}deg) scale(${scale})`;
  });
  const opacity = useTransform(progress, (p) => Math.max(0, 1 - Math.max(0, Math.abs(index - p) - 0.3) * 0.4));
  const dim = useTransform(progress, (p) => Math.min(1, Math.abs(index - p)) * 0.45);
  const zIndex = useTransform(progress, (p) => 10 - Math.round(Math.abs(index - p)));
  return (
    <motion.div className="absolute left-1/2 top-1/2 h-[min(100%,460px)] w-[min(78vw,500px)] lg:w-[min(38vw,540px)]" style={{ transform, opacity, zIndex }}>
      {children(dim)}
    </motion.div>
  );
};

export const CommuteTiles = () => {
  const ref = useRef<HTMLElement | null>(null);
  const reduce = useReducedMotion() ?? false;

  // In tiles: from ENTER_FROM to the right while the section scrolls in, then 0 to the last tile while it's pinned.
  const { scrollYProgress: arriving } = useScroll({ target: ref, offset: ['start end', 'start start'] });
  const { scrollYProgress: pinned } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const raw = useTransform([arriving, pinned], ([a, p]: number[]) => (a < 1 ? -ENTER_FROM * (1 - a) : p * LAST));
  const progress = useSpring(raw, { stiffness: 150, damping: 28, mass: 0.8, restDelta: 0.0005 });

  const [active, setActive] = useState(0);
  const [reached, setReached] = useState(-1); // each tile plays once, the first time it reaches the middle
  const follow = (p: number) => {
    const at = Math.round(p);
    setActive(Math.max(0, Math.min(LAST, at)));
    setReached((r) => Math.max(r, Math.min(LAST, at)));
  };
  useMotionValueEvent(progress, 'change', follow);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => follow(progress.get()), []);

  const toTile = (i: number) => {
    const el = ref.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    glideToY(top + ((el.offsetHeight - window.innerHeight) * i) / LAST);
  };

  const heading = (
    <h2 id="commute-title" className="font-display font-bold tracking-tight text-white">
      Made for the daily commute.
    </h2>
  );

  if (reduce) {
    return (
      <section ref={ref} data-toc="Daily commute" aria-labelledby="commute-title" className="relative pb-16 pt-28 sm:py-24" style={{ background: BACKGROUND }}>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {heading}
          <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {TILES.map(({ icon, title, Visual }) => (
              <div key={title} className="h-[400px]">
                <TileCard icon={icon} title={title}><Visual on loop={false} /></TileCard>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      ref={ref}
      data-glide-stop
      data-toc="Daily commute"
      aria-labelledby="commute-title"
      className="relative"
      // Inline, so it wins over the page-glide rule that would centre (and so un-pin) the stage.
      style={{ height: `calc(100svh + ${LAST * STEP}svh)`, display: 'block', background: BACKGROUND }}
    >
      <div className="sticky top-0 flex h-[100svh] flex-col overflow-clip pb-[calc(4svh+64px)] pt-[clamp(84px,12svh,120px)] sm:pb-[4svh]">
        <div aria-hidden className="pointer-events-none absolute left-1/2 top-[58%] h-[55svh] w-[70vw] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-50 blur-3xl" style={{ background: `radial-gradient(closest-side, ${BLUE}66, transparent)` }} />

        <div className="relative mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">{heading}</div>

        <div className="relative mt-[4svh] min-h-0 flex-1" style={{ perspective: '1600px' }}>
          {TILES.map(({ icon, title, Visual }, i) => (
            <MovingTile key={title} index={i} progress={progress}>
              {(dim) => (
                <TileCard icon={icon} title={title} dim={dim}>
                  <Visual on={i <= reached} loop />
                </TileCard>
              )}
            </MovingTile>
          ))}
        </div>

        <div className="relative mt-[3svh] flex justify-center">
          {TILES.map(({ title }, i) => (
            <button key={title} type="button" onClick={() => toTile(i)} aria-label={title} aria-current={i === active ? 'step' : undefined} className="grid h-8 place-items-center px-1">
              <motion.span
                className="block h-1.5 rounded-full"
                initial={false}
                animate={{ width: i === active ? 28 : 8, backgroundColor: i === active ? SKY : 'rgba(255,255,255,0.25)' }}
                transition={{ duration: 0.35, ease: EASE }}
              />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};
