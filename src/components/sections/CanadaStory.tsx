import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { AnimatePresence, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion';
import { Pause, Play } from 'lucide-react';
import { useInView } from 'react-intersection-observer';
import { LEAF_CSS_SIZE, LEAF_PATH, LEAF_VIEWBOX } from '../../data/mapleLeaf';
import { glideToY } from '../../hooks/usePageGlide';
import { LeafGlobeCanvas } from '../ui/LeafGlobeCanvas';
import { ScrollCue } from '../ui/ScrollCue';

const RED = '#D80621'; // the flag's red
const NIGHT = '#0a1220';
const EASE = [0.16, 1, 0.3, 1] as const;

/** "O Canada", United States Navy Band (public domain). See media-originals/README.md. */
const ANTHEM_SRC = '/assets/audio/o-canada.mp3';

/** Click-to-play anthem: loaded on first press only, and paused once the leaf is gone. */
const useAnthem = (visible: boolean) => {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const toggle = () => {
    if (!audio.current) {
      const a = new Audio(ANTHEM_SRC);
      a.addEventListener('play', () => setPlaying(true));
      a.addEventListener('pause', () => setPlaying(false));
      a.addEventListener('ended', () => { a.currentTime = 0; setPlaying(false); });
      audio.current = a;
    }
    if (audio.current.paused) audio.current.play().catch(() => setPlaying(false));
    else audio.current.pause();
  };
  useEffect(() => { if (!visible) audio.current?.pause(); }, [visible]);
  useEffect(() => () => audio.current?.pause(), []);
  return { playing, toggle };
};

/** The solid leaf. Pressing it plays the anthem. */
const Leaf = ({ playing, toggle, shown }: { playing: boolean; toggle: () => void; shown: boolean }) => (
  <svg viewBox={LEAF_VIEWBOX} className="pointer-events-none absolute left-1/2 top-1/2 aspect-square -translate-x-1/2 -translate-y-1/2 overflow-visible" style={{ height: LEAF_CSS_SIZE }}>
    <motion.path
      d={LEAF_PATH}
      role="button"
      tabIndex={shown ? 0 : -1}
      aria-label={playing ? 'Pause O Canada' : 'Play O Canada'}
      aria-pressed={playing}
      onClick={toggle}
      onKeyDown={(e: KeyboardEvent) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        toggle();
      }}
      className={`outline-none focus-visible:[stroke:#fff] focus-visible:[stroke-width:40] ${shown ? 'cursor-pointer [pointer-events:visiblePainted]' : ''}`}
      fill={RED}
      animate={playing ? { scale: [1, 1.02, 1] } : { scale: 1 }}
      transition={playing ? { duration: 1.6, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.4 }}
    />
  </svg>
);

/** A hint until pressed, then a now-playing pill that pauses it. */
const AnthemControl = ({ playing, toggle }: { playing: boolean; toggle: () => void }) => (
  <AnimatePresence mode="wait" initial={false}>
    <motion.button
      key={playing ? 'playing' : 'idle'}
      type="button"
      onClick={toggle}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.3, ease: EASE }}
      className={`pointer-events-auto flex h-11 items-center gap-3 rounded-full px-4 text-xs font-semibold ${playing ? 'bg-[#D80621] text-white' : 'border border-[#D80621]/40 bg-white text-[#9e0414]'}`}
      aria-label={playing ? 'Pause O Canada' : 'Play O Canada'}
    >
      {playing ? <>Now playing: O Canada <Pause className="h-3.5 w-3.5" /></> : <><Play className="h-3.5 w-3.5" /> Press the leaf</>}
    </motion.button>
  </AnimatePresence>
);

/** Sits in the leaf's broad middle, below the notches. */
const LeafWords = () => (
  <span className="block text-center font-display text-[clamp(2.1rem,min(6vw,9.5vh),5.6rem)] font-extrabold leading-[0.98] tracking-tight text-white">
    Built in<br />Canada.
  </span>
);

const GlobeWords = () => (
  <>
    <span className="block font-display text-[clamp(2.5rem,min(6vw,10vh),5.4rem)] font-extrabold leading-[1] tracking-tight text-white">
      Scaling<br /><span className="text-[#FEC001]">globally.</span>
    </span>
    <p className="mx-auto mt-5 max-w-sm text-base leading-relaxed text-white/75 sm:text-lg lg:mx-0">
      Mobility technology engineered in Ontario by local talent with world-class experience.
    </p>
  </>
);

/** Extra scroll the stage stays pinned for while the leaf becomes the globe; one glide plays it. */
const PIN = '80svh';

