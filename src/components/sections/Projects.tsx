import { SiteImage } from '../ui/SiteImage';
import { motion, AnimatePresence } from 'framer-motion';
import type { PanInfo } from 'framer-motion';
import { useInView } from 'react-intersection-observer';
import { ArrowRight, ChevronLeft, ChevronRight, Quote, X } from 'lucide-react';
import { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { governmentQuotes } from '../../data/projects';
import { CoreValues } from './CoreValues';
import { CanadaStory } from './CanadaStory';

const CAROUSEL_EASE: [number, number, number, number] = [0.25, 0.46, 0.45, 0.94];
const REVEAL_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
// Cards past the first few start together, so the scroller's far end isn't left empty for a second.
const revealDelay = (i: number) => 0.08 + Math.min(i, 4) * 0.09;

// ── Text card style presets ──────────────────────────────────────────────────
const textCardStyles = [
  { bg: 'bg-[#FEC001]', quote: 'text-black/25', body: 'text-black/85', name: 'text-black', sub: 'text-black/55', divider: 'bg-black/20' },
  { bg: 'bg-indigo-700', quote: 'text-white/25', body: 'text-white/85', name: 'text-white', sub: 'text-indigo-200', divider: 'bg-indigo-400/60' },
  { bg: 'bg-rose-600', quote: 'text-white/25', body: 'text-white/85', name: 'text-white', sub: 'text-rose-200', divider: 'bg-rose-300/60' },
];

const QuoteTextCard = ({
  q,
  i,
  styleIdx,
  inView,
  onClick,
  className = '',
}: {
  q: typeof governmentQuotes[0];
  i: number;
  styleIdx: number;
  inView: boolean;
  onClick: () => void;
  className?: string;
}) => {
  const s = textCardStyles[styleIdx];
  // styleIdx 0 is the yellow card — a white ring is invisible on it, so use black.
  const ringColor = styleIdx === 0 ? 'focus-visible:ring-black' : 'focus-visible:ring-white';
  return (
    <motion.button
      initial={{ opacity: 0, y: 10 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.55, delay: revealDelay(i), ease: REVEAL_EASE }}
      onClick={onClick}
      className={`relative rounded-2xl p-5 sm:p-7 flex flex-col justify-between text-left cursor-pointer group h-full focus:outline-none focus-visible:ring-2 ${ringColor} ${s.bg} ${className}`}
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.985 }}
    >
      <div>
        <Quote className={`w-5 h-5 sm:w-7 sm:h-7 mb-3 sm:mb-4 ${s.quote}`} />
        <p className={`text-sm sm:text-[15px] leading-relaxed line-clamp-4 ${s.body}`}>
          "{q.quote}"
        </p>
      </div>
      <div className="mt-6">
        <div className={`w-8 h-px mb-4 ${s.divider}`} />
        <p className={`font-bold text-sm leading-tight ${s.name}`}>{q.name}</p>
        <p className={`text-xs mt-1 leading-snug ${s.sub}`}>{q.title}</p>
        <span className={`inline-flex items-center gap-1 mt-4 text-xs font-semibold group-hover:gap-2 transition-all duration-200 ${s.sub}`}>
          Read full quote <ChevronRight className="w-3 h-3" />
        </span>
      </div>
    </motion.button>
  );
};

