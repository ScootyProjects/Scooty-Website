import { motion, useReducedMotion } from 'framer-motion';
import { createContext, useContext, useState } from 'react';
import type { ReactNode, SVGProps } from 'react';
import { useInView } from 'react-intersection-observer';
import { Linkedin, Twitter, Instagram, Facebook } from 'lucide-react';
import { RiderEBike, RiderEScooter } from '../ui/riderVehicles';


const TikTokIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 0 0-.79-.05 6.34 6.34 0 0 0-6.34 6.34 6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.33-6.34V8.69a8.18 8.18 0 0 0 4.78 1.52V6.76a4.85 4.85 0 0 1-1.01-.07z" />
  </svg>
);

const YELLOW = '#FEC001';
const INK = '#14140f';

/** True inside a vehicle mirrored to drive right to left. */
const Mirrored = createContext(false);

/** Vehicle lettering, flipped back about its own centre when the vehicle is mirrored, so it always reads. */
const Label = ({ x, ...props }: SVGProps<SVGTextElement> & { x: number }) => {
  const mirrored = useContext(Mirrored);
  return <text x={x} textAnchor="middle" transform={mirrored ? `translate(${2 * x} 0) scale(-1 1)` : undefined} {...props} />;
};

/** A wheel that spins about its own hub (the group's box is centred on it). */
const Wheel = ({ cx, cy, r, spokes, spin }: { cx: number; cy: number; r: number; spokes: number; spin: number }) => (
  <g transform={`translate(${cx} ${cy})`}>
    <motion.g animate={{ rotate: 360 }} transition={{ duration: spin, repeat: Infinity, ease: 'linear' }}>
      <circle r={r} fill="none" stroke={INK} strokeWidth={r > 18 ? 4 : 5} />
      <circle r={r - (r > 18 ? 3 : 4)} fill="none" stroke="#3a3a33" strokeWidth={1.2} />
      {Array.from({ length: spokes }).map((_, i) => (
        <line key={i} x1={0} y1={0} x2={0} y2={-(r - 3)} stroke="#55554c" strokeWidth={1.2} transform={`rotate(${(360 / spokes) * i})`} />
      ))}
      <circle r={r > 18 ? 4 : 5} fill={YELLOW} stroke={INK} strokeWidth={1.5} />
    </motion.g>
  </g>
);

/** SCOOTY e-scooter and its rider, facing right. */
const EScooter = () => (
  <svg viewBox="-32 118 252 316" className="h-full w-auto overflow-visible" aria-hidden>
    <RiderEScooter />
  </svg>
);

/** SCOOTY e-bike and its rider, facing right. Pedals only while on screen. */
const EBike = () => {
  const mirrored = useContext(Mirrored);
  const [ref, inView] = useInView();
  return (
    <svg ref={ref} viewBox="10 142 306 292" className="h-full w-auto overflow-visible" aria-hidden>
      <RiderEBike running={inView} mirrored={mirrored} />
    </svg>
  );
};

/* ------------------------------------------------------------------ */
/* Road, rail and sky vehicles, side on and facing right                */
/* ------------------------------------------------------------------ */
const GLASS = '#cfe6f5';
const GO_GREEN = '#3f7d32';

const Car = ({ color }: { color: string }) => (
  <svg viewBox="0 0 130 58" className="h-full w-auto overflow-visible" aria-hidden>
    <ellipse cx={66} cy={55} rx={58} ry={3} fill={INK} opacity={0.12} />
    {/* Short boot at the back (left), long bonnet at the front (right), so it reads as driving right. */}
    <path d="M8 40 Q8 30 16 28 L22 27 L38 12 Q42 8 50 8 H74 Q82 8 88 14 L100 26 L116 28 Q124 30 124 38 V42 Q124 46 120 46 H12 Q8 46 8 42 Z" fill={color} stroke={INK} strokeWidth={2} strokeLinejoin="round" />
    <path d="M43 13 H58 V26 H30 Z" fill={GLASS} stroke={INK} strokeWidth={1.5} strokeLinejoin="round" />
    <path d="M64 13 H77 Q81 13 84 17 L93 26 H64 Z" fill={GLASS} stroke={INK} strokeWidth={1.5} strokeLinejoin="round" />
    <path d="M61 28 V44" stroke={INK} strokeWidth={1.2} opacity={0.5} />
    <rect x={68} y={31} width={8} height={2} rx={1} fill={INK} opacity={0.6} />
    <circle cx={120} cy={34} r={2.6} fill="#fff8d6" stroke={INK} strokeWidth={1} />
    <rect x={8} y={31} width={4} height={6} rx={1} fill="#e2453c" />
    <Wheel cx={32} cy={45} r={10} spokes={5} spin={0.5} />
    <Wheel cx={100} cy={45} r={10} spokes={5} spin={0.5} />
  </svg>
);

