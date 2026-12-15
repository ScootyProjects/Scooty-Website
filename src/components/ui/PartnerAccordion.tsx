import { useEffect, useState } from 'react';
import type { FocusEvent, PointerEvent, ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { SiteImage } from './SiteImage';

type Partner = {
  name: string;
  /** The site's label for them, where it has one. */
  tagline?: string;
  logo: string;
  /** Logo box width in px: wordmarks need more room than crests to read at the same weight. */
  width: number;
  /** Logo box height in px, for a mark with a lot of blank margin in its own file. */
  height?: number;
  /** Their page on this site, if they have one. */
  href?: string;
};

type Category = {
  id: string;
  title: string;
  accent: string;
  icon: ReactNode;
  partners: Partner[];
};

// Icons share one line style: a 64px box, 2.5px black strokes and the category's accent as the fill.
const iconProps = {
  viewBox: '0 0 64 64',
  fill: 'none',
  stroke: '#111',
  strokeWidth: 2.5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  className: 'w-11 h-11 lg:w-14 lg:h-14',
  'aria-hidden': true,
} as const;

const TransitIcon = () => (
  <svg {...iconProps}>
    <rect x="15" y="8" width="34" height="40" rx="8" fill="#fff" />
    <path d="M15 34h34v6a8 8 0 0 1-8 8H23a8 8 0 0 1-8-8z" fill="#A9D3FB" />
    <rect x="20" y="17" width="24" height="15" rx="2" fill="#fff" />
    <path d="M44 17v15H28z" fill="#FEC001" stroke="none" />
    <rect x="20" y="17" width="24" height="15" rx="2" />
    <path d="M27 12.5h10M12 22v8M52 22v8M23 48l-5 9M41 48l5 9" />
    <circle cx="23" cy="40" r="2" />
    <circle cx="41" cy="40" r="2" />
  </svg>
);

const EducationIcon = () => (
  <svg {...iconProps}>
    <path d="M32 21V6l11 3-11 4" fill="#7C3AED" />
    <path d="M21 31l11-10 11 10" fill="#fff" />
    <path d="M23 29h18v26H23z" fill="#fff" />
    <path d="M9 37h14v18H9zM41 37h14v18H41z" fill="#EDE4FC" />
    <path d="M4 55h56" />
    <circle cx="32" cy="35" r="3" fill="#7C3AED" />
    <path d="M28 55v-8a4 4 0 0 1 8 0v8" fill="#7C3AED" />
    <path d="M13 43h2M18 43h1M13 48h2M18 48h1M45 43h2M50 43h1M45 48h2M50 48h1" stroke="#7C3AED" strokeWidth="3" />
  </svg>
);

const MunicipalIcon = () => (
  <svg {...iconProps}>
    <path d="M32 19V5l11 3-11 4" fill="#22A447" />
    <path d="M17 34a15 15 0 0 1 30 0z" fill="#8FE08F" />
    <path d="M10 34h44M13 39h38" />
    <path d="M18 39v14M26 39v14M38 39v14M46 39v14" stroke="#22A447" strokeWidth="3" />
    <path d="M7 55h50" />
  </svg>
);

/** Logos come from the partners already on the site; only the grouping is this section's own. */
const categories: Category[] = [
  {
    id: 'transit',
    title: 'Transit & Innovation',
    accent: '#0B6BFF',
    icon: <TransitIcon />,
    partners: [
      { name: 'Metrolinx', tagline: 'Transit Partner', logo: '/assets/partners-transparent/metrolinx.png', width: 150, href: '/partners/metrolinx' },
      { name: 'OVIN', tagline: 'Innovation Partner', logo: '/assets/Cities/ovin-logo.webp', width: 96 },
      { name: 'DMZ', tagline: 'Innovation Partner', logo: '/assets/Partners/Logos/dmz.png', width: 88 },
    ],
  },
  {
    id: 'education',
    title: 'Education Institutions',
    accent: '#7C3AED',
    icon: <EducationIcon />,
    partners: [
      { name: 'TMU', tagline: 'Academic Partner', logo: '/assets/Partners/Marquee/tmu-logo.jpg', width: 118, height: 88 },
      { name: 'Ontario Tech University', tagline: 'Academic Partner', logo: '/assets/Partners/Logos/ontario-tech.png', width: 140 },
    ],
  },
  {
    id: 'municipal',
    title: 'Municipal Partners',
    accent: '#16A34A',
    icon: <MunicipalIcon />,
    partners: [
      { name: 'Burlington', tagline: 'Municipality Partner', logo: '/assets/Partners/Marquee/burlington-logo.png', width: 124, href: '/partners/burlington' },
      { name: 'Richmond Hill', tagline: 'Municipality Partner', logo: '/assets/Partners/Logos/richmond-hill.svg', width: 124 },
      { name: 'Barrie', tagline: 'Municipality Partner', logo: '/assets/partners-transparent/barrie.png', width: 112, href: '/partners/barrie' },
      { name: 'Markham', tagline: 'Municipality Partner', logo: '/assets/partners-transparent/markham.png', width: 60, href: '/partners/markham' },
      { name: 'Brampton', tagline: 'Municipality Partner', logo: '/assets/partners-transparent/brampton.png', width: 52, href: '/partners/brampton' },
    ],
  },
];

const EFFECTS = ['heart', 'kiss'] as const;
type Effect = (typeof EFFECTS)[number];
const EFFECT_MS = 950; // outlasts the longest effect in index.css, which has faded out by then

const EFFECT_CONTENT: Record<Effect, string> = { heart: '❤️', kiss: '💋' };

/** One logo. Hovering it, or tabbing to it, plays one random effect above it; the logo itself never moves. */
const PartnerLogo = ({ partner }: { partner: Partner }) => {
  const [effect, setEffect] = useState<Effect | null>(null);
  const reduceMotion = useReducedMotion();

  // Entering is the only trigger and a running effect blocks the next, so a restless mouse can't pile them up.
  const play = () => {
    if (effect || reduceMotion) return;
    setEffect(EFFECTS[Math.floor(Math.random() * EFFECTS.length)]);
  };

  useEffect(() => {
    if (!effect) return;
    const timer = window.setTimeout(() => setEffect(null), EFFECT_MS);
    return () => window.clearTimeout(timer);
  }, [effect]);

  const mark = (
    <span className="block h-14 lg:h-16 max-w-full" style={{ width: partner.width, height: partner.height }}>
      <SiteImage src={partner.logo} alt={partner.name} className="w-full h-full object-contain" sizes={`${partner.width}px`} draggable={false} />
    </span>
  );

  const triggers = {
    onPointerEnter: (event: PointerEvent) => {
      if (event.pointerType === 'mouse') play();
    },
    onFocus: (event: FocusEvent<HTMLElement>) => {
      if (event.target.matches(':focus-visible')) play();
    },
  };

  return (
    <div className="relative min-w-0 pointer-events-auto" {...(partner.href ? {} : { onPointerEnter: triggers.onPointerEnter })}>
      {partner.href ? (
        <Link to={partner.href} aria-label={`${partner.name} partnership`} className="block rounded-lg" draggable={false} {...triggers}>
          {mark}
        </Link>
      ) : mark}
      {effect && (
        <span aria-hidden className={`partner-fx partner-fx--${effect}`}>
          {EFFECT_CONTENT[effect]}
        </span>
      )}
    </div>
  );
};

/**
 * Partners by category. Every row is [icon, accent bar, title] [logos], and the logos keep
 * their place whether or not the row is open: the expanded details always go below the whole row.
 */
export const PartnerAccordion = () => {
  const [openId, setOpenId] = useState<string | null>(null);
  const reduceMotion = useReducedMotion();

  return (
    <div className="flex flex-col border-b border-black/[0.08]">
      {categories.map(({ id, title, accent, icon, partners }) => {
        const isOpen = openId === id;
        const panelId = `partner-panel-${id}`;
        return (
          <div key={id} className="border-t border-black/[0.08] py-5 lg:py-6">
            <div className="partner-row relative grid grid-cols-1 lg:grid-cols-[20rem_minmax(0,1fr)] items-center gap-x-4 lg:gap-x-10 gap-y-4">
              <h3 className="col-start-1 row-start-1 m-0">
                {/* The button stretches over the row, so the row toggles while its logos stay separately hoverable. */}
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? null : id)}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  className="flex items-center gap-3 lg:gap-5 text-left rounded-2xl after:absolute after:inset-0 after:content-['']"
                >
                  <span className="partner-row-icon flex shrink-0 items-center justify-center w-14 h-14 lg:w-[4.5rem] lg:h-[4.5rem] rounded-2xl" style={{ backgroundColor: `${accent}1F` }}>
                    {icon}
                  </span>
                  <span aria-hidden className="shrink-0 w-1.5 h-10 lg:h-14 rounded-full" style={{ backgroundColor: accent }} />
                  <span className="max-w-[13ch] font-display text-[1.3rem] lg:text-[1.6rem] font-extrabold leading-[1.08] tracking-tight text-[#111]">
                    {title}
                  </span>
                </button>
              </h3>

              <div className="row-start-2 lg:col-start-2 lg:row-start-1 relative z-10 flex flex-wrap items-center gap-x-6 gap-y-3 lg:grid lg:grid-cols-5 lg:justify-items-center lg:gap-x-4 min-w-0 pointer-events-none">
                {partners.map((partner) => <PartnerLogo key={partner.name} partner={partner} />)}
              </div>
            </div>

            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  id={panelId}
                  key="details"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: reduceMotion ? 0 : 0.3, ease: [0.16, 1, 0.3, 1] }}
                  className="overflow-hidden"
                >
                  <ul className="flex flex-wrap gap-x-6 gap-y-1 pt-3 lg:pl-[6.75rem] text-sm text-[#5b5b57]">
                    {partners.map((partner) => (
                      <li key={partner.name}>
                        <span className="font-semibold text-[#111]">{partner.name}</span>{partner.tagline && ` · ${partner.tagline}`}
                      </li>
                    ))}
                  </ul>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
};