const QuoteImageCard = ({
  q,
  i,
  inView,
  onClick,
  sizes,
  className = '',
}: {
  q: typeof governmentQuotes[0];
  i: number;
  inView: boolean;
  onClick: () => void;
  sizes: string;
  className?: string;
}) => (
  <motion.button
    initial={{ opacity: 0, scale: 0.98 }}
    animate={inView ? { opacity: 1, scale: 1 } : {}}
    transition={{ duration: 0.6, delay: revealDelay(i), ease: REVEAL_EASE }}
    onClick={onClick}
    className={`relative rounded-2xl overflow-hidden group cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FEC001] focus-visible:ring-offset-2 focus-visible:ring-offset-black h-full w-full ${className}`}
    whileHover={{ y: -3 }}
    whileTap={{ scale: 0.985 }}
  >
    <SiteImage
      src={q.image}
      alt={q.name}
      className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
      style={{ objectPosition: q.imagePosition }}
      sizes={sizes}
      draggable={false}
      loading="lazy"
      decoding="async"
    />
    <div className="absolute inset-0 bg-gradient-to-t from-black via-black/35 to-transparent" />
    <div className="absolute inset-0 rounded-2xl ring-1 ring-transparent group-hover:ring-[#FEC001]/50 transition-all duration-300" />
    <div className="absolute bottom-0 left-0 right-0 p-5 sm:p-6">
      <Quote className="w-4 h-4 sm:w-5 sm:h-5 text-[#FEC001] mb-2.5" />
      <p className="text-white font-bold text-sm leading-snug">{q.name}</p>
      <p className="text-[#FEC001]/80 text-xs mt-0.5">{q.title}</p>
      <p className="text-white/60 text-sm mt-2.5 line-clamp-3 leading-relaxed">"{q.quote}"</p>
      <span className="inline-flex items-center gap-1 mt-3 text-xs text-[#FEC001]/80 font-semibold group-hover:gap-2 transition-all duration-200">
        Read full quote <ChevronRight className="w-3 h-3" />
      </span>
    </div>
  </motion.button>
);

