import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MessageCircle } from 'lucide-react';
import { trackGenerateLead, trackContact } from '../../utils/analytics';

/**
 * Scroll-driven Hero -> "Shop by Category" FLIP animation.
 *
 * ── EASY TWEAK CONSTANTS ──────────────────────────────────────────────────
 * Adjust these values to tune product sizes, relative proportions, and scroll
 * speed/arc without touching any animation math:
 */
const HERO_ANIMATION_CONFIG = {
  // Desktop heights in vh for the 4 hero products (bottles are largest at 50–55vh)
  // Mobile/tablet automatically scale down via CSS clamp() below.
  heroHeights: {
    cow: 'clamp(190px, 53vh, 540px)',
    buffalo: 'clamp(190px, 53vh, 540px)',
    ghee: 'clamp(130px, 34vh, 345px)',
    dahi: 'clamp(96px, 24vh, 245px)',
  },
  // Category card slot heights (preserves natural relative sizes: milk > ghee > dahi)
  cardSlotHeights: {
    cow: 'clamp(170px, 25vh, 240px)',
    buffalo: 'clamp(170px, 25vh, 240px)',
    ghee: 'clamp(120px, 17.5vh, 168px)',
    dahi: 'clamp(92px, 13.5vh, 130px)',
  },
  // Scroll progress tuning:
  // travelStartOffset: scrollY (px) where products begin lifting off the hero stone
  // landWhenCardsReachViewportRatio: 0.78 means landing finishes when the category
  //   cards' top reaches ~78% down the viewport (so products land cleanly as cards
  //   enter view, without hovering over the "Shop by Category" heading).
  travelStartOffset: 10,
  landWhenCardsReachViewportRatio: 0.72,
  // Subtle mid-flight arc lift (px upward at progress=0.5) & tiny rotation (deg)
  arcLiftPx: 34,
  maxTiltDeg: 3.2,
};

const PRODUCTS = [
  {
    id: 'cow',
    label: 'Cow Milk',
    href: '/products?category=milk',
    src: '/images/hero/bottle-cow-hires.webp',
    alt: 'MilQuuFresh Farm Fresh Cow Milk 1 Litre bottle',
    aspectRatio: 340 / 900,
    tiltDir: -1,
    heroHeight: HERO_ANIMATION_CONFIG.heroHeights.cow,
    cardHeight: HERO_ANIMATION_CONFIG.cardSlotHeights.cow,
  },
  {
    id: 'buffalo',
    label: 'Buffalo Milk',
    href: '/products?category=milk',
    src: '/images/hero/bottle-buffalo-hires.webp',
    alt: 'MilQuuFresh Farm Fresh Buffalo Milk 1 Litre bottle',
    aspectRatio: 331 / 900,
    tiltDir: 1,
    heroHeight: HERO_ANIMATION_CONFIG.heroHeights.buffalo,
    cardHeight: HERO_ANIMATION_CONFIG.cardSlotHeights.buffalo,
  },
  {
    id: 'ghee',
    label: 'Ghee',
    href: '/products?category=by-products',
    src: '/images/hero/bottle-ghee-hires.webp',
    alt: 'MilQuuFresh Farm Fresh Ghee 1 Litre golden jar',
    aspectRatio: 535 / 900,
    tiltDir: -0.7,
    heroHeight: HERO_ANIMATION_CONFIG.heroHeights.ghee,
    cardHeight: HERO_ANIMATION_CONFIG.cardSlotHeights.ghee,
  },
  {
    id: 'dahi',
    label: 'Dahi',
    href: '/products?category=by-products',
    src: '/images/hero/dabba-dahi-hires.webp',
    alt: 'MilQuuFresh Dahi Thick and Creamy Curd 400 g tub',
    aspectRatio: 737 / 900,
    tiltDir: 0.7,
    heroHeight: HERO_ANIMATION_CONFIG.heroHeights.dahi,
    cardHeight: HERO_ANIMATION_CONFIG.cardSlotHeights.dahi,
  },
];

// Smooth cubic ease-in-out for scrubbed scroll feel without cartoonish bounce
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

