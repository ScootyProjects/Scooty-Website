import { Link } from 'react-router-dom';
import { useCallback, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { products } from '../../data/products';
import { SiteImage } from '../ui/SiteImage';
import { ScrollCue } from '../ui/ScrollCue';
import { ScenePanel } from '../ui/ScenePanel';
import { TmText } from '../ui/TmText';
import { RideGuideScene } from '../ui/mobility/RideGuideScene';
import { glideToElement, glideToY } from '../../hooks/usePageGlide';
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import type { MotionValue } from 'framer-motion';
import { useInView } from 'react-intersection-observer';
import { ArrowRight } from 'lucide-react';

const REVEAL = [0.16, 1, 0.3, 1] as const;
const solutions = products;
type Solution = (typeof solutions)[number];
type SlideProps = { s: Solution; play: boolean; progress: MotionValue<number> };

/** A slide's colours on its cream panel: `accent` fills, `label` is the accent darkened enough to read as text. */
const THEMES = {
  micromobility: { accent: '#FEC001', label: '#8a6500', ink: '#17140b' },
  'ai-rideguide': { accent: '#3b82f6', label: '#1d5fd1', ink: '#0a2540' }, // the RideGuide logo's blue
} as const;
type Theme = (typeof THEMES)[keyof typeof THEMES];
const themeOf = (s: Solution): Theme => THEMES[s.slug as keyof typeof THEMES] ?? THEMES.micromobility;

const Cta = ({ to, accent }: { to: string; accent: string }) => (
  <Link
    to={to}
    draggable={false}
    className="group/cta inline-flex items-center gap-2 px-6 py-3 rounded-full font-bold text-sm text-black transition-transform duration-200 hover:scale-[1.03]"
    style={{ backgroundColor: accent }}
  >
    <span>Learn More</span>
    <ArrowRight className="w-4 h-4 group-hover/cta:translate-x-0.5 transition-transform duration-150" />
  </Link>
);

/** Chapter one of a slide: word-by-word headline, one line of copy, CTA. */
const SlideCopy = ({ s, play, theme, lead }: { s: Solution; play: boolean; theme: Theme; lead: ReactNode }) => (
  <div>
    {lead}
    <h3 className="font-display font-bold tracking-tight text-[clamp(1.85rem,min(6vw,5.6vh),3.2rem)] leading-[1.08]" style={{ color: theme.ink, textShadow: 'none' }}>
      {s.headline.split(' ').map((w, i) => (
        <span key={i} className="inline-block overflow-hidden align-bottom mr-[0.25em] pb-[0.14em] -mb-[0.14em]">
          <motion.span
            className="inline-block"
            initial={{ y: '110%' }}
            animate={play ? { y: 0 } : {}}
            transition={{ duration: 0.9, delay: 0.4 + i * 0.07, ease: REVEAL }}
          >
            <TmText>{w}</TmText>
          </motion.span>
        </span>
      ))}
    </h3>
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={play ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.8, delay: 0.9, ease: REVEAL }}
    >
      <p className="mt-3 max-w-xl text-[clamp(0.95rem,2vh,1.1rem)] leading-relaxed opacity-80" style={{ color: theme.ink }}>{s.summary}</p>
      <div className="mt-5">
        <Cta to={`/products/${s.slug}`} accent={theme.accent} />
      </div>
    </motion.div>
  </div>
);

/** Chapter two, reached by scrolling: how it works, from the product's own feature list. */
const SlideFeatures = ({ s, theme }: { s: Solution; theme: Theme }) => (
  <div style={{ color: theme.ink }}>
    <h3 className="font-display font-bold tracking-tight leading-[1.08] text-[clamp(1.75rem,min(5.4vw,5vh),2.8rem)]" style={{ textShadow: 'none' }}>
      {s.workflowTitle}
    </h3>
    <ol className="mt-5 grid gap-3 sm:mt-6 sm:grid-cols-3 sm:gap-6">
      {s.features.map((f, i) => (
        <li key={f.title} className="border-t pt-3" style={{ borderColor: `${theme.ink}26` }}>
          <span className="text-[11px] font-bold tracking-[0.2em]" style={{ color: theme.label }}>{String(i + 1).padStart(2, '0')}</span>
          <p className="mt-1 font-semibold text-[15px]">{f.title}</p>
          <p className="mt-1 hidden text-sm leading-relaxed opacity-75 sm:block">{f.text}</p>
        </li>
      ))}
    </ol>
    <div className="mt-6">
      <Cta to={`/products/${s.slug}`} accent={theme.accent} />
    </div>
  </div>
);

