import { useRef } from 'react';
import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { useInView } from 'react-intersection-observer';
import { products } from '../data/products';
import { OnDemandDemo } from '../components/tech/OnDemandDemo';
import { RideGuideDemo } from '../components/tech/RideGuideDemo';
import { ScenePanel } from '../components/ui/ScenePanel';
import { ScrollCue } from '../components/ui/ScrollCue';
import { SiteImage } from '../components/ui/SiteImage';
import { TmText } from '../components/ui/TmText';
import { RideGuideScene } from '../components/ui/mobility/RideGuideScene';
import { glideToElement } from '../hooks/usePageGlide';

type Product = (typeof products)[number];

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
const PARTNERSHIPS = 'mailto:tech@ridescooty.com';

/** Each product's accent, the ink that reads on its panel, and the interactive demo that shows it working. */
const LOOK = {
  micromobility: { accent: '#FEC001', ink: '#17140b', Demo: OnDemandDemo },
  'ai-rideguide': { accent: '#3b82f6', ink: '#0a2540', Demo: RideGuideDemo },
} as const;
type Look = (typeof LOOK)[keyof typeof LOOK];
const lookOf = (product: Product): Look => LOOK[product.slug as keyof typeof LOOK] ?? LOOK.micromobility;

const Reveal = ({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) => {
  const [ref, inView] = useInView({ triggerOnce: true, threshold: 0.15 });
  return (
    <motion.div ref={ref} initial={{ opacity: 0, y: 18 }} animate={inView ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.6, delay, ease: EASE }} className={className}>
      {children}
    </motion.div>
  );
};

/** A full-screen scene of the product, its name and what it is. */
const Hero = ({ product, look, onCue }: { product: Product; look: Look; onCue: () => void }) => (
  <section data-toc="Intro" className="relative isolate min-h-[100svh] overflow-hidden" style={{ background: '#0d1424', justifyContent: 'flex-end' }}>
    {product.slug === 'ai-rideguide' ? (
      <RideGuideScene play />
    ) : (
      <div className="absolute inset-0 -z-10 bg-[#8d8b88]">
        {/* As on the home page: pinned right, so the sign at the photo's left edge stays out of frame. */}
        <div className="absolute right-0 top-0 h-[60%] w-full sm:h-full sm:w-[126%]">
          <SiteImage src={product.image} alt={product.alt} sizes="max(126vw, 170vh)" loading="eager" fetchPriority="high" className="h-full w-full object-cover" style={{ objectPosition: product.position }} />
          <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#8d8b88] to-transparent sm:hidden" />
        </div>
      </div>
    )}
    <div className="absolute inset-x-0 top-0 z-20">
      <div className="mx-auto flex h-[68px] max-w-7xl items-center px-4 pt-3 sm:h-[78px] sm:px-6 sm:pt-5 lg:px-8">
        <Link to="/#services" aria-label="All solutions" className="inline-flex h-11 items-center gap-2 rounded-full bg-[#fffdf3] px-3.5 text-sm font-bold text-[#17140b] sm:px-5">
          <ArrowLeft className="h-4 w-4" />
          <span className="hidden sm:inline">All solutions</span>
        </Link>
      </div>
    </div>
    <div className="relative z-10 mx-auto flex max-w-7xl flex-col gap-5 px-4 pb-7 pt-28 sm:px-6 lg:flex-row lg:items-end lg:justify-between lg:px-8 lg:pb-12">
      <ScenePanel className="max-w-xl">
        {product.slug === 'ai-rideguide'
          ? <SiteImage src="/rideguide-logo-transparent.png" alt="RideGuide" sizes="100px" loading="eager" className="mb-4 block h-12 w-auto sm:h-16" />
          : <p className="mb-3 text-sm font-bold" style={{ color: '#8a6500' }}>{product.title}</p>}
        <h1 className="font-display font-bold tracking-tight leading-[1.06] text-[clamp(2rem,min(6.4vw,6.4vh),3.6rem)]" style={{ color: look.ink, textShadow: 'none' }}>
          <TmText>{product.headline}</TmText>
        </h1>
        <p className="mt-3 text-base leading-relaxed opacity-80 sm:text-lg" style={{ color: look.ink }}>{product.description}</p>
        <Link to={product.href} className="mt-5 inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-bold text-black" style={{ backgroundColor: look.accent }}>
          {product.cta}<ArrowRight className="h-4 w-4" />
        </Link>
      </ScenePanel>
      <ScrollCue label="See how it works" onClick={onCue} className="self-center lg:self-end" />
    </div>
  </section>
);

