import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import { Handshake, Heart, Plus, Shield } from 'lucide-react';

const REVEAL_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

const coreValues = [
  {
    icon: Shield,
    title: 'Safety',
    description:
      'Non-negotiable. Guided by Vision Zero and engineered into everything we ship.',
    practices: ['High-visibility livery', 'Geofencing speed control', 'Double hand brakes', 'Running lights & signals'],
  },
  {
    icon: Heart,
    title: 'Courtesy',
    description:
      'Shared mobility only works when it works for everyone.',
    practices: ['Rider onboarding education', 'Community engagement', 'Pedestrian priority', 'Respectful operations'],
  },
  {
    icon: Handshake,
    title: 'Partnership',
    description:
      "Planned with our partner network, aligned to each city's vision, goals and policies.",
    practices: ['Municipal alignment', 'Transit integration', 'Local insights', 'Tailored deployments'],
  },
];

const useMediaQuery = (query: string) => {
  const [matches, setMatches] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setMatches(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);
  return matches;
};

/**
 * Opening a value makes it grow on every side; the cards beside it are shoved outward by that growth
 * and knocked off balance — the nearest hit first and hardest, the farther one a beat later.
 */
const knock = (i: number, selected: number | null, wide: boolean) => {
  const settle = { type: 'spring' as const, stiffness: 260, damping: 22 };
  if (selected === null || i === selected) return { x: 0, y: 0, rotate: 0, scale: 1, opacity: 1, transition: settle };
  const dir = Math.sign(i - selected);
  const hops = Math.abs(i - selected);
  const hit = { type: 'spring' as const, stiffness: 480, damping: 11, mass: 0.9, delay: 0.06 + (hops - 1) * 0.1 };
  return wide
    ? { x: dir * (26 + hops * 14), y: 10 + hops * 8, rotate: dir * (8 - hops * 2), scale: 0.86, opacity: 0.5, transition: hit }
    : { x: dir * 12, y: 0, rotate: dir * 2.5, scale: 0.95, opacity: 0.55, transition: hit };
};

