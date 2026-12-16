import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, HardHat } from 'lucide-react';
import { RiderGuideContent } from '../components/riders/RiderGuideContent';
import { RuleBanner } from '../components/riders/RiderGuideParts';
import { RiderCategoryPhoto } from '../components/ui/RiderCategoryImage';
import { HELMET_TOPICS, RIDER_GUIDES } from '../data/riderGuides';
import type { RiderGuide } from '../data/riderGuides';

/**
 * A rider guide (/riders/:topic): a hero with the guide's photo and headline facts, a switcher between
 * the six guides, the guide itself (RiderGuideContent.tsx), and a card leading on to the next one.
 * The guide's name, one-line summary and facts are the Riders page's own (data/riderGuides.ts).
 */

const EASE = [0.16, 1, 0.3, 1] as const;
const rise = (delay: number) => ({
  initial: { opacity: 0, y: 22 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.7, delay, ease: EASE },
});
const BACK_LINK =
  'group inline-flex items-center gap-2 text-sm font-bold text-[var(--editorial-muted)] transition-colors hover:text-[var(--editorial-ink)]';

const GuideHero = ({ guide, index }: { guide: RiderGuide; index: number }) => {
  const stats = [...guide.highlights, ...(HELMET_TOPICS.includes(guide.slug) ? [{ value: 'Required', label: 'Helmet', icon: HardHat }] : [])];
  return (
    <section data-toc={guide.label} className="relative overflow-hidden pb-8 pt-28 sm:pt-32 lg:pb-12 lg:pt-36">
      {/* A dotted road winding across behind the hero, its dots always on the move. */}
      <svg aria-hidden className="pointer-events-none absolute inset-x-0 top-6 h-[560px] w-full opacity-40 lg:opacity-100" viewBox="0 0 1440 560" preserveAspectRatio="none" fill="none">
        <path className="guide-flow" d="M-40 470C240 470 320 150 640 190S1000 470 1190 330 1380 70 1500 100" stroke="#FEC001" strokeOpacity=".6" strokeWidth="5" strokeDasharray="3 20" strokeLinecap="round" />
      </svg>

      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[1.05fr_.95fr] lg:gap-14 lg:px-8">
        <div>
          <motion.div {...rise(0)}>
            <Link to="/riders" className={BACK_LINK}>
              <ArrowLeft className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-1" />
              All rider guides
            </Link>
          </motion.div>
          <motion.p {...rise(0.06)} className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#FEC001] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-widest text-black">
            <guide.icon className="h-3.5 w-3.5" aria-hidden />
            Rider guide {index + 1} of {RIDER_GUIDES.length}
          </motion.p>
          <motion.h1 {...rise(0.12)} className="mt-4 font-display text-[clamp(2.6rem,6.5vw,5rem)] text-[var(--editorial-ink)]">
            {guide.label}
          </motion.h1>
          <motion.p {...rise(0.2)} className="mt-4 max-w-md text-lg leading-relaxed text-[var(--editorial-muted)]">
            {guide.description}
          </motion.p>

          {stats.length > 0 && (
            <dl className="mt-7 flex flex-wrap gap-2.5">
              {stats.map((stat, i) => (
                <motion.div
                  key={`${stat.value}-${stat.label}`}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.5, delay: 0.3 + i * 0.09, ease: EASE }}
                  className="flex items-center gap-3 rounded-2xl border border-[var(--editorial-border)] bg-[var(--editorial-paper)] py-2.5 pl-3 pr-4"
                >
                  {stat.icon && (
                    <span className="grid h-9 w-9 flex-none place-items-center rounded-xl bg-[#FEC001]/25 text-[#7a5a00] dark:text-[#FEC001]"><stat.icon className="h-[18px] w-[18px]" aria-hidden /></span>
                  )}
                  <div className="leading-tight">
                    <dt className="sr-only">{stat.label || stat.value}</dt>
                    <dd className="text-base font-extrabold text-[var(--editorial-ink)]">{stat.value}</dd>
                    {stat.label && <dd className="text-xs font-semibold text-[var(--editorial-muted)]">{stat.label}</dd>}
                  </div>
                </motion.div>
              ))}
            </dl>
          )}

          <motion.div {...rise(0.5)} className="mt-6 max-w-md"><RuleBanner>{guide.rule}</RuleBanner></motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0, scale: 0.92, rotate: 5 }}
          animate={{ opacity: 1, scale: 1, rotate: 1.5 }}
          transition={{ duration: 0.9, delay: 0.15, ease: EASE }}
          className="relative mx-auto w-full max-w-[540px]"
        >
          <div className="aspect-[4/3] overflow-hidden rounded-[36px] border border-[var(--editorial-border)] bg-[var(--editorial-soft)]">
            <RiderCategoryPhoto topic={guide.slug} caption />
          </div>
          {/* The guide's own icon, bobbing on the corner of its photo. */}
          <span aria-hidden className="guide-float absolute -left-3 -top-6 grid h-20 w-20 place-items-center rounded-[26px] border-4 border-[var(--editorial-page)] bg-[#FEC001] text-black sm:-left-6 sm:h-24 sm:w-24">
            <guide.icon className="h-9 w-9 sm:h-11 sm:w-11" strokeWidth={1.75} />
          </span>
        </motion.div>
      </div>
    </section>
  );
};