/** A city bus. */
const CityBus = () => (
  <svg viewBox="0 0 252 88" className="h-full w-auto overflow-visible" aria-hidden>
    <ellipse cx={126} cy={85} rx={118} ry={3} fill={INK} opacity={0.12} />
    <rect x={4} y={8} width={242} height={66} rx={10} fill="#2f6db5" stroke={INK} strokeWidth={2} />
    <rect x={4} y={8} width={242} height={10} rx={5} fill="#e9eef5" stroke={INK} strokeWidth={1.5} />
    {[20, 54, 88, 122, 156, 190].map((x) => (
      <rect key={x} x={x} y={24} width={28} height={22} rx={3} fill={GLASS} stroke={INK} strokeWidth={1.4} />
    ))}
    <path d="M224 22 H238 Q244 22 244 28 V50 H224 Z" fill={GLASS} stroke={INK} strokeWidth={1.4} />
    <rect x={198} y={50} width={20} height={22} rx={2} fill="#9fc2e6" stroke={INK} strokeWidth={1.4} />
    <rect x={4} y={54} width={242} height={6} fill={YELLOW} />
    <circle cx={240} cy={64} r={3} fill="#fff8d6" stroke={INK} strokeWidth={1} />
    <rect x={5} y={60} width={4} height={8} rx={1} fill="#e2453c" />
    <Wheel cx={52} cy={74} r={13} spokes={6} spin={0.6} />
    <Wheel cx={196} cy={74} r={13} spokes={6} spin={0.6} />
  </svg>
);

/** A GO bus: an intercity coach, white over GO green. */
const GoBus = () => (
  <svg viewBox="0 0 268 90" className="h-full w-auto overflow-visible" aria-hidden>
    <ellipse cx={134} cy={87} rx={126} ry={3} fill={INK} opacity={0.12} />
    <path d="M4 18 Q4 6 16 6 H244 Q262 6 264 24 V72 Q264 76 260 76 H8 Q4 76 4 72 Z" fill="#f4f6f2" stroke={INK} strokeWidth={2} strokeLinejoin="round" />
    <path d="M4 50 H264 V72 Q264 76 260 76 H8 Q4 76 4 72 Z" fill={GO_GREEN} />
    <path d="M4 50 H264" stroke={INK} strokeWidth={1.2} />
    <rect x={14} y={16} width={212} height={26} rx={4} fill="#33443a" stroke={INK} strokeWidth={1.4} />
    {[56, 98, 140, 182].map((x) => <path key={x} d={`M${x} 16 V42`} stroke="#5d7266" strokeWidth={2} />)}
    <path d="M234 16 H250 Q258 16 259 26 L260 44 H234 Z" fill="#33443a" stroke={INK} strokeWidth={1.4} />
    <circle cx={120} cy={62} r={9} fill="#fff" />
    <Label x={120} y={65.5} fontSize={10} fontWeight={900} fill={GO_GREEN}>GO</Label>
    <circle cx={258} cy={66} r={3} fill="#fff8d6" stroke={INK} strokeWidth={1} />
    <Wheel cx={56} cy={76} r={13} spokes={6} spin={0.6} />
    <Wheel cx={196} cy={76} r={13} spokes={6} spin={0.6} />
    <Wheel cx={226} cy={76} r={13} spokes={6} spin={0.6} />
  </svg>
);

const Bogie = ({ x }: { x: number }) => (
  <g>
    <rect x={x - 22} y={60} width={44} height={6} rx={3} fill="#3a3a33" />
    <Wheel cx={x - 12} cy={66} r={7} spokes={4} spin={0.35} />
    <Wheel cx={x + 12} cy={66} r={7} spokes={4} spin={0.35} />
  </g>
);

/** A GO train: two bilevel coaches pulled by a locomotive. */
const GoTrain = () => (
  <svg viewBox="0 0 548 76" className="h-full w-auto overflow-visible" aria-hidden>
    {[4, 182].map((x) => (
      <g key={x}>
        <rect x={x} y={4} width={172} height={56} rx={6} fill="#f4f6f2" stroke={INK} strokeWidth={2} />
        <rect x={x} y={44} width={172} height={16} rx={3} fill={GO_GREEN} />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <g key={i}>
            <rect x={x + 10 + i * 27} y={11} width={19} height={11} rx={2} fill="#33443a" />
            <rect x={x + 10 + i * 27} y={27} width={19} height={11} rx={2} fill="#33443a" />
          </g>
        ))}
        <Bogie x={x + 34} />
        <Bogie x={x + 138} />
      </g>
    ))}
    <path d="M360 4 H500 Q526 4 538 26 L544 44 V60 H360 Z" fill="#f4f6f2" stroke={INK} strokeWidth={2} strokeLinejoin="round" />
    <path d="M360 40 H544 V60 H360 Z" fill={GO_GREEN} />
    <path d="M502 10 H512 Q528 12 534 28 H502 Z" fill="#33443a" stroke={INK} strokeWidth={1.4} />
    <rect x={372} y={12} width={110} height={18} rx={3} fill="#dfe5dd" stroke={INK} strokeWidth={1.2} />
    <circle cx={440} cy={50} r={8} fill="#fff" />
    <Label x={440} y={53.5} fontSize={9} fontWeight={900} fill={GO_GREEN}>GO</Label>
    <circle cx={540} cy={50} r={3} fill="#fff8d6" stroke={INK} strokeWidth={1} />
    <path d="M176 30 H182 M354 30 H360" stroke={INK} strokeWidth={3} />
    <Bogie x={396} />
    <Bogie x={506} />
  </svg>
);

