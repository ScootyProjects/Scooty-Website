import { MobilityNetwork } from '../ui/mobility/MobilityNetwork';
import { motion } from 'framer-motion';
import { ScrollCue } from '../ui/ScrollCue';
import { PartnerAccordion } from '../ui/PartnerAccordion';
import { glideToElement } from '../../hooks/usePageGlide';

const EASING: [number, number, number, number] = [0.16, 1, 0.3, 1];
const PartnerRail = () => (
  <section data-toc="Partners" className="home-partners py-14 lg:py-20" aria-labelledby="home-partners-heading">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <span aria-hidden className="block w-14 h-1.5 mb-5 rounded-full bg-[#FEC001]" />
      {/* Stays clear of the dark theme's heading shadow: this scene is white in both themes. */}
      <h2 id="home-partners-heading" className="mb-8 lg:mb-10 font-bold font-display text-[#111] tracking-tight" style={{ textShadow: 'none' }}>
        Proud <span className="text-[#FEC001]">Partners</span>
      </h2>
      <PartnerAccordion />
    </div>
  </section>
);

export const Hero = () => {
  return (
    <>
    <section id="home" data-toc="Intro" className="editorial-hero relative min-h-screen flex flex-col items-center justify-center overflow-hidden">

      {/* Full-width animated city behind the headline panel. */}
      <MobilityNetwork />

      {/* ── Main content ── */}
      <div className="editorial-hero-copy relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center w-full">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5 }}
          className="editorial-hero-panel space-y-3 sm:space-y-4"
        >

          {/* Headline */}
          <motion.h1
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08, ease: EASING }}
            className="text-5xl sm:text-6xl md:text-7xl lg:text-[5.5rem] xl:text-[6.5rem] font-bold font-display leading-[1.02] tracking-tight"
          >
            <span className="block text-white">Where Mobility</span>
            <span className="block text-[#FEC001]">Meets Intelligence</span>
          </motion.h1>

          <p className="text-2xl text-primary-400 font-display tracking-wide font-bold">
            <span className="text-white">Closing the first and last kilometre. </span>One connected journey, every mode.
          </p>

        </motion.div>
      </div>

      {/* ── Scroll cue ── */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3, duration: 0.4 }}
        className="absolute bottom-7 left-1/2 -translate-x-1/2 z-10"
      >
        <ScrollCue label="Scroll to explore" onClick={() => glideToElement(document.querySelector<HTMLElement>('.home-partners'))} />
      </motion.div>
    </section>
    <PartnerRail />
    </>
  );
};