/** The six guides as a row of pills, the one being read filled in. */
const GuideSwitcher = ({ current }: { current: string }) => (
  <nav aria-label="Rider guides" className="mx-auto max-w-6xl px-4 pt-2 sm:px-6 lg:px-8">
    <div className="scrollbar-hide -mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
      <ul className="inline-flex gap-1.5 rounded-full border border-[var(--editorial-border)] bg-[var(--editorial-paper)] p-1.5">
        {RIDER_GUIDES.map((guide) => {
          const active = guide.slug === current;
          return (
            <li key={guide.slug}>
              <Link
                to={`/riders/${guide.slug}`}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2.5 text-[13px] font-bold transition-colors duration-200 ${
                  active ? 'bg-[#FEC001] text-black' : 'text-[var(--editorial-muted)] hover:bg-[#FEC001]/20 hover:text-[var(--editorial-ink)]'
                }`}
              >
                <guide.icon className="h-4 w-4" aria-hidden />
                {guide.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  </nav>
);

/** On to the next guide: after the last, round to the first again. */
const GuideNext = ({ next, wrapped }: { next: RiderGuide; wrapped: boolean }) => (
  <section data-toc={wrapped ? 'Start again' : 'Next up'} className="pb-16 pt-8 sm:pb-24 sm:pt-12">
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
      <motion.div initial={{ opacity: 0, y: 26 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-10% 0px' }} transition={{ duration: 0.7, ease: EASE }}>
        <Link to={`/riders/${next.slug}`} className="group relative grid overflow-hidden rounded-[32px] bg-[#17140b] text-white sm:grid-cols-[1fr_min(42%,380px)]">
          <div className="relative p-7 sm:p-10">
            <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#FEC001]">
              <next.icon className="h-3.5 w-3.5" aria-hidden />
              {wrapped ? 'Back to the start' : 'Next up'}
            </p>
            <p className="mt-3 text-4xl font-extrabold tracking-tight sm:text-5xl">{next.label}</p>
            <p className="mt-2 text-base text-white/70">{next.subtitle}</p>
            <span className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#FEC001] px-5 py-3 text-sm font-bold text-black transition-colors duration-200 group-hover:bg-[#FFD00F]">
              Open guide
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
            </span>
          </div>
          <div className="relative hidden overflow-hidden sm:block">
            <div className="absolute inset-0 transition-transform duration-700 ease-out group-hover:scale-105"><RiderCategoryPhoto topic={next.slug} sizes="380px" /></div>
            <div className="absolute inset-0 bg-gradient-to-r from-[#17140b] via-[#17140b]/30 to-transparent" />
          </div>
        </Link>
      </motion.div>
      <Link to="/riders" className={`${BACK_LINK} mt-6`}>
        <ArrowLeft className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-1" />
        All rider guides
      </Link>
    </div>
  </section>
);

export const RiderDetailPage = () => {
  const { topic } = useParams<{ topic: string }>();
  const index = RIDER_GUIDES.findIndex((guide) => guide.slug === topic);

  if (index < 0) {
    return (
      <div className="grid min-h-screen place-items-center px-4 pb-20 pt-32 text-center">
        <div>
          <h1 className="mb-4 text-3xl font-extrabold text-[var(--editorial-ink)]">Guide not found</h1>
          <Link to="/riders" className={BACK_LINK}>
            <ArrowLeft className="h-4 w-4" />
            All rider guides
          </Link>
        </div>
      </div>
    );
  }

  const guide = RIDER_GUIDES[index];
  const last = index === RIDER_GUIDES.length - 1;
  return (
    // Keyed by guide, so moving between guides plays each one's entrance afresh.
    <div key={guide.slug} className="min-h-screen">
      <GuideHero guide={guide} index={index} />
      <GuideSwitcher current={guide.slug} />
      <RiderGuideContent slug={guide.slug} />
      <GuideNext next={RIDER_GUIDES[(index + 1) % RIDER_GUIDES.length]} wrapped={last} />
    </div>
  );
};
