import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode, RefObject } from 'react';
import { AnimatePresence, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion';
import { Pause, Play } from 'lucide-react';
import { useInView } from 'react-intersection-observer';
import { LEAF_PATH, LEAF_VIEWBOX } from '../../data/mapleLeaf';
import { glideToY } from '../../hooks/usePageGlide';
import { LeafGlobeCanvas } from '../ui/LeafGlobeCanvas';
import { ScrollCue } from '../ui/ScrollCue';

const RED = '#D80621'; // the flag's red
const SKY = '#d8ebf8';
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

/** The solid leaf, filling the box it is put in. Pressing it plays the anthem. */
const Leaf = ({ playing, toggle, shown }: { playing: boolean; toggle: () => void; shown: boolean }) => (
  <svg viewBox={LEAF_VIEWBOX} className="pointer-events-none block h-full w-full overflow-visible">
    <motion.path
      d={LEAF_PATH}
      role="button"
      tabIndex={shown ? 0 : -1}
      aria-label={playing ? 'Pause O Canada' : 'Play O Canada'}
      aria-pressed={playing}
      onClick={toggle}
      onKeyDown={(event: KeyboardEvent) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        toggle();
      }}
      className={`outline-none focus-visible:[stroke:#111] focus-visible:[stroke-width:60] ${shown ? 'cursor-pointer [pointer-events:visiblePainted]' : ''}`}
      fill={RED}
      animate={playing ? { scale: [1, 1.03, 1] } : { scale: 1 }}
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

/** Beside the leaf on a wide screen, under it on a narrow one. */
const LeafWords = () => (
  <span className="block text-center font-display text-[clamp(2.6rem,min(6.6vw,11vh),6rem)] font-extrabold leading-[0.98] tracking-tight text-[#14110b] lg:text-left">
    Built in<br /><span className="text-[#D80621]">Canada.</span>
  </span>
);

/**
 * The opening scene: a small leaf on the left with the words beside it (stacked on a narrow screen).
 * `leafBox` is the square the leaf fills, which the canvas measures so its dots start exactly on it.
 */
const LeafScene = ({ leafBox, leaf, words }: { leafBox?: RefObject<HTMLDivElement>; leaf: ReactNode; words: ReactNode }) => (
  <div className="pointer-events-none absolute inset-0">
    <div className="mx-auto grid h-full max-w-7xl place-content-center place-items-center gap-y-[5svh] px-4 pb-[10svh] sm:px-6 lg:grid-cols-[5fr_6fr] lg:place-content-stretch lg:gap-x-12 lg:px-8 lg:pb-0">
      <div ref={leafBox} className="relative aspect-square h-[min(34svh,58vw)] lg:h-[min(50svh,32vw)]">{leaf}</div>
      <div className="lg:justify-self-start">{words}</div>
    </div>
  </div>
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

/**
 * Extra scroll the stage stays pinned for. It is two glides long (see computeStops in pageGlide.ts): the
 * first lifts the leaf off as a flock of geese, which then holds in flight; the second lands it as the globe.
 */
const PIN = '160svh';

/** Reduced motion: the leaf and the globe as two still scenes, one after the other. */
const StillStory = ({ playing, toggle }: { playing: boolean; toggle: () => void }) => {
  const formed = useMotionValue(1);
  return (
    <>
      <div className="relative h-[100svh] min-h-[600px] overflow-hidden bg-white">
        <LeafScene leaf={<Leaf playing={playing} toggle={toggle} shown />} words={<LeafWords />} />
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
 * "Built in Canada. Scaling globally.": the flag's red leaf, small on the left of a white stage. Scrolling
 * breaks it into dots that lift off as a flock of Canada geese over a pale sky; scrolling again sends the
 * flock on to land as a globe at night, with arcs leaving Ontario.
 */
export const CanadaStory = () => {
  const ref = useRef<HTMLDivElement | null>(null);
  const leafBox = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  // A glide crosses half the pin in under a second; the spring lets the dots take their time.
  const progress = useSpring(scrollYProgress, { stiffness: 34, damping: 17, mass: 1, restDelta: 0.0005 });
  const [leafShown, setLeafShown] = useState(true);
  useMotionValueEvent(progress, 'change', (v) => setLeafShown(v < 0.08));
  const [viewRef, inView] = useInView({ threshold: 0 });
  const { playing, toggle } = useAnthem(inView && (leafShown || Boolean(reduce)));

  // White for the leaf, a pale sky for the geese, night for the globe. The canvas keeps the same beats.
  const background = useTransform(progress, [0.1, 0.3, 0.6, 0.78], ['#ffffff', SKY, SKY, NIGHT]);
  const leafOpacity = useTransform(progress, [0.03, 0.1], [1, 0]);
  const chromeOpacity = useTransform(progress, [0.02, 0.09], [1, 0]);
  const builtOpacity = useTransform(progress, [0.55, 0.66], [1, 0]);
  const wordsOpacity = useTransform(progress, [0.84, 0.96], [0, 1]);
  const wordsY = useTransform(progress, [0.84, 0.96], [24, 0]);

  // On to the geese: half way down the pin.
  const onCue = () => {
    if (!ref.current) return;
    const box = ref.current.getBoundingClientRect();
    glideToY(box.top + window.scrollY + (box.height - window.innerHeight) / 2);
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
        <LeafScene
          leafBox={leafBox}
          leaf={<motion.div className="h-full w-full" style={{ opacity: leafOpacity }}><Leaf playing={playing} toggle={toggle} shown={leafShown} /></motion.div>}
          words={<motion.div aria-hidden style={{ opacity: builtOpacity }}><LeafWords /></motion.div>}
        />
        <LeafGlobeCanvas progress={progress} leafBox={leafBox} className="pointer-events-none absolute inset-0 h-full w-full" />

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