const QuotesScroller = ({
  quotes,
  inView,
  onSelect,
}: {
  quotes: typeof governmentQuotes;
  inView: boolean;
  onSelect: (idx: number) => void;
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const dragStart = useRef<number | null>(null);
  const dragged = useRef(false);

  // Touch and trackpads scroll natively; a mouse has no way to scroll sideways, so it drags instead.
  const onPan = (event: PointerEvent, info: PanInfo) => {
    const scroller = scrollRef.current;
    if (!scroller || event.pointerType !== 'mouse') return;
    dragged.current = true;
    if (dragStart.current === null) dragStart.current = scroller.scrollLeft;
    scroller.scrollLeft = dragStart.current - info.offset.x;
  };

  return (
    <div className="relative">
      <motion.div
        ref={scrollRef}
        className="overflow-x-auto scrollbar-hide pb-4 overscroll-x-contain overscroll-y-auto select-none cursor-grab active:cursor-grabbing"
        style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y pan-x' }}
        onPointerDownCapture={() => {
          dragged.current = false;
        }}
        onPan={onPan}
        onPanEnd={() => {
          dragStart.current = null;
        }}
        onClickCapture={(event) => {
          if (!dragged.current) return;
          event.preventDefault();
          event.stopPropagation();
          dragged.current = false;
        }}
      >
        <div
          className="grid gap-3.5 px-4 sm:px-6 lg:px-8"
          style={{
            gridTemplateRows: 'repeat(2, minmax(260px, auto))',
            gridAutoFlow: 'column dense',
            gridAutoColumns: 'clamp(260px, 30vw, 320px)',
          }}
        >
          {quotes.map((q, i) => {
            const m = i % 5;
            // Pattern repeats the original 5-card collage every 3 columns:
            //   col A: text(0)  / image      (text on top, short image fills gap below)
            //   col B: image(1) (tall, spans both rows)
            //   col C: text(3)  / text(4)
            if (m === 1) {
              return (
                <div key={i} className="row-span-2">
                  <QuoteImageCard
                    q={q} i={i}
                    inView={inView}
                    onClick={() => onSelect(i)}
                    sizes="800px"
                    className="w-full h-full"
                  />
                </div>
              );
            }
            if (m === 2) {
              return (
                <QuoteImageCard
                  key={i} q={q} i={i}
                  inView={inView}
                  onClick={() => onSelect(i)}
                  sizes="400px"
                  className="w-full h-full"
                />
              );
            }
            const styleIdx = m === 0 ? 0 : m === 3 ? 1 : 2;
            return (
              <QuoteTextCard
                key={i} q={q} i={i} styleIdx={styleIdx}
                inView={inView}
                onClick={() => onSelect(i)}
                className="w-full h-full"
              />
            );
          })}
        </div>
      </motion.div>
    </div>
  );
};

/** Facts mirror each partner's city page (CityPage.tsx). */
const caseStudies = [
  {
    city: 'Brampton',
    slug: 'brampton',
    image: '/assets/Cities/Brampton/brampton-hero.png',
    meta: 'Since April 2023 · E-Scooters',
    summary: 'Our first Ontario deployment: city-wide e-scooters in one of Canada\'s fastest-growing cities.',
  },
  {
    city: 'Barrie',
    slug: 'barrie',
    image: '/assets/Cities/Barrie/barrie-hero.png',
    meta: 'Since June 2024 · E-Bikes',
    summary: 'E-bikes along the waterfront, with every ride starting and ending at Centennial Park.',
  },
  {
    city: 'Metrolinx',
    slug: 'metrolinx',
    image: '/assets/mainPage/metrolinx.jpg',
    meta: 'Since 2024 · Transit partner',
    summary: 'Closing the first-and-last-mile gap to and from the GO Transit network across the GTHA.',
  },
];

export const Projects = () => {
  const [ref, inView] = useInView({ triggerOnce: true, threshold: 0.08 });
  const [quotesRef, quotesInView] = useInView({ triggerOnce: true, threshold: 0.06 });
  const [selectedQuote, setSelectedQuote] = useState<number | null>(null);
  return (
    <section id="impact" ref={ref} className="relative overflow-clip">

      {/* ── CORE VALUES ── */}
      <CoreValues />

      {/* ── GOVERNMENT QUOTES ── */}
      <div ref={quotesRef} data-glide-stop data-toc="What people say" className="py-16 sm:py-24 ls:py-8 border-t border-gray-100 dark:border-white/[0.05]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={quotesInView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.6, ease: REVEAL_EASE }}
            className="text-center mb-10 sm:mb-14"
          >
            <div className="relative inline-block isolate">
              <span
                aria-hidden
                className="absolute inset-0 bg-gradient-to-r from-transparent via-[#FEC001]/20 to-transparent blur-2xl pointer-events-none -z-10"
              />
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold font-display text-gray-900 dark:text-white tracking-tight">
                What people are saying about <span className="text-[#FEC001]">SCOOTY</span>
              </h2>
            </div>
          </motion.div>
        </div>

        {/* ── Edge-to-edge horizontal scroll (sideways only) ── */}
        <QuotesScroller
          quotes={governmentQuotes}
          inView={quotesInView}
          onSelect={setSelectedQuote}
        />

      </div>

      {/* ── BUILT PROUDLY IN CANADA ── its own full-screen stop */}
      <CanadaStory />

      {/* ── QUOTE MODAL ── */}
      <AnimatePresence>
        {selectedQuote !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-8"
            onClick={() => setSelectedQuote(null)}
          >
            <div className="absolute inset-0 bg-black/80 backdrop-blur-md" />
            <motion.div
              initial={{ opacity: 0, y: 48 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 48 }}
              transition={{ duration: 0.3, ease: CAROUSEL_EASE }}
              onClick={e => e.stopPropagation()}
              className="relative w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl max-h-[90vh] overflow-y-auto"
            >
              {/* Drag handle (mobile only) */}
              <div className="sm:hidden flex justify-center pt-3 pb-1 bg-white dark:bg-[#0A0A0A]">
                <div className="w-9 h-1 rounded-full bg-gray-200 dark:bg-white/15" />
              </div>
              {/* Image header */}
              <div className="relative h-44 sm:h-72">
                <SiteImage sizes="(min-width: 640px) 672px, 100vw"
                  src={governmentQuotes[selectedQuote].image}
                  alt={governmentQuotes[selectedQuote].name}
                  className="absolute inset-0 w-full h-full object-cover object-top"
                  loading="lazy"
                  decoding="async"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-black/10 to-black/75" />
                <button
                  onClick={() => setSelectedQuote(null)}
                  className="absolute top-4 right-4 w-8 h-8 bg-black/50 backdrop-blur-sm rounded-full flex items-center justify-center text-white hover:bg-black/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FEC001] transition-colors"
                  aria-label="Close"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
                <div className="absolute bottom-5 left-5 sm:left-7">
                  <p className="text-white font-bold text-base sm:text-lg leading-tight">
                    {governmentQuotes[selectedQuote].name}
                  </p>
                  <p className="text-[#FEC001]/80 text-xs sm:text-sm mt-0.5">
                    {governmentQuotes[selectedQuote].title}
                  </p>
                </div>
              </div>
              {/* Quote body */}
              <div className="bg-white dark:bg-[#0A0A0A] px-5 py-6 sm:px-8 sm:py-8">
                <Quote className="w-7 h-7 text-[#FEC001] mb-4" />
                <p className="text-gray-700 dark:text-gray-200 text-base sm:text-lg leading-relaxed">
                  "{governmentQuotes[selectedQuote].quote}"
                </p>
                <div className="flex items-center justify-between mt-8 pt-5 border-t border-gray-100 dark:border-white/[0.07]">
                  <button
                    onClick={() => setSelectedQuote((selectedQuote - 1 + governmentQuotes.length) % governmentQuotes.length)}
                    className="flex items-center gap-1.5 text-sm text-gray-400 hover:text-[#FEC001] rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FEC001] transition-colors duration-200"
                  >
                    <ChevronLeft className="w-4 h-4" /> Previous
                  </button>
                  <span className="text-xs text-gray-300 dark:text-gray-600 tabular-nums">
                    {selectedQuote + 1} / {governmentQuotes.length}
                  </span>
                  <button
                    onClick={() => setSelectedQuote((selectedQuote + 1) % governmentQuotes.length)}
                    className="flex items-center gap-1.5 text-sm text-gray-400 hover:text-[#FEC001] rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FEC001] transition-colors duration-200"
                  >
                    Next <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── CASE STUDIES ── */}
      <div data-glide-stop data-toc="Case studies" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 ls:py-8">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6, delay: 0.3, ease: REVEAL_EASE }}
          className="flex items-end justify-between gap-6 mb-8 sm:mb-10"
        >
          <h3 className="text-2xl sm:text-3xl font-bold font-display text-gray-900 dark:text-white tracking-tight">
            Case Studies
          </h3>
          <Link
            to="/partners"
            className="group/all inline-flex items-center gap-1.5 text-sm font-semibold text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
          >
            All partners
            <ArrowRight className="w-4 h-4 transition-transform group-hover/all:translate-x-0.5" />
          </Link>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-10">
          {caseStudies.map((study, index) => (
            <motion.div
              key={study.slug}
              initial={{ opacity: 0, y: 10 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.55, delay: 0.38 + index * 0.12, ease: REVEAL_EASE }}
            >
              <Link to={`/partners/${study.slug}`} className="group block rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FEC001] focus-visible:ring-offset-4 dark:focus-visible:ring-offset-black">
                <div className="aspect-[4/3] overflow-hidden rounded-2xl bg-gray-100 dark:bg-white/5">
                  <SiteImage
                    src={study.image}
                    alt={study.city}
                    className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                    sizes="(min-width: 768px) 33vw, 100vw"
                  />
                </div>
                <p className="mt-5 text-[13px] text-gray-500 dark:text-gray-500">{study.meta}</p>
                <div className="mt-1 flex items-center justify-between gap-4">
                  <h4 className="text-xl font-bold font-display text-gray-900 dark:text-white tracking-tight">
                    {study.city}
                  </h4>
                  <ArrowRight className="w-5 h-5 shrink-0 text-gray-300 dark:text-gray-600 transition-all duration-200 group-hover:translate-x-0.5 group-hover:text-[#FEC001]" />
                </div>
                <p className="mt-2 text-[15px] leading-relaxed text-gray-600 dark:text-gray-400">
                  {study.summary}
                </p>
              </Link>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};