const HeroCategoryScroll = () => {
  const heroSlotRefs = useRef({});
  const cardSlotRefs = useRef({});
  const flyingRefs = useRef({});
  const cardsGridRef = useRef(null);

  const [reducedMotion, setReducedMotion] = useState(false);

  // Respect prefers-reduced-motion
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);

  useLayoutEffect(() => {
    if (reducedMotion || typeof window === 'undefined') return;

    let metrics = null;
    let rafId = null;

    // Measure document-space rectangles for every hero slot and card slot.
    // Using document-space (rect + scrollY) lets us compute exact viewport
    // coordinates on any scroll frame without forcing layout reflow during scroll.
    const measure = () => {
      const sy = window.scrollY;
      const sx = window.scrollX;
      const vh = window.innerHeight;
      const gridEl = cardsGridRef.current;
      if (!gridEl) return;

      const gridRect = gridEl.getBoundingClientRect();
      const gridDocTop = gridRect.top + sy;

      const startY = HERO_ANIMATION_CONFIG.travelStartOffset;
      const rawEndY = gridDocTop - vh * HERO_ANIMATION_CONFIG.landWhenCardsReachViewportRatio;
      const endY = Math.max(startY + 120, rawEndY);

      const items = {};
      for (const p of PRODUCTS) {
        const hEl = heroSlotRefs.current[p.id];
        const cEl = cardSlotRefs.current[p.id];
        if (!hEl || !cEl) return;

        const hr = hEl.getBoundingClientRect();
        const cr = cEl.getBoundingClientRect();

        items[p.id] = {
          // Bottom-center anchor in document space so products stay bottom-aligned
          // in both the hero stone area and each category card slot.
          heroLeft: hr.left + sx,
          heroTop: hr.top + sy,
          heroWidth: hr.width,
          heroHeight: hr.height,
          cardLeft: cr.left + sx,
          cardTop: cr.top + sy,
          cardWidth: cr.width,
          cardHeight: cr.height,
        };
      }

      metrics = { startY, endY, items };

      // Size each fixed-layer product to its hero slot's exact dimensions once
      // (transform-only scaling/translation happens on scroll).
      for (const p of PRODUCTS) {
        const el = flyingRefs.current[p.id];
        const m = items[p.id];
        if (!el || !m) continue;
        el.style.width = `${m.heroWidth}px`;
        el.style.height = `${m.heroHeight}px`;
      }
    };

    const renderFrame = () => {
      rafId = null;
      if (!metrics) measure();
      if (!metrics) return;

      const sy = window.scrollY;
      const sx = window.scrollX;
      const { startY, endY, items } = metrics;

      // Single unified scroll progress for all 4 products (strictly in sync)
      const rawProgress = clamp01((sy - startY) / (endY - startY));
      const eased = easeInOutCubic(rawProgress);

      // Subtle parabolic lift & gentle tilt peaking at mid-flight (0 at start & end)
      const arcFactor = Math.sin(rawProgress * Math.PI);
      const liftY = -HERO_ANIMATION_CONFIG.arcLiftPx * arcFactor;

      for (const p of PRODUCTS) {
        const el = flyingRefs.current[p.id];
        const m = items[p.id];
        if (!el || !m || m.heroHeight <= 0 || m.heroWidth <= 0) continue;

        // Target scale fits the card slot proportionally without stretching
        const targetScale = Math.min(m.cardWidth / m.heroWidth, m.cardHeight / m.heroHeight);
        const scale = 1 + (targetScale - 1) * eased;

        // Anchor at bottom-center:
        // In hero: (heroCenterX, heroBottomY)
        // In card: (cardCenterX, cardBottomY)
        const heroCx = m.heroLeft + m.heroWidth / 2;
        const heroBy = m.heroTop + m.heroHeight;
        const cardCx = m.cardLeft + m.cardWidth / 2;
        const cardBy = m.cardTop + m.cardHeight;

        const docCx = heroCx + (cardCx - heroCx) * eased;
        const docBy = heroBy + (cardBy - heroBy) * eased + liftY;

        // Convert document coordinates to current viewport coordinates so that:
        // - at progress = 0, product sits locked on hero stone and scrolls with hero
        // - during 0..1, product smoothly travels in sync with scroll
        // - at progress = 1, product sits locked in its card slot and scrolls away
        //   naturally with the page (no sticking, no jump, no flicker).
        const viewX = docCx - sx - m.heroWidth / 2;
        const viewY = docBy - sy - m.heroHeight;

        const tiltDeg = HERO_ANIMATION_CONFIG.maxTiltDeg * p.tiltDir * arcFactor;

        el.style.transform = `translate3d(${viewX.toFixed(2)}px, ${viewY.toFixed(2)}px, 0) scale(${scale.toFixed(4)}) rotate(${tiltDeg.toFixed(2)}deg)`;
        el.style.opacity = '1';
      }
    };

    const scheduleRender = () => {
      if (rafId == null) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const handleResize = () => {
      measure();
      scheduleRender();
    };

    measure();
    renderFrame();

    window.addEventListener('scroll', scheduleRender, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('orientationchange', handleResize, { passive: true });

    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined' && cardsGridRef.current) {
      resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(cardsGridRef.current);
    }

    return () => {
      window.removeEventListener('scroll', scheduleRender);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
      if (resizeObserver) resizeObserver.disconnect();
      if (rafId != null) window.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  return (
    <div className="relative">
      {/* ── HERO SECTION ───────────────────────────────────────────────────── */}
      <section
        aria-label="MilQuuFresh Farm Fresh Dairy Hero"
        className="relative w-full min-h-[100svh] lg:h-[100svh] overflow-hidden flex flex-col justify-end"
      >
        {/* Clean Farm Background */}
        <img
          src="/images/hero/hero-bg.webp"
          alt="MilQuuFresh green dairy farm pasture at sunrise"
          loading="eager"
          fetchPriority="high"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover object-left-bottom select-none pointer-events-none"
        />

        {/* Subtle warm light-sky veil on the right side for crisp text legibility without boxing the scenery */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#FFFDF7]/70 via-transparent to-transparent lg:bg-gradient-to-l lg:from-[#FFFDF7]/85 lg:via-[#FFFDF7]/35 lg:to-transparent pointer-events-none"
        />

        {/* Hero Foreground: Products on Left (bottom-aligned on stone), Editorial Copy on Right */}
        <div className="relative z-10 w-full max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-14 pt-28 sm:pt-32 lg:pt-28 pb-[5.5vh] sm:pb-[6.5vh] lg:pb-[7.5vh] flex flex-col-reverse lg:flex-row lg:items-end lg:justify-between gap-8 lg:gap-10">
          {/* Left-aligned product row sitting on the stone area, bottoms aligned */}
          <div
            className="flex items-end justify-start gap-2 sm:gap-3.5 lg:gap-5 w-full lg:w-[54%] flex-shrink-0"
            aria-label="Featured MilQuuFresh products"
          >
            {PRODUCTS.map((product) => (
              <div
                key={product.id}
                ref={(el) => {
                  heroSlotRefs.current[product.id] = el;
                }}
                style={{
                  height: product.heroHeight,
                  aspectRatio: String(product.aspectRatio),
                }}
                className="relative flex-shrink flex items-end justify-center min-w-0 max-w-[26%]"
              >
                {/* Grounded contact shadow on the stone */}
                <div
                  aria-hidden="true"
                  className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-[78%] h-3 rounded-full bg-black/25 blur-[5px] pointer-events-none"
                />
                {/* Reduced-motion fallback: static image right inside the hero slot */}
                {reducedMotion && (
                  <img
                    src={product.src}
                    alt={product.alt}
                    loading="eager"
                    fetchPriority="high"
                    className="w-full h-full object-contain object-bottom drop-shadow-[0_14px_24px_rgba(0,0,0,0.22)]"
                  />
                )}
              </div>
            ))}
          </div>

          {/* Right-side Editorial Hero Copy (Logo Navy + Leaf Green over sunlit sky) */}
          <div className="w-full lg:w-[43%] lg:self-center lg:pb-10 text-left">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-milquu-blue/10 backdrop-blur-sm border border-milquu-blue/15 text-milquu-blue font-sans text-[11px] sm:text-xs font-bold tracking-[0.16em] uppercase mb-4">
              <span className="w-2 h-2 rounded-full bg-milquu-gold animate-pulse" />
              Fresh · Trusted · Delivered 4–7 AM
            </div>

            <h1 className="text-4xl sm:text-5xl xl:text-[3.65rem] font-serif font-bold text-milquu-blue leading-[1.06] tracking-tight mb-4">
              Fresh Milk Delivery{' '}
              <span className="block text-transparent bg-clip-text bg-gradient-to-r from-[#4C8B1E] to-[#6BC030] italic font-semibold mt-1">
                in Navi Mumbai
              </span>
            </h1>

            <p className="text-sm sm:text-base lg:text-[17px] text-milquu-dark/85 font-sans leading-relaxed max-w-lg mb-6">
              Pure, quality-checked cow milk, A2 Gir cow milk, buffalo milk, bilona ghee &amp; fresh dahi delivered chilled to your doorstep between <strong>4:00 AM – 7:00 AM IST</strong>.
            </p>

            <div className="flex flex-wrap items-center gap-3 mb-5">
              <Link
                to="/subscribe"
                className="px-6 py-3.5 bg-milquu-blue hover:bg-[#081c36] text-white rounded-full font-sans font-bold text-sm sm:text-[15px] transition-all duration-300 shadow-[0_10px_25px_rgba(11,37,69,0.24)] hover:-translate-y-0.5 inline-flex items-center gap-2 group"
              >
                Start Subscription
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </Link>

              <Link
                to="/products"
                className="px-6 py-3.5 bg-white/90 hover:bg-white text-milquu-blue border border-milquu-blue/20 backdrop-blur-sm rounded-full font-sans font-bold text-sm sm:text-[15px] transition-all duration-300 shadow-sm hover:shadow-md hover:-translate-y-0.5 inline-flex items-center"
              >
                Explore Products
              </Link>

              <a
                href="https://wa.me/918767067884?text=Hi%20MilQuuFresh%2C%20I%20would%20like%20to%20order%20fresh%20milk."
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  trackGenerateLead('hero_whatsapp_order');
                  trackContact('whatsapp', 'hero');
                }}
                className="px-5 py-3.5 bg-milquu-gold hover:bg-milquu-green text-white rounded-full font-sans font-bold text-sm sm:text-[15px] transition-all duration-300 shadow-sm hover:shadow-md hover:-translate-y-0.5 inline-flex items-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp Order
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-semibold text-milquu-dark/75">
              <span>✓ ₹0 Delivery Fee</span>
              <span>✓ 0% GST on Fresh Milk</span>
              <span>✓ Pause Anytime Before 9 PM</span>
            </div>
          </div>
        </div>
      </section>

      {/* ── CATEGORIES SECTION ─────────────────────────────────────────────── */}
      <section
        id="products"
        aria-labelledby="shop-by-category-heading"
        className="relative bg-milquu-cream pt-20 pb-24 sm:pt-28 sm:pb-32 overflow-x-clip"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 relative z-10">
          {/* Heading stays clear above the landing zone */}
          <div className="text-center mb-12 sm:mb-16 lg:mb-20">
            <span className="text-milquu-gold font-bold tracking-widest text-xs sm:text-sm uppercase mb-3 block">
              Farm Fresh Range
            </span>
            <h2
              id="shop-by-category-heading"
              className="text-3xl sm:text-5xl lg:text-6xl font-serif font-bold text-gray-900 tracking-tight"
            >
              Shop by Category
            </h2>
            <div className="w-20 h-1 bg-milquu-gold/80 rounded-full mx-auto mt-5" />
          </div>

          {/* 4 Category Cards: 2x2 on mobile, 4-in-a-row on desktop */}
          <div
            ref={cardsGridRef}
            className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 lg:gap-8 items-stretch"
          >
            {PRODUCTS.map((product) => (
              <Link
                key={product.id}
                to={product.href}
                className="group relative flex flex-col justify-end items-center bg-white border border-gray-100/90 rounded-3xl p-4 sm:p-6 pt-6 sm:pt-8 shadow-[0_6px_28px_rgba(15,23,42,0.04)] hover:shadow-[0_16px_40px_rgba(15,23,42,0.09)] hover:border-milquu-gold/40 transition-all duration-300"
              >
                {/* Fixed-height card stage so all card baselines align evenly,
                    while each product's inner slot preserves its natural height */}
                <div className="w-full h-[185px] sm:h-[225px] lg:h-[250px] flex items-end justify-center pb-3 sm:pb-4">
                  <div
                    ref={(el) => {
                      cardSlotRefs.current[product.id] = el;
                    }}
                    style={{
                      height: product.cardHeight,
                      aspectRatio: String(product.aspectRatio),
                    }}
                    className="relative flex items-end justify-center max-w-full"
                  >
                    {/* Subtle resting shadow inside the card slot */}
                    <div
                      aria-hidden="true"
                      className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-[72%] h-2.5 rounded-full bg-black/15 blur-[4px] pointer-events-none"
                    />
                    {/* Reduced-motion fallback: static image in card; otherwise empty slot! */}
                    {reducedMotion && (
                      <img
                        src={product.src}
                        alt={product.alt}
                        loading="lazy"
                        className="w-full h-full object-contain object-bottom"
                      />
                    )}
                  </div>
                </div>

                {/* Category Name */}
                <div className="w-full pt-3 border-t border-gray-100 text-center">
                  <h3 className="text-lg sm:text-xl lg:text-2xl font-serif font-bold text-gray-900 group-hover:text-milquu-blue transition-colors">
                    {product.label}
                  </h3>
                  <span className="mt-1 inline-flex items-center text-xs sm:text-sm font-semibold text-milquu-gold group-hover:translate-x-0.5 transition-transform">
                    Explore &rarr;
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── FIXED TRAVELLING PRODUCT LAYER (above backgrounds, below z-[101] nav) ── */}
      {!reducedMotion && (
        <div
          aria-hidden="false"
          className="fixed inset-0 pointer-events-none z-[40] overflow-visible"
        >
          {PRODUCTS.map((product) => (
            <div
              key={product.id}
              ref={(el) => {
                flyingRefs.current[product.id] = el;
              }}
              style={{
                position: 'fixed',
                top: 0,
                left: 0,
                transformOrigin: '50% 100%',
                willChange: 'transform',
                opacity: 0,
                pointerEvents: 'none',
              }}
            >
              <img
                src={product.src}
                alt={product.alt}
                loading="eager"
                fetchPriority="high"
                decoding="async"
                className="w-full h-full object-contain object-bottom select-none pointer-events-none drop-shadow-[0_14px_24px_rgba(0,0,0,0.2)]"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default HeroCategoryScroll;