/** A two-car light-rail train. */
const Train = () => (
  <svg viewBox="0 0 382 76" className="h-full w-auto overflow-visible" aria-hidden>
    {[4, 194].map((x, car) => (
      <g key={x}>
        <path d={car ? `M${x} 6 H${x + 150} Q${x + 176} 6 ${x + 182} 30 V60 H${x} Z` : `M${x} 6 H${x + 184} V60 H${x} Z`} fill="#dde2e8" stroke={INK} strokeWidth={2} strokeLinejoin="round" />
        <rect x={x} y={40} width={car ? 182 : 184} height={8} fill="#c8322b" />
        {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={x + 12 + i * 28} y={14} width={20} height={20} rx={3} fill={GLASS} stroke={INK} strokeWidth={1.3} />)}
        {car === 1 && <path d={`M${x + 152} 12 Q${x + 170} 12 ${x + 176} 30 H${x + 152} Z`} fill={GLASS} stroke={INK} strokeWidth={1.3} />}
        <Bogie x={x + 36} />
        <Bogie x={x + 146} />
      </g>
    ))}
    <circle cx={374} cy={50} r={3} fill="#fff8d6" stroke={INK} strokeWidth={1} />
    <path d="M188 28 H194" stroke={INK} strokeWidth={3} />
  </svg>
);

/** The SCOOTY blimp. */
const Blimp = () => (
  <svg viewBox="0 0 246 104" className="h-full w-auto overflow-visible" aria-hidden>
    <defs>
      <linearGradient id="about-blimp" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fff2b8" />
        <stop offset="0.4" stopColor={YELLOW} />
        <stop offset="1" stopColor="#c99500" />
      </linearGradient>
    </defs>
    <path d="M30 30 L4 10 L14 42 L4 74 L30 54 Z" fill={YELLOW} stroke={INK} strokeWidth={2} strokeLinejoin="round" />
    <ellipse cx={128} cy={42} rx={104} ry={36} fill="url(#about-blimp)" stroke={INK} strokeWidth={2} />
    <path d="M40 42 H220" stroke={INK} strokeWidth={1} opacity={0.18} />
    <Label x={132} y={50} fontSize={24} fontWeight={900} letterSpacing={3} fill={INK}>SCOOTY</Label>
    <path d="M108 78 H152 L148 90 H112 Z" fill={INK} />
    {[116, 126, 136].map((x) => <rect key={x} x={x} y={81} width={7} height={5} rx={1} fill="#fff8d6" />)}
    <g transform="translate(106 84)">
      <motion.g animate={{ scaleY: [1, 0.15, 1] }} transition={{ duration: 0.18, repeat: Infinity }}>
        <rect x={-2} y={-9} width={4} height={18} rx={2} fill="#55554c" />
      </motion.g>
    </g>
  </svg>
);

/* ------------------------------------------------------------------ */
/* Lanes                                                                */
/* ------------------------------------------------------------------ */
/** `h`: height within the lane; `lift`: gap below it (the blimp flies); `seconds`: time to cross. */
type Rider = { el: ReactNode; h: string; lift?: string; seconds: number };

/**
 * A lane with one vehicle on it at a time. Each crosses the full width and is off screen before the
 * next in the list sets out, so the lane never holds two. `reverse` lanes drive right to left.
 */
const Lane = ({ riders, reverse = false, className }: { riders: Rider[]; reverse?: boolean; className: string }) => {
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);
  const rider = riders[index];
  const off = { left: reverse ? '100%' : '0%', x: reverse ? '0%' : '-100%' }; // just off the start edge
  const gone = { left: reverse ? '0%' : '100%', x: reverse ? '-100%' : '0%' }; // just off the far edge
  return (
    <div aria-hidden className={`absolute inset-x-0 overflow-hidden pointer-events-none ${className}`}>
      <Mirrored.Provider value={reverse}>
        <motion.div
          key={index}
          className={`absolute flex items-end ${rider.h}`}
          style={{ bottom: rider.lift ?? '6px', scaleX: reverse ? -1 : 1 }}
          initial={reduce ? { left: reverse ? '72%' : '12%', x: '0%' } : off}
          animate={reduce ? undefined : gone}
          transition={{ duration: rider.seconds, delay: 0.8, ease: 'linear' }}
          onAnimationComplete={() => setIndex((index + 1) % riders.length)}
        >
          <motion.div className="h-full" animate={reduce ? undefined : { y: [0, -1.5, 0] }} transition={{ duration: 0.3, repeat: Infinity }}>
            {rider.el}
          </motion.div>
        </motion.div>
      </Mirrored.Provider>
    </div>
  );
};

