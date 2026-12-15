import { motion } from 'framer-motion';

/**
 * A fingertip: it lands, presses, and lets go with a ripple. Placed at `at` (percent of its positioned
 * parent), `delay` seconds after it mounts.
 */
export const Tap = ({ at: [x, y] = [50, 50], delay = 0 }: { at?: [number, number]; delay?: number }) => (
  <span aria-hidden className="pointer-events-none absolute z-[3] -ml-6 -mt-6 h-12 w-12" style={{ left: `${x}%`, top: `${y}%` }}>
    <motion.span
      className="absolute inset-0 rounded-full border-2 border-white bg-[#0a2540]/40 ring-1 ring-[#0a2540]/30"
      initial={{ scale: 0.5, opacity: 0 }}
      animate={{ scale: [0.5, 1, 0.82, 0.82], opacity: [0, 1, 1, 0] }}
      transition={{ delay, duration: 0.85, times: [0, 0.35, 0.6, 1] }}
    />
    <motion.span
      className="absolute inset-0 rounded-full border-2 border-[#1d5fd1]"
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 2.3, opacity: [0, 0.75, 0] }}
      transition={{ delay: delay + 0.5, duration: 0.6, ease: 'easeOut' }}
    />
  </span>
);