/** Scrolling through the pinned section hands chapter one over to chapter two. */
const useChapters = (progress: MotionValue<number>) => {
  const reduce = useReducedMotion();
  const d = reduce ? 0 : 36;
  return {
    one: {
      opacity: useTransform(progress, [0.05, 0.38], [1, 0]),
      y: useTransform(progress, [0.05, 0.38], [0, -d]),
      visibility: useTransform(progress, (v) => (v < 0.38 ? 'visible' : 'hidden')),
    },
    two: {
      opacity: useTransform(progress, [0.58, 0.9], [0, 1]),
      y: useTransform(progress, [0.58, 0.9], [d, 0]),
      visibility: useTransform(progress, (v) => (v > 0.58 ? 'visible' : 'hidden')),
    },
  };
};

/** Copy sits bottom-left, clear of the scroll cue; the frame lets clicks through to the scene everywhere else. */
const SlideFrame = ({ children }: { children: ReactNode }) => (
  <div className="pointer-events-none relative z-10 h-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col justify-end pt-36 sm:pt-28 pb-24 lg:pb-12">
    <div className="grid [&>*]:col-start-1 [&>*]:row-start-1 [&>*]:self-end [&>*]:pointer-events-auto">{children}</div>
  </div>
);

/* ------------------------------------------------------------------ */
/* Slide 1 — Micromobility: full-bleed photo                           */
/* ------------------------------------------------------------------ */
const ASPHALT = '#8d8b88'; // the photo's own foreground, for the strip below it on phones