/** The product working, beside what it does. Dark in both themes: the demos' phones are made for it. */
const TryIt = ({ product, look }: { product: Product; look: Look }) => (
  <section data-toc="How it works" className="relative overflow-hidden pb-16 pt-28 sm:py-20" style={{ background: '#0b1016' }}>
    <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:px-8">
      <Reveal>
        <p className="mb-3 text-sm font-bold" style={{ color: look.accent }}>{product.tagline}</p>
        <h2 className="font-display font-bold tracking-tight text-white">{product.sectionTitle}</h2>
        <p className="mt-5 max-w-xl text-base leading-relaxed text-white/70 sm:text-lg">{product.introduction}</p>
        <ul className="mt-8 max-w-xl">
          {product.features.map((feature) => (
            <li key={feature.title} className="border-t border-white/15 py-4">
              <p className="font-semibold text-white">{feature.title}</p>
              <p className="mt-1 text-[15px] leading-relaxed text-white/65">{feature.text}</p>
            </li>
          ))}
        </ul>
      </Reveal>
      <look.Demo />
    </div>
  </section>
);

const Steps = ({ product, look }: { product: Product; look: Look }) => (
  // On their own the steps are a band; with the cities under them they fill a screen.
  <section {...(product.cities.length ? {} : { 'data-scene-band': true })} data-toc="Step by step" className="pb-16 pt-28 sm:py-24">
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <Reveal><h2 className="font-display font-bold tracking-tight text-gray-900 dark:text-white">{product.workflowTitle}</h2></Reveal>
      <ol className="mt-10 grid gap-8 md:grid-cols-3 md:gap-6">
        {product.steps.map((step, i) => (
          <li key={step}>
            <Reveal delay={i * 0.1}>
              {/* The line carries on to the next step, as the trip does. */}
              <div className="flex items-center gap-4" aria-hidden>
                <span className="grid h-12 w-12 flex-shrink-0 place-items-center rounded-full text-lg font-bold text-black" style={{ background: look.accent }}>{i + 1}</span>
                {i < product.steps.length - 1 && <span className="hidden h-1 flex-1 rounded-full md:block" style={{ background: look.accent, opacity: 0.35 }} />}
              </div>
              <p className="mt-5 max-w-xs text-lg font-semibold leading-snug text-gray-900 dark:text-white">{step}</p>
            </Reveal>
          </li>
        ))}
      </ol>
      {product.cities.length > 0 && (
        <div className="mt-16 sm:mt-20">
          <h3 className="font-display text-2xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-3xl">Where to ride</h3>
          <ul className="mt-6 grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
            {product.cities.map((c) => (
              <li key={c.slug}>
                <Link to={`/partners/${c.slug}`} className="group block rounded-2xl">
                  <div className="aspect-[4/3] overflow-hidden rounded-2xl">
                    <SiteImage src={c.image} alt="" sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]" />
                  </div>
                  <p className="mt-3 flex items-center justify-between gap-3 text-lg font-bold text-gray-900 dark:text-white">
                    {c.city}<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </p>
                  <p className="text-sm text-gray-500">{c.meta}</p>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  </section>
);

const NextStep = ({ product, look, other }: { product: Product; look: Look; other?: Product }) => (
  <section data-scene-band data-toc="Partnerships" className="py-16 text-black sm:py-20" style={{ background: look.accent }}>
    <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
      <h2 className="max-w-2xl font-display font-bold tracking-tight" style={{ textShadow: 'none' }}>Explore partnership opportunities</h2>
      <div className="flex flex-wrap gap-3">
        <a href={PARTNERSHIPS} className="inline-flex items-center gap-2 rounded-full bg-black px-6 py-3.5 text-sm font-bold text-white">
          Contact us<ArrowRight className="h-4 w-4" />
        </a>
        {product.href !== '/partners' && (
          <Link to="/partners" className="inline-flex items-center gap-2 rounded-full border border-black/40 px-6 py-3.5 text-sm font-bold">Partners</Link>
        )}
        {other && (
          <Link to={`/products/${other.slug}`} className="inline-flex items-center gap-2 rounded-full border border-black/40 px-6 py-3.5 text-sm font-bold">{other.title}</Link>
        )}
      </div>
    </div>
  </section>
);

export function ProductPage() {
  const { productSlug } = useParams();
  const product = products.find((item) => item.slug === productSlug);
  const tryRef = useRef<HTMLDivElement>(null);
  if (!product) return <section className="max-w-7xl mx-auto px-6 py-24"><h1 className="font-display text-4xl mb-6">Product not found</h1><Link to="/" className="underline">Back to SCOOTY</Link></section>;
  const look = lookOf(product);

  return (
    // Keyed, so moving between products starts the next page's scene and demo afresh.
    <div key={product.slug}>
      <Hero product={product} look={look} onCue={() => glideToElement(tryRef.current)} />
      <div ref={tryRef}><TryIt product={product} look={look} /></div>
      <Steps product={product} look={look} />
      <NextStep product={product} look={look} other={products.find((item) => item.slug !== product.slug)} />
    </div>
  );
}