const useSection = () => useInView({ triggerOnce: true, threshold: 0.08 });
const EASING: [number, number, number, number] = [0.16, 1, 0.3, 1];


export const About = () => {
  const [socialsRef, socialsInView] = useSection();

  return (
    <section id="about" data-toc="Stay in motion">

      {/* ── SOCIALS ── */}
      <div ref={socialsRef} className="relative isolate overflow-hidden" style={{ paddingBlock: 'clamp(150px, 18vw, 200px)' }}>
        {/* One vehicle at a time along the top, left to right, and one along the bottom, right to left. */}
        <Lane
          className="top-6 sm:top-8 h-[92px] sm:h-[128px]"
          riders={[
            { el: <EScooter />, h: 'h-[90%]', seconds: 7 },
            { el: <GoTrain />, h: 'h-[62%]', seconds: 8 },
            { el: <Blimp />, h: 'h-[88%]', lift: '14%', seconds: 11 },
            { el: <Car color="#e2574c" />, h: 'h-[44%]', seconds: 5.5 },
            { el: <CityBus />, h: 'h-[70%]', seconds: 7.5 },
          ]}
        />
        <Lane
          reverse
          className="bottom-6 sm:bottom-8 h-[92px] sm:h-[128px]"
          riders={[
            { el: <EBike />, h: 'h-[90%]', seconds: 7.5 },
            { el: <GoBus />, h: 'h-[70%]', seconds: 7.5 },
            { el: <Car color="#4f86c6" />, h: 'h-[44%]', seconds: 5.5 },
            { el: <Train />, h: 'h-[62%]', seconds: 8 },
          ]}
        />
        {/* Soft round glow — same colour as the city animation so it blends seamlessly */}
        <div
          aria-hidden
          className="absolute inset-0 -z-10 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 50% 40%, rgba(254,192,1,0.09), rgba(254,192,1,0.04) 32%, rgba(254,192,1,0) 60%), radial-gradient(circle at 50% 40%, rgba(7,7,16,0.82), rgba(7,7,16,0.6) 20%, rgba(7,7,16,0.34) 40%, rgba(7,7,16,0.15) 60%, rgba(7,7,16,0.05) 76%, rgba(7,7,16,0) 90%)',
          }}
        />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={socialsInView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.6, ease: EASING }}
            className="text-center"
          >
            <div className="relative inline-block mb-10">
              <p className="text-xs font-bold tracking-[0.2em] text-[#FEC001] uppercase mb-3">
                Follow Along
              </p>
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold font-display text-gray-900 dark:text-white mb-4 tracking-tight">
                Stay in Motion with <span className="text-[#FEC001]">SCOOTY</span>
              </h2>
              <p className="text-base sm:text-lg text-gray-500 dark:text-gray-400 max-w-xl mx-auto">
                City launches, rider stories and what's next in mobility, straight from the team building it.
              </p>
            </div>
            <div className="flex justify-center flex-wrap gap-3 sm:gap-4">
              {[
                { icon: Linkedin, href: 'https://linkedin.com/company/ridescooty', label: 'LinkedIn' },
                { icon: Twitter, href: 'https://twitter.com/ridescooty', label: 'Twitter' },
                { icon: Instagram, href: 'https://instagram.com/ridescooty', label: 'Instagram' },
                { icon: Facebook, href: 'https://facebook.com/ridescooty', label: 'Facebook' },
                { icon: TikTokIcon, href: 'https://tiktok.com/@ride.scooty', label: 'TikTok' },
              ].map((social, index) => (
                <motion.a
                  key={index}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={social.label}
                  className="w-11 h-11 sm:w-12 sm:h-12 bg-[#FEC001] rounded-xl flex items-center justify-center text-black hover:bg-[#FFD00F] transition-all duration-200"
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.93 }}
                  initial={{ opacity: 0, y: 10 }}
                  animate={socialsInView ? { opacity: 1, y: 0 } : {}}
                  transition={{ duration: 0.4, delay: 0.1 + index * 0.07, ease: EASING }}
                >
                  <social.icon className="w-5 h-5 sm:w-6 sm:h-6" />
                </motion.a>
              ))}
            </div>
          </motion.div>
        </div>
      </div>{/* /Socials */}

    </section>
  );
};
