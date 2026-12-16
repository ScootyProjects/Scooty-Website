import { useCallback, useRef } from 'react';
import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useInView } from 'react-intersection-observer';
import { ArrowRight, MessageCircle } from 'lucide-react';
import { products } from '../data/products';
import { CommuteTiles } from '../components/rideguide/CommuteTiles';
import { RideGuideContactForm } from '../components/rideguide/RideGuideContactForm';
import { RideGuideHero } from '../components/rideguide/RideGuideHero';
import { RideGuideStory } from '../components/rideguide/RideGuideStory';
import { glideToElement } from '../hooks/usePageGlide';

/*
 * SCOOTY AI RideGuide's own page, built to turn interest into a conversation: the app playing one trip on its
 * own screens, a trip planned and taken step by step, what it does, and the enquiry form.
 * Every claim comes from the site's existing RideGuide copy (data/products.ts, the Technology page) and
 * the demo's own sample prompts; the app screens are the RideGuide 2.0 prototype's, on sample data.
 */

const rideGuide = products.find((p) => p.slug === 'ai-rideguide')!;

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
const BLUE = '#3b82f6'; // the RideGuide logo's blue
const CTA = '#1d5fd1'; // RideGuide blue dark enough for white text

const Reveal = ({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) => {
  const [ref, inView] = useInView({ triggerOnce: true, threshold: 0.15 });
  return (
    <motion.div ref={ref} initial={{ opacity: 0, y: 18 }} animate={inView ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.6, delay, ease: EASE }} className={className}>
      {children}
    </motion.div>
  );
};

/* ── 2. How it works: Plan. Connect. Go., played out on a trip ──────────────────────────────── */

const Story = ({ storyRef }: { storyRef: (el: HTMLElement | null) => void }) => (
  <section ref={storyRef} id="how-it-works" data-toc="How it works" className="pb-16 pt-28 sm:py-20 lg:py-12">
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <RideGuideStory title={rideGuide.workflowTitle} />
    </div>
  </section>
);

/* ── 3. The enquiry: what happens next, and the form ─────────────────────────────────────────── */

const Contact = ({ contactRef }: { contactRef: (el: HTMLElement | null) => void }) => (
  <section
    ref={contactRef}
    id="contact"
    data-toc="Contact"
    className="relative overflow-hidden pb-16 pt-28 sm:py-24"
    style={{ background: `radial-gradient(ellipse 55% 50% at 80% 50%, ${BLUE}33, transparent 70%), linear-gradient(180deg, #07182b 0%, #050f1c 100%)` }}
  >
    <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_1.1fr] lg:gap-16 lg:px-8">
      <Reveal>
        <h2 className="font-display font-bold tracking-tight text-white">Bring RideGuide to your riders.</h2>
        <p className="mt-5 max-w-lg text-base leading-relaxed text-white/70 sm:text-lg">
          For transit agencies, cities, campuses and businesses ready to connect walking, shared mobility and regional transit into one journey.
        </p>
      </Reveal>
      <Reveal delay={0.1}>
        <RideGuideContactForm />
      </Reveal>
    </div>
  </section>
);

/* ── The page ───────────────────────────────────────────────────────────────────────────────── */

/** "Talk to our team", kept in reach once the hero has gone, and out of the way at the form itself. */
const Dock = ({ show, onTalk }: { show: boolean; onTalk: () => void }) => (
  <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center sm:bottom-6 sm:left-auto sm:right-6">
  <AnimatePresence>
    {show && (
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 24 }}
        transition={{ duration: 0.3, ease: EASE }}
        className="pointer-events-auto"
      >
        <button
          type="button"
          onClick={onTalk}
          className="group inline-flex h-12 items-center gap-2.5 whitespace-nowrap rounded-full border border-white/20 pl-2 pr-5 text-sm font-bold text-white"
          style={{ background: CTA }}
        >
          <span className="grid h-8 w-8 place-items-center rounded-full bg-white/15"><MessageCircle className="h-4 w-4" /></span>
          Talk to our team
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </button>
      </motion.div>
    )}
  </AnimatePresence>
  </div>
);

export function RideGuidePage() {
  const storyEl = useRef<HTMLElement | null>(null);
  const contactEl = useRef<HTMLElement | null>(null);
  const [heroInViewRef, heroInView] = useInView({ initialInView: true, threshold: 0.2 });
  const [contactInViewRef, contactInView] = useInView({ threshold: 0.1 });
  const [storyInViewRef, storyInView] = useInView({ threshold: 0.25 });

  const storyRef = useCallback((el: HTMLElement | null) => {
    storyEl.current = el;
    storyInViewRef(el);
  }, [storyInViewRef]);
  const contactRef = useCallback((el: HTMLElement | null) => {
    contactEl.current = el;
    contactInViewRef(el);
  }, [contactInViewRef]);

  const toContact = () => glideToElement(contactEl.current);
  const toStory = () => glideToElement(storyEl.current);

  return (
    <div>
      <RideGuideHero
        heroRef={heroInViewRef}
        headline={rideGuide.headline}
        description={rideGuide.summary}
        onTalk={toContact}
        onDemo={toStory}
      />
      <Story storyRef={storyRef} />
      <CommuteTiles />
      <Contact contactRef={contactRef} />
      {/* Out of the way where it would cover the story on a phone, and at the form, which has its own button. */}
      <Dock show={!heroInView && !storyInView && !contactInView} onTalk={toContact} />
    </div>
  );
}