const ValueCard = ({
  v, i, selected, onToggle, wide, copyRef,
}: {
  v: (typeof coreValues)[number];
  i: number;
  selected: number | null;
  onToggle: (i: number) => void;
  wide: boolean;
  copyRef: (el: HTMLDivElement | null) => void;
}) => {
  const isOpen = selected === i;
  const isCourtesy = v.title === 'Courtesy';
  const card = isCourtesy
    ? 'bg-[#FEC001] border border-[#FEC001] hover:shadow-xl dark:hover:shadow-[0_8px_40px_rgba(254,192,1,0.2)]'
    : 'bg-white dark:bg-[#0A0A0A] border-2 border-[#FEC001] hover:shadow-xl dark:hover:shadow-[0_8px_40px_rgba(254,192,1,0.1)]';
  const ink = isCourtesy ? 'text-black' : 'text-gray-900 dark:text-white';
  const body = isCourtesy ? 'text-black/80' : 'text-gray-500 dark:text-gray-400';
  const chip = isCourtesy
    ? 'bg-black/10 border border-black/15 text-black/80'
    : 'bg-[#FEC001]/10 border border-[#FEC001]/25 text-gray-700 dark:text-gray-200';

  return (
    <motion.div
      layout
      style={{ zIndex: isOpen ? 10 : 1 }}
      transition={{ layout: { type: 'spring', stiffness: 300, damping: 30 } }}
      className={`relative ${wide ? '' : 'w-full'}`}
    >
      <motion.div
        layout
        initial={false}
        animate={knock(i, selected, wide)}
        onClick={() => selected !== null && !isOpen && onToggle(i)}
        transition={{ layout: { type: 'spring', stiffness: 300, damping: 30 } }}
        className={`editorial-value-card group rounded-2xl transition-shadow duration-300 ${card} ${
          isOpen ? 'p-9 sm:p-11' : 'p-7 sm:p-8'
        } ${wide ? (isOpen ? 'w-[min(540px,42vw)]' : 'w-[min(340px,27vw)]') : 'w-full'} ${selected !== null && !isOpen ? 'cursor-pointer' : ''}`}
      >
        <div className={isOpen ? '' : 'md:min-h-[var(--value-copy-h)]'}>
          <div ref={copyRef}>
            <motion.div layout="position" className={`w-11 h-11 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center mb-5 ${isCourtesy ? 'bg-black/10 border border-black/15' : 'bg-[#FEC001]/[0.08] border border-[#FEC001]/15 group-hover:bg-[#FEC001]'} transition-colors`}>
              <v.icon className={`w-5 h-5 sm:w-6 sm:h-6 ${isCourtesy ? 'text-black' : 'text-[#FEC001] group-hover:text-black'} transition-colors`} />
            </motion.div>
            <motion.h3 layout="position" className={`font-bold font-display mb-3 tracking-tight ${ink} ${isOpen ? 'text-2xl sm:text-[1.7rem]' : 'text-lg sm:text-xl'}`}>
              {v.title}
            </motion.h3>
            <motion.p layout="position" className={`${body} text-sm sm:text-[15px] leading-relaxed`}>
              {v.description}
            </motion.p>
          </div>
        </div>

        <motion.button
          layout="position"
          onClick={(ev) => { ev.stopPropagation(); onToggle(i); }}
          className={`inline-flex items-center gap-1.5 mt-5 text-xs font-bold tracking-wider uppercase transition-colors ${isCourtesy ? 'text-black/70 hover:text-black' : 'text-[#FEC001] hover:text-[#FFD00F]'}`}
          aria-expanded={isOpen}
        >
          <motion.span animate={{ rotate: isOpen ? 45 : 0 }} transition={{ duration: 0.2 }} className="inline-flex">
            <Plus className="w-3.5 h-3.5" />
          </motion.span>
          {isOpen ? 'Hide details' : 'See in action'}
        </motion.button>

        <AnimatePresence initial={false}>
          {isOpen && (
            <motion.div
              key="practices"
              layout="position"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.35, ease: REVEAL_EASE }}
              className="overflow-hidden"
            >
              <motion.div
                className="flex flex-wrap gap-2 pt-4 mt-1"
                initial="hidden"
                animate="show"
                variants={{ hidden: {}, show: { transition: { staggerChildren: 0.05, delayChildren: 0.1 } } }}
              >
                {v.practices.map((p) => (
                  <motion.span
                    key={p}
                    variants={{ hidden: { opacity: 0, y: 6, scale: 0.9 }, show: { opacity: 1, y: 0, scale: 1 } }}
                    transition={{ duration: 0.25, ease: REVEAL_EASE }}
                    className={`inline-flex items-center px-3 py-1.5 rounded-full text-[11px] font-semibold ${chip}`}
                  >
                    {p}
                  </motion.span>
                ))}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
};

/**
 * The three values, side by side. The cards are simply there when the section arrives, like any other
 * part of the page; the only movement is a card opening when it is asked to.
 */
export const CoreValues = () => {
  const wide = useMediaQuery('(min-width: 768px)');
  const [selected, setSelected] = useState<number | null>(null);
  const toggle = (i: number) => setSelected((s) => (s === i ? null : i));

  // Every card reserves the tallest resting copy height, so they sit level.
  const copyRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [copyH, setCopyH] = useState(0);
  useEffect(() => {
    const blocks = copyRefs.current.filter((el): el is HTMLDivElement => Boolean(el));
    const measure = () => setCopyH(Math.max(0, ...blocks.map((el) => el.offsetHeight)));
    const ro = new ResizeObserver(measure);
    blocks.forEach((el) => ro.observe(el));
    return () => ro.disconnect();
  }, []);

  return (
    <div data-glide-stop data-toc="Core values" className="relative">
      <div className="py-16 sm:py-24">
        {/* layout: the heading keeps its place smoothly as an opening card makes the row taller. */}
        <motion.div layout="position" className="text-center mb-10 sm:mb-14 px-4">
          <p className="text-xs font-bold tracking-[0.2em] text-[#FEC001] uppercase mb-3">Our Operating Principles</p>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold font-display text-gray-900 dark:text-white mb-4 tracking-tight">
            SCOOTY <span className="text-[#FEC001]">Core Values</span>
          </h2>
        </motion.div>

        <LayoutGroup>
          <div
            className={wide ? 'flex items-center justify-center gap-6 px-4' : 'flex flex-col items-center gap-5 px-4'}
            style={{ '--value-copy-h': `${copyH}px` } as CSSProperties}
          >
            {coreValues.map((v, i) => (
              <ValueCard
                key={v.title}
                v={v}
                i={i}
                selected={selected}
                onToggle={toggle}
                wide={wide}
                copyRef={(el) => { copyRefs.current[i] = el; }}
              />
            ))}
          </div>
        </LayoutGroup>
      </div>
    </div>
  );
};
