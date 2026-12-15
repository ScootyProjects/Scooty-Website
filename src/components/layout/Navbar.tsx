import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useScroll } from 'framer-motion';
import { Menu, X, ChevronRight } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { ThemeToggle } from '../ui/ThemeToggle';

const EASING: [number, number, number, number] = [0.16, 1, 0.3, 1];

const announcement = { text: 'Now live in Brampton, Barrie & Burlington', linkText: 'Learn More', href: '/partners' };

const navigation = [
  { name: 'Home',       href: '/' },
  { name: 'Riders',     href: '/riders' },
  { name: 'Partners',   href: '/partners' },
  { name: 'About Us',   href: '/about' },
  { name: 'Blog',       href: '/blog' },
];

/** The site's only chrome: a floating logo and menu button, so every scene gets the whole screen. */
export const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const location = useLocation();
  const { scrollYProgress } = useScroll();
  const rootRef = useRef<HTMLElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => { setIsOpen(false); }, [location.pathname]);

  // An open menu gives way to whatever the visitor does next.
  useEffect(() => {
    if (!isOpen) return;
    const close = () => setIsOpen(false);
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      close();
      buttonRef.current?.focus();
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', close, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', close);
    };
  }, [isOpen]);

  return (
    <nav ref={rootRef} aria-label="Main" className="editorial-nav fixed top-3 right-3 sm:top-5 sm:right-5 z-50">
      <div className="editorial-nav-pill relative flex items-center gap-4 sm:gap-[18px] overflow-hidden rounded-full pl-5 sm:pl-[22px] pr-[7px] py-[7px]">
        <Link to="/" className="flex items-center">
          {/* Dark wordmark on light surfaces, white wordmark in dark mode. */}
          <img
            src="/assets/optimized/scooty-logo-horizontal.webp"
            width={745}
            height={176}
            alt="SCOOTY"
            className="scooty-horizontal-logo block dark:hidden h-8 sm:h-9 w-auto object-contain"
            fetchPriority="high"
            decoding="async"
          />
          <img
            src="/assets/optimized/scooty-logo-horizontal-white.webp"
            width={745}
            height={176}
            alt="SCOOTY"
            className="scooty-horizontal-logo hidden dark:block h-8 sm:h-9 w-auto object-contain"
            fetchPriority="high"
            decoding="async"
          />
        </Link>

        <button
          ref={buttonRef}
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          aria-expanded={isOpen}
          aria-controls="site-menu"
          aria-label={isOpen ? 'Close menu' : 'Open menu'}
          className="flex items-center justify-center w-10 h-10 sm:w-[42px] sm:h-[42px] rounded-full bg-[#FEC001] text-black"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={isOpen ? 'close' : 'open'}
              initial={{ rotate: -90, opacity: 0 }}
              animate={{ rotate: 0, opacity: 1 }}
              exit={{ rotate: 90, opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              {isOpen ? <X className="w-[18px] h-[18px]" /> : <Menu className="w-[18px] h-[18px]" />}
            </motion.div>
          </AnimatePresence>
        </button>

        {/* Scroll progress */}
        <motion.div
          aria-hidden
          style={{ scaleX: scrollYProgress, transformOrigin: '0% 50%' }}
          className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#FEC001] pointer-events-none"
        />
      </div>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            id="site-menu"
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            transition={{ duration: 0.2, ease: EASING }}
            className="editorial-nav-panel absolute right-0 top-full mt-2 w-[min(300px,calc(100vw-1.5rem))] rounded-3xl p-2"
          >
            <ul>
              {navigation.map((item) => {
                const isActive = location.pathname === item.href;
                return (
                  <li key={item.name}>
                    <Link
                      to={item.href}
                      aria-current={isActive ? 'page' : undefined}
                      className={`flex items-center justify-between rounded-2xl px-4 py-3 text-sm font-semibold transition-colors duration-150 ${
                        isActive ? 'bg-[#FEC001] text-black' : 'hover:bg-[var(--editorial-soft)]'
                      }`}
                    >
                      {item.name}
                    </Link>
                  </li>
                );
              })}
            </ul>

            <div className="mt-2 flex items-center gap-2 border-t border-[var(--editorial-border)] pt-3 px-1">
              <ThemeToggle />
              <a
                href="mailto:tech@ridescooty.com"
                className="flex-1 px-4 py-2.5 bg-[#FEC001] text-black rounded-full text-sm font-bold text-center"
              >
                Get Started
              </a>
            </div>

            <p className="mt-3 px-3 pb-2 text-xs leading-relaxed text-[var(--editorial-muted)]">
              {announcement.text}{' '}
              <Link to={announcement.href} className="inline-flex items-center gap-0.5 font-bold underline underline-offset-2 text-[var(--editorial-ink)]">
                {announcement.linkText}
                <ChevronRight className="w-3 h-3" />
              </Link>
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
};