/** Reduced motion: the leaf and the globe as two still scenes, one after the other. */
const StillStory = ({ playing, toggle }: { playing: boolean; toggle: () => void }) => {
  const formed = useMotionValue(1);
  return (
    <>
      <div className="relative h-[100svh] min-h-[600px] overflow-hidden bg-white">
        <Leaf playing={playing} toggle={toggle} shown />
        <div aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center pt-[min(14svh,20vw)]"><LeafWords /></div>
        <div className="absolute bottom-8 left-4 sm:left-8"><AnthemControl playing={playing} toggle={toggle} /></div>
      </div>
      <div className="relative h-[100svh] min-h-[600px] overflow-hidden" style={{ background: NIGHT }}>
        <LeafGlobeCanvas progress={formed} still className="absolute inset-0 h-full w-full" />
        <div className="relative mx-auto flex h-full max-w-7xl flex-col justify-end px-4 pb-20 text-center sm:px-6 lg:justify-center lg:px-8 lg:pb-0 lg:text-left"><GlobeWords /></div>
      </div>
    </>
  );
};

/**
 * "Built in Canada. Scaling globally.": the flag's red leaf on white, which scrolling breaks into dots that
 * land as a globe, with arcs leaving Ontario.
 */
export const CanadaStory = () => {
  const ref = useRef<HTMLDivElement | null>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  // A glide crosses the pin in under a second; the spring lets the dots take their time landing.
  const progress = useSpring(scrollYProgress, { stiffness: 34, damping: 17, mass: 1, restDelta: 0.0005 });
  const [leafShown, setLeafShown] = useState(true);
  useMotionValueEvent(progress, 'change', (v) => setLeafShown(v < 0.2));
  const [viewRef, inView] = useInView({ threshold: 0 });
  const { playing, toggle } = useAnthem(inView && (leafShown || Boolean(reduce)));

  const background = useTransform(progress, [0.16, 0.3], ['#ffffff', NIGHT]);
  const leafOpacity = useTransform(progress, [0.06, 0.18], [1, 0]);
  const chromeOpacity = useTransform(progress, [0.02, 0.12], [1, 0]);
  const wordsOpacity = useTransform(progress, [0.72, 0.92], [0, 1]);
  const wordsY = useTransform(progress, [0.72, 0.92], [24, 0]);

  const onCue = () => {
    if (ref.current) glideToY(ref.current.getBoundingClientRect().bottom + window.scrollY - window.innerHeight);
  };

  const heading = <h2 className="sr-only">Built in Canada. Scaling globally.</h2>;
  if (reduce) return <div ref={(el) => { ref.current = el; viewRef(el); }} className="relative">{heading}<StillStory playing={playing} toggle={toggle} /></div>;

  return (
    <motion.div
      ref={(el) => { ref.current = el; viewRef(el); }}
      data-glide-stop
      data-toc="Built in Canada"
      className="relative"
      // Inline, so it wins over the page-glide rule that would centre (and so un-pin) the stage.
      style={{ height: `calc(100svh + ${PIN})`, display: 'block', minHeight: 0, backgroundColor: background }}
    >
      <div className="sticky top-0 h-[100svh] min-h-[600px] overflow-clip">
        {heading}
        <motion.div className="absolute inset-0" style={{ opacity: leafOpacity }}>
          <Leaf playing={playing} toggle={toggle} shown={leafShown} />
        </motion.div>
        <LeafGlobeCanvas progress={progress} className="pointer-events-none absolute inset-0 h-full w-full" />
        <motion.div aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center pt-[min(14svh,20vw)]" style={{ opacity: leafOpacity }}>
          <LeafWords />
        </motion.div>

        <div className="pointer-events-none absolute inset-0">
          <div className="mx-auto flex h-full max-w-7xl flex-col justify-end px-4 pb-[12vh] text-center sm:px-6 lg:justify-center lg:px-8 lg:pb-0 lg:text-left">
            <motion.div style={{ opacity: wordsOpacity, y: wordsY }}><GlobeWords /></motion.div>
          </div>
        </div>

        {/* The leaf's controls, which leave with it. */}
        <motion.div className="pointer-events-none absolute inset-x-0 bottom-7 z-10 lg:bottom-12" style={{ opacity: chromeOpacity, visibility: leafShown ? 'visible' : 'hidden' }}>
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <AnthemControl playing={playing} toggle={toggle} />
            <ScrollCue label="Continue" onClick={onCue} className="pointer-events-auto border border-black/10" />
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
};
