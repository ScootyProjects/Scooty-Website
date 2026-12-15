import { motion } from 'framer-motion';
import { useInView } from 'react-intersection-observer';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Download, MapPin, Shield, Zap } from 'lucide-react';
import { RideArcsCanvas } from '../ui/RideArcsCanvas';

const perks = [
  {
    icon: MapPin,
    title: 'Live Vehicle Finder',
    description: 'Vehicles and transit connections around you.',
  },
  {
    icon: Zap,
    title: 'Scan. Unlock. Go.',
    description: 'Straight from the app. No keys, no kiosks.',
  },
  {
    icon: Shield,
    title: 'Safety, Engineered In',
    description: 'Geofenced speed control and 24/7 support.',
  },
];

const EASING: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const ChatbotDemo = () => {
  const [ref, inView] = useInView({ triggerOnce: true, threshold: 0.08 });
  const navigate = useNavigate();

  return (
    <section id="riders" ref={ref} className="relative isolate min-h-[100svh] overflow-hidden text-[#111] flex items-center" style={{ background: '#fff', paddingBlock: 0 }}>
      {/* Full-screen backdrop, white in both themes. The fade keeps the copy clear of the arcs: from the left
          on wide screens, over most of the map on phones. */}
      <div aria-hidden className="absolute inset-0">
        <RideArcsCanvas className="absolute inset-0 h-full w-full" />
        <div className="absolute inset-0 bg-gradient-to-b from-white/90 via-white/85 to-white/40 lg:bg-gradient-to-r lg:from-white lg:via-white/70 lg:via-35% lg:to-transparent lg:to-60%" />
      </div>

      <div className="relative w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-20 sm:py-24">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.65, ease: EASING }}
          className="max-w-xl"
        >
          <motion.span
            initial={{ opacity: 0, y: 10 }}
            animate={inView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.45, ease: EASING }}
            className="inline-block px-3.5 py-1.5 bg-[#FEC001] text-black text-[11px] font-bold rounded-full mb-5 tracking-widest uppercase"
          >
            SCOOTY Micromobility Rideshare
          </motion.span>

          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold font-display text-[#111] mb-5 leading-tight tracking-tight" style={{ textShadow: 'none' }}>
            Riders
          </h2>

          <p className="text-base sm:text-lg text-[#4c4c48] leading-relaxed max-w-lg mb-10">
            Everything you need before your first ride, in one place.
          </p>

          {/* Perks */}
          <div className="space-y-5 mb-10">
            {perks.map((perk, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 10 }}
                animate={inView ? { opacity: 1, y: 0 } : {}}
                transition={{ duration: 0.5, delay: 0.22 + i * 0.1, ease: EASING }}
                className="flex items-start gap-4 group"
              >
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#FEC001]/20 border border-[#FEC001]/50 flex items-center justify-center flex-shrink-0 mt-0.5 group-hover:bg-[#FEC001] group-hover:border-[#FEC001] transition-all duration-250">
                  <perk.icon className="w-4 h-4 sm:w-5 sm:h-5 text-[#7a5a00] group-hover:text-black transition-colors duration-250" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-[#111] mb-0.5 tracking-tight">{perk.title}</h4>
                  <p className="text-sm text-[#5b5b57] leading-relaxed">{perk.description}</p>
                </div>
              </motion.div>
            ))}
          </div>

          {/* CTA buttons */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={inView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.5, delay: 0.55, ease: EASING }}
            className="flex flex-wrap gap-3"
          >
            <motion.button
              onClick={() => navigate('/riders')}
              className="group inline-flex items-center gap-2 px-6 sm:px-7 py-3 sm:py-3.5 bg-[#FEC001] text-black rounded-full font-bold text-sm hover:bg-[#FFD00F] transition-all duration-200"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.99 }}
            >
              <span>Learn More</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform duration-150" />
            </motion.button>

            <motion.button
              onClick={() => document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' })}
              className="group inline-flex items-center gap-2 px-6 sm:px-7 py-3 sm:py-3.5 bg-white border border-black/20 text-[#111] rounded-full font-semibold text-sm hover:border-black/60 transition-all duration-200"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.99 }}
            >
              <Download className="w-4 h-4 group-hover:-translate-y-0.5 transition-transform duration-150" />
              <span>Download App</span>
            </motion.button>
          </motion.div>
        </motion.div>
      </div>

      <motion.p
        initial={{ opacity: 0 }}
        animate={inView ? { opacity: 1 } : {}}
        transition={{ duration: 0.8, delay: 0.6 }}
        className="absolute bottom-6 right-4 sm:bottom-8 sm:right-8 text-[11px] sm:text-xs font-medium text-[#5b5b57]"
      >
        Illustrative animation
      </motion.p>
    </section>
  );
};
