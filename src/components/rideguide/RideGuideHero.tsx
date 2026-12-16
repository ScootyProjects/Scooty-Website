import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { SiteImage } from '../ui/SiteImage';
import { ScrollCue } from '../ui/ScrollCue';
import { RideGuidePlayer } from './RideGuidePlayer';

/*
 * The RideGuide page's hero: the app itself, playing one morning trip on the RideGuide 2.0 prototype's
 * own screens, over the city's transit lines. The screens are sample data, and the caption says so.
 */

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
const CTA = '#1d5fd1';

/** The city's lines behind the phone: the colours of the map in the screens, with a pulse running each one. */
const TransitLines = () => {
  const lines = [
    { d: 'M-40 760 C 260 700, 420 520, 640 470 S 1040 300, 1480 120', color: '#FEC001' },
    { d: 'M-40 300 C 220 340, 420 420, 700 600 S 1120 820, 1480 760', color: '#3b82f6' },
    { d: 'M380 -40 C 420 200, 560 360, 820 420 S 1180 560, 1300 940', color: '#2e9e5b' },
  ];
  return (
    <svg aria-hidden viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" className="pointer-events-none absolute inset-0 h-full w-full">
      {lines.map((line, i) => (
        <g key={line.color}>
          <path d={line.d} fill="none" stroke={line.color} strokeOpacity=".16" strokeWidth="3" strokeLinecap="round" />
          <path
            d={line.d}
            pathLength={1000}
            fill="none"
            stroke={line.color}
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray="70 930"
            className="rg-hero-pulse"
            style={{ animationDelay: `${i * -3.1}s`, opacity: 0.55 }}
          />
        </g>
      ))}
      {/* Stations on the phone's side only, and only where the copy sits beside them rather than above. */}
      <g className="hidden lg:inline">
        {[[820, 420], [1040, 300], [1180, 640]].map(([cx, cy]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="5" fill="#0b1626" stroke="#ffffff" strokeOpacity=".35" strokeWidth="2" />
        ))}
      </g>
    </svg>
  );
};

export const RideGuideHero = ({
  heroRef,
  headline,
  description,
  onTalk,
  onDemo,
}: {
  heroRef: (el: HTMLElement | null) => void;
  headline: string;
  description: string;
  onTalk: () => void;
  onDemo: () => void;
}) => {
  // "Every mode. One journey." → the second sentence carries the colour.
  const [first, ...rest] = headline.split('. ');
  const second = rest.join('. ');

  return (
    <section
      ref={heroRef}
      data-toc="Intro"
      className="relative isolate min-h-[100svh] overflow-hidden"
      style={{
        justifyContent: 'center',
        background:
          'radial-gradient(ellipse 55% 60% at 74% 46%, rgba(29,95,209,.45), transparent 62%), radial-gradient(ellipse 40% 35% at 12% 100%, rgba(254,192,1,.10), transparent 70%), linear-gradient(180deg, #040b15 0%, #081628 55%, #050d18 100%)',
      }}
    >
      <TransitLines />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{ backgroundImage: 'radial-gradient(circle, #fff 1px, transparent 1.2px)', backgroundSize: '26px 26px', maskImage: 'radial-gradient(ellipse 70% 70% at 60% 50%, #000, transparent 75%)', WebkitMaskImage: 'radial-gradient(ellipse 70% 70% at 60% 50%, #000, transparent 75%)' }}
      />

      <div className="absolute inset-x-0 top-0 z-20">
        <div className="mx-auto flex h-[68px] max-w-7xl items-center px-4 pt-3 sm:h-[78px] sm:px-6 sm:pt-5 lg:px-8">
          <Link to="/#services" aria-label="All solutions" className="inline-flex h-11 items-center gap-2 rounded-full bg-[#fffdf3] px-3.5 text-sm font-bold text-[#17140b] sm:px-5">
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">All solutions</span>
          </Link>
        </div>
      </div>

      <div className="relative z-10 mx-auto grid w-full max-w-7xl items-center gap-12 px-4 pb-14 pt-24 sm:px-6 lg:grid-cols-[0.92fr_1.08fr] lg:gap-4 lg:px-8 lg:pb-10 lg:pt-24">
        <div>
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }} className="flex items-center gap-3">
            <SiteImage src="/assets/rideguide/rideguide-mark.png" alt="" sizes="48px" loading="eager" className="h-11 w-11 sm:h-12 sm:w-12" />
            <span className="font-display text-2xl font-extrabold tracking-tight text-white sm:text-[1.7rem]">RideGuide</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.12, ease: EASE }}
            className="mt-8 font-display font-bold tracking-tight text-white text-[clamp(2.6rem,min(6.2vw,9vh),5.2rem)]"
            style={{ textShadow: 'none' }}
          >
            {second ? <>{first}.<br /><span className="bg-clip-text text-transparent" style={{ backgroundImage: 'linear-gradient(90deg, #7cc0ff 0%, #5aa9ff 40%, #7fd6a6 100%)' }}>{second}</span></> : headline}
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.2, ease: EASE }} className="mt-5 max-w-xl text-base leading-relaxed text-white/70 sm:text-lg">
            {description}
          </motion.p>

          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.28, ease: EASE }} className="mt-8 flex flex-wrap items-center gap-3">
            <button type="button" onClick={onTalk} className="group inline-flex h-12 items-center gap-2 rounded-full px-6 text-[15px] font-bold text-white transition-[filter] hover:brightness-110" style={{ background: CTA }}>
              Talk to our team
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </button>
            <ScrollCue label="See how it works" onClick={onDemo} />
          </motion.div>

        </div>

        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 0.15, ease: EASE }}
          className="[--w:min(66vw,270px)] lg:[--w:clamp(220px,calc((100svh_-_300px)/2.168),300px)]"
        >
          <RideGuidePlayer float sizes="(min-width: 1024px) 300px, 270px" />
        </motion.div>
      </div>
    </section>
  );
};