const MicromobilitySlide = ({ s, play, progress }: SlideProps) => {
  const reduce = useReducedMotion();
  const zoom = useTransform(progress, [0, 1], [1, reduce ? 1 : 1.1]);
  const dim = useTransform(progress, [0, 1], [0, 0.45]);
  const chapters = useChapters(progress);
  const theme = themeOf(s);
  return (
    <div className="absolute inset-0" style={{ background: ASPHALT }}>
      {/* Wider than the screen and pinned right, so the sign at the photo's left edge stays out of frame.
          On phones the photo takes the top of the screen, which keeps the riders clear of the panel. */}
      <motion.div
        className="absolute right-0 top-0 h-[64%] w-full sm:h-full sm:w-[126%]"
        initial={{ scale: reduce ? 1 : 1.08 }}
        animate={play ? { scale: 1 } : {}}
        transition={{ duration: 6, ease: 'easeOut' }}
        style={{ originX: 0.8, originY: 0.6 }}
      >
        <motion.div className="absolute inset-0" style={{ scale: zoom, originX: 0.8, originY: 0.6 }}>
          <SiteImage
            src={s.image}
            alt={s.alt}
            // A 3:2 photo cropped to cover the screen, then zoomed slightly on scroll.
            sizes="max(126vw, 190vh)"
            draggable={false}
            className="w-full h-full object-cover"
            style={{ objectPosition: s.position }}
          />
        </motion.div>
        <div className="absolute inset-x-0 bottom-0 h-24 sm:hidden" style={{ background: `linear-gradient(to top, ${ASPHALT}, transparent)` }} />
      </motion.div>
      <motion.div className="absolute inset-0 bg-black" style={{ opacity: dim }} />
      <SlideFrame>
        <motion.div style={chapters.one} className="max-w-md">
          <ScenePanel>
            <SlideCopy
              s={s}
              play={play}
              theme={theme}
              lead={
                <motion.span
                  aria-hidden
                  initial={{ scaleX: 0 }}
                  animate={play ? { scaleX: 1 } : {}}
                  transition={{ duration: 1, delay: 0.2, ease: REVEAL }}
                  className="mb-4 block h-1 w-14 origin-left rounded-full"
                  style={{ backgroundColor: theme.accent }}
                />
              }
            />
          </ScenePanel>
        </motion.div>
        <motion.div style={chapters.two} className="max-w-2xl xl:max-w-3xl">
          <ScenePanel>
            <SlideFeatures s={s} theme={theme} />
          </ScenePanel>
        </motion.div>
      </SlideFrame>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Slide 2 — AI RideGuide: the hero's city, with a journey routed across it */
/* ------------------------------------------------------------------ */
const RideGuideSlide = ({ s, play, progress }: SlideProps) => {
  const chapters = useChapters(progress);
  const theme = themeOf(s);
  return (
    <div className="absolute inset-0 bg-[#0d1424]">
      <RideGuideScene play={play} />
      <SlideFrame>
        <motion.div style={chapters.one} className="max-w-xl">
          <ScenePanel>
            <SlideCopy
              s={s}
              play={play}
              theme={theme}
              lead={<SiteImage src="/rideguide-logo-transparent.png" alt="RideGuide" sizes="100px" draggable={false} className="mb-4 block h-12 w-auto select-none sm:h-16" />}
            />
          </ScenePanel>
        </motion.div>
        <motion.div style={chapters.two} className="max-w-2xl xl:max-w-3xl">
          <ScenePanel>
            <SlideFeatures s={s} theme={theme} />
          </ScenePanel>
        </motion.div>
      </SlideFrame>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Tabbed shell                                                        */
/* ------------------------------------------------------------------ */
const SLIDES = { micromobility: MicromobilitySlide, 'ai-rideguide': RideGuideSlide } as const;

/** Extra scroll the section stays pinned for; one glide carries the camera through it. */
const PIN = '80svh';

export const Services = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const tabsRef = useRef<(HTMLButtonElement | null)[]>([]);
  const [stageRef, inView] = useInView({ threshold: 0.35 });
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start start', 'end end'] });
  const [index, setIndex] = useState(0);
  const [dir, setDir] = useState(1);
  const [chapterTwo, setChapterTwo] = useState(false);
  useMotionValueEvent(scrollYProgress, 'change', (v) => setChapterTwo(v > 0.5));
  const n = solutions.length;

  const go = useCallback((next: number) => {
    setDir(next > index ? 1 : -1);
    setIndex((next + n) % n);
  }, [index, n]);

  const onTabKey = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    go(index + step);
    tabsRef.current[(index + step + n) % n]?.focus();
  };

  // From chapter one to chapter two, then on to the next part of the page.
  const onCue = () => {
    const section = sectionRef.current;
    if (!section) return;
    if (chapterTwo) glideToElement(document.getElementById('riders'));
    else glideToY(section.getBoundingClientRect().bottom + window.scrollY - window.innerHeight);
  };

  const s = solutions[index];
  const Slide = SLIDES[s.slug as keyof typeof SLIDES] ?? MicromobilitySlide;

  return (
    <section
      id="services"
      data-toc="Platform"
      ref={sectionRef}
      aria-labelledby="solutions-heading"
      className="relative"
      // Inline so it wins over the page-glide layout rules, which would centre the pinned stage.
      style={{ height: `calc(100svh + ${PIN})`, paddingBlock: 0, display: 'block' }}
    >
      <div ref={stageRef} className="sticky top-0 h-[100svh] min-h-[640px] w-full overflow-hidden isolate bg-black">
        <h2 id="solutions-heading" className="sr-only">Our Platform</h2>

        <AnimatePresence initial={false} custom={dir}>
          <motion.div
            key={s.slug}
            id="solutions-panel"
            custom={dir}
            className="absolute inset-0"
            initial={{ opacity: 0, clipPath: dir > 0 ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)' }}
            animate={{ opacity: 1, clipPath: 'inset(0 0 0 0%)' }}
            exit={{ opacity: 0.4 }}
            transition={{ duration: 0.9, ease: REVEAL }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.12}
            onDragEnd={(_, info) => {
              if (info.offset.x < -80) go(index + 1);
              else if (info.offset.x > 80) go(index - 1);
            }}
            role="tabpanel"
            aria-labelledby={`solutions-tab-${s.slug}`}
          >
            <Slide s={s} play={inView} progress={scrollYProgress} />
          </motion.div>
        </AnimatePresence>

        {/* The section's only navigation: on the floating logo's line, or under it on phones. */}
        <div className="pointer-events-none absolute inset-x-0 top-[76px] z-30 sm:top-5">
          <div className="mx-auto flex max-w-7xl justify-center px-4 sm:h-[58px] sm:items-center sm:justify-start sm:px-6 lg:justify-center lg:px-8">
            <motion.div
              role="tablist"
              aria-labelledby="solutions-heading"
              onKeyDown={onTabKey}
              initial={{ opacity: 0, y: -10 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.8, ease: REVEAL }}
              className="pointer-events-auto flex rounded-full bg-[#fffdf3] p-1.5"
            >
              {solutions.map((p, i) => (
                <button
                  key={p.slug}
                  ref={(el) => { tabsRef.current[i] = el; }}
                  id={`solutions-tab-${p.slug}`}
                  type="button"
                  role="tab"
                  aria-selected={i === index}
                  aria-controls="solutions-panel"
                  tabIndex={i === index ? 0 : -1}
                  onClick={() => i !== index && go(i)}
                  className={`relative h-11 rounded-full px-5 text-sm font-bold transition-colors sm:px-6 ${i === index ? 'text-black' : 'text-[#17140b]/65 hover:text-[#17140b]'}`}
                >
                  {i === index && (
                    <motion.span
                      layoutId="solutions-tab-fill"
                      className="absolute inset-0 rounded-full"
                      style={{ backgroundColor: themeOf(p).accent }}
                      transition={{ duration: 0.5, ease: REVEAL }}
                    />
                  )}
                  <span className="relative">{p.tag}</span>
                </button>
              ))}
            </motion.div>
          </div>
        </div>

        {/* Says the scene scrolls. Bottom right, or centred under the panel where the panel takes the full width. */}
        <div className="pointer-events-none absolute inset-x-0 bottom-7 z-30 lg:bottom-12">
          <div className="mx-auto flex max-w-7xl justify-center px-4 sm:px-6 lg:justify-end lg:px-8">
            <ScrollCue label={chapterTwo ? 'Continue' : 'See how it works'} onClick={onCue} className="pointer-events-auto" />
          </div>
        </div>
      </div>
    </section>
  );
};
