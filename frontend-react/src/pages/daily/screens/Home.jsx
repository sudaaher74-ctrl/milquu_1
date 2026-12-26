import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Screen, TabBar, MobileHeader, Icon } from '../ui';

const APP_HERO_CONFIG = {
  // Mobile hero heights (bottles tallest, ghee jar shorter, dahi tub shortest)
  heroHeights: {
    cow: 'clamp(145px, 34vh, 230px)',
    buffalo: 'clamp(145px, 34vh, 230px)',
    ghee: 'clamp(100px, 22vh, 152px)',
    dahi: 'clamp(74px, 16vh, 112px)',
  },
  // 2x2 category card slot heights (preserving natural relative proportions)
  cardSlotHeights: {
    cow: 'clamp(112px, 16vh, 140px)',
    buffalo: 'clamp(112px, 16vh, 140px)',
    ghee: 'clamp(82px, 12vh, 102px)',
    dahi: 'clamp(64px, 9.5vh, 80px)',
  },
  travelStartOffset: 8,
  landWhenCardsReachViewportRatio: 0.68,
  arcLiftPx: 22,
  maxTiltDeg: 2.8,
};

const APP_HERO_PRODUCTS = [
  {
    id: 'cow',
    label: 'Cow Milk',
    cat: 'milk',
    src: '/images/hero/bottle-cow-hires.webp',
    alt: 'MilQuuFresh Farm Fresh Cow Milk 1 Litre bottle',
    aspectRatio: 340 / 900,
    tiltDir: -1,
    heroHeight: APP_HERO_CONFIG.heroHeights.cow,
    cardHeight: APP_HERO_CONFIG.cardSlotHeights.cow,
  },
  {
    id: 'buffalo',
    label: 'Buffalo Milk',
    cat: 'milk',
    src: '/images/hero/bottle-buffalo-hires.webp',
    alt: 'MilQuuFresh Farm Fresh Buffalo Milk 1 Litre bottle',
    aspectRatio: 331 / 900,
    tiltDir: 1,
    heroHeight: APP_HERO_CONFIG.heroHeights.buffalo,
    cardHeight: APP_HERO_CONFIG.cardSlotHeights.buffalo,
  },
  {
    id: 'ghee',
    label: 'Ghee',
    cat: 'ghee',
    src: '/images/hero/bottle-ghee-hires.webp',
    alt: 'MilQuuFresh Farm Fresh Ghee 1 Litre golden jar',
    aspectRatio: 535 / 900,
    tiltDir: -0.7,
    heroHeight: APP_HERO_CONFIG.heroHeights.ghee,
    cardHeight: APP_HERO_CONFIG.cardSlotHeights.ghee,
  },
  {
    id: 'dahi',
    label: 'Dahi',
    cat: 'curd',
    src: '/images/hero/dabba-dahi-hires.webp',
    alt: 'MilQuuFresh Dahi Thick and Creamy Curd 400 g tub',
    aspectRatio: 737 / 900,
    tiltDir: 0.7,
    heroHeight: APP_HERO_CONFIG.heroHeights.dahi,
    cardHeight: APP_HERO_CONFIG.cardSlotHeights.dahi,
  },
];

const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export default function Home() {
  const navigate = useNavigate();
  const heroSlotRefs = useRef({});
  const cardSlotRefs = useRef({});
  const flyingRefs = useRef({});
  const cardsGridRef = useRef(null);
  const [reducedMotion, setReducedMotion] = useState(false);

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

    const measure = () => {
      const sy = window.scrollY;
      const sx = window.scrollX;
      const vh = window.innerHeight;
      const gridEl = cardsGridRef.current;
      if (!gridEl) return;

      const gridRect = gridEl.getBoundingClientRect();
      const gridDocTop = gridRect.top + sy;

      const startY = APP_HERO_CONFIG.travelStartOffset;
      const rawEndY = gridDocTop - vh * APP_HERO_CONFIG.landWhenCardsReachViewportRatio;
      const endY = Math.max(startY + 90, rawEndY);

      const items = {};
      for (const p of APP_HERO_PRODUCTS) {
        const hEl = heroSlotRefs.current[p.id];
        const cEl = cardSlotRefs.current[p.id];
        if (!hEl || !cEl) return;

        const hr = hEl.getBoundingClientRect();
        const cr = cEl.getBoundingClientRect();

        items[p.id] = {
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

      for (const p of APP_HERO_PRODUCTS) {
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

      const rawProgress = clamp01((sy - startY) / (endY - startY));
      const eased = easeInOutCubic(rawProgress);
      const arcFactor = Math.sin(rawProgress * Math.PI);
      const liftY = -APP_HERO_CONFIG.arcLiftPx * arcFactor;

      for (const p of APP_HERO_PRODUCTS) {
        const el = flyingRefs.current[p.id];
        const m = items[p.id];
        if (!el || !m || m.heroHeight <= 0 || m.heroWidth <= 0) continue;

        const targetScale = Math.min(m.cardWidth / m.heroWidth, m.cardHeight / m.heroHeight);
        const scale = 1 + (targetScale - 1) * eased;

        const heroCx = m.heroLeft + m.heroWidth / 2;
        const heroBy = m.heroTop + m.heroHeight;
        const cardCx = m.cardLeft + m.cardWidth / 2;
        const cardBy = m.cardTop + m.cardHeight;

        const docCx = heroCx + (cardCx - heroCx) * eased;
        const docBy = heroBy + (cardBy - heroBy) * eased + liftY;

        const viewX = docCx - sx - m.heroWidth / 2;
        const viewY = docBy - sy - m.heroHeight;
        const tiltDeg = APP_HERO_CONFIG.maxTiltDeg * p.tiltDir * arcFactor;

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
    <Screen>
      {/* Top Header (z-index: 40, above travelling products) */}
      <MobileHeader rightIcon="bell" />

      {/* ── 1. Full-Bleed Farm Hero Section ─────────────────────────── */}
      <section
        aria-label="MilQuuFresh Farm Fresh Dairy Hero"
        style={{
          position: 'relative',
          width: '100%',
          minHeight: 460,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        <img
          src="/images/hero/hero-bg.webp"
          alt="MilQuuFresh green dairy farm pasture at sunrise"
          loading="eager"
          fetchPriority="high"
          decoding="async"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'left bottom',
            pointerEvents: 'none',
            userSelect: 'none',
          }}
        />
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            background: 'linear-gradient(to bottom, rgba(255,253,247,0.88) 0%, rgba(255,253,247,0.5) 45%, rgba(255,253,247,0) 75%)',
            pointerEvents: 'none',
          }}
        />

        {/* Top Editorial Copy in the sunlit sky area */}
        <div style={{ position: 'relative', zIndex: 2, padding: '18px 18px 8px' }}>
          <span
            style={{
              display: 'inline-block',
              fontSize: 10,
              fontWeight: 800,
              letterSpacing: '0.14em',
              textTransform: 'uppercase',
              color: '#166534',
              background: 'rgba(22, 101, 52, 0.08)',
              border: '1px solid rgba(22, 101, 52, 0.14)',
              padding: '4px 10px',
              borderRadius: 999,
              marginBottom: 8,
            }}
          >
            Fresh · Trusted · Delivered Daily
          </span>
          <h1
            style={{
              fontFamily: "'Playfair Display', Georgia, serif",
              fontSize: 28,
              fontWeight: 800,
              color: '#132819',
              lineHeight: 1.1,
              margin: 0,
              letterSpacing: '-0.02em',
            }}
          >
            Fresh Milk Delivery{' '}
            <span style={{ color: '#9A7116', fontStyle: 'italic' }}>in Navi Mumbai</span>
          </h1>
          <p
            style={{
              fontSize: 12.5,
              color: '#334155',
              lineHeight: 1.4,
              marginTop: 6,
              marginBottom: 12,
              maxWidth: '92%',
            }}
          >
            Farm-fresh milk and dairy essentials delivered to your doorstep every morning before 7:00 AM.
          </p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="mq-btn-gold"
              style={{ padding: '8px 16px', fontSize: 12.5 }}
              onClick={() => navigate('/app/plan')}
            >
              <span>Start Subscription</span>
              <span style={{ fontSize: 14 }}>→</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/app/shop')}
              style={{
                padding: '8px 14px',
                fontSize: 12.5,
                fontWeight: 700,
                borderRadius: 999,
                background: 'rgba(255,255,255,0.88)',
                border: '1px solid rgba(19,40,25,0.14)',
                color: '#132819',
                cursor: 'pointer',
              }}
            >
              Shop Fresh
            </button>
          </div>
        </div>

        {/* 4 Products resting bottom-aligned on the stone area */}
        <div
          style={{
            position: 'relative',
            zIndex: 2,
            width: '100%',
            padding: '0 14px 24px',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'flex-start',
            gap: 8,
          }}
        >
          {APP_HERO_PRODUCTS.map((product) => (
            <div
              key={product.id}
              ref={(el) => {
                heroSlotRefs.current[product.id] = el;
              }}
              style={{
                position: 'relative',
                height: product.heroHeight,
                aspectRatio: String(product.aspectRatio),
                flexShrink: 1,
                minWidth: 0,
                maxWidth: '25%',
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'center',
              }}
            >
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  bottom: -4,
                  left: '50%',
                  transform: 'translateX(-50%)',
                  width: '76%',
                  height: 8,
                  borderRadius: 999,
                  background: 'rgba(0,0,0,0.24)',
                  filter: 'blur(4px)',
                  pointerEvents: 'none',
                }}
              />
              {reducedMotion && (
                <img
                  src={product.src}
                  alt={product.alt}
                  loading="eager"
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    objectPosition: 'bottom',
                  }}
                />
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Main Content Area */}
      <div style={{ padding: '22px 18px 24px', display: 'flex', flexDirection: 'column', gap: 22 }}>

        {/* ── 2. Shop by Category (2x2 Landing Grid) ────────────────── */}
        <section aria-labelledby="app-shop-by-category">
          <div style={{ textAlign: 'center', marginBottom: 16 }}>
            <span
              style={{
                fontSize: 10.5,
                fontWeight: 800,
                letterSpacing: '0.12em',
                color: '#856214',
                textTransform: 'uppercase',
                display: 'block',
                marginBottom: 4,
              }}
            >
              Farm Fresh Range
            </span>
            <h2
              id="app-shop-by-category"
              style={{
                fontFamily: "'Playfair Display', Georgia, serif",
                fontSize: 24,
                fontWeight: 800,
                color: '#132819',
                margin: 0,
              }}
            >
              Shop by Category
            </h2>
          </div>

          <div
            ref={cardsGridRef}
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: 12,
            }}
          >
            {APP_HERO_PRODUCTS.map((product) => (
              <button
                key={product.id}
                type="button"
                onClick={() => navigate(`/app/shop?cat=${product.cat}`)}
                style={{
                  background: '#ffffff',
                  border: '1px solid #ece7df',
                  borderRadius: 20,
                  padding: '14px 10px 14px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  boxShadow: '0 4px 18px rgba(15, 23, 42, 0.04)',
                  cursor: 'pointer',
                  textAlign: 'center',
                }}
              >
                <div
                  style={{
                    width: '100%',
                    height: 146,
                    display: 'flex',
                    alignItems: 'flex-end',
                    justifyContent: 'center',
                    paddingBottom: 10,
                  }}
                >
                  <div
                    ref={(el) => {
                      cardSlotRefs.current[product.id] = el;
                    }}
                    style={{
                      position: 'relative',
                      height: product.cardHeight,
                      aspectRatio: String(product.aspectRatio),
                      maxWidth: '100%',
                      display: 'flex',
                      alignItems: 'flex-end',
                      justifyContent: 'center',
                    }}
                  >
                    <div
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        bottom: -3,
                        left: '50%',
                        transform: 'translateX(-50%)',
                        width: '72%',
                        height: 6,
                        borderRadius: 999,
                        background: 'rgba(0,0,0,0.14)',
                        filter: 'blur(3px)',
                        pointerEvents: 'none',
                      }}
                    />
                    {reducedMotion && (
                      <img
                        src={product.src}
                        alt={product.alt}
                        loading="lazy"
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'contain',
                          objectPosition: 'bottom',
                        }}
                      />
                    )}
                  </div>
                </div>

                <div style={{ width: '100%', paddingTop: 8, borderTop: '1px solid #f3efe8' }}>
                  <span
                    style={{
                      fontFamily: "'Playfair Display', Georgia, serif",
                      fontSize: 15.5,
                      fontWeight: 800,
                      color: '#132819',
                      display: 'block',
                    }}
                  >
                    {product.label}
                  </span>
                  <span style={{ fontSize: 11, fontWeight: 700, color: '#856214' }}>
                    Explore &rarr;
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* ── 3. Promo Card ("Artisanal Dairy Delights") ─────────────── */}
        <div
          className="mq-promo-card"
          style={{
            display: 'flex',
            alignItems: 'center',
            minHeight: 145,
            padding: 0,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: '45%',
              height: '100%',
              minHeight: 145,
              backgroundImage: 'url(/img/categories/categorie2.webp)',
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              flexShrink: 0,
            }}
          />

          <div style={{ flex: 1, padding: '16px 14px 16px 12px', display: 'flex', flexDirection: 'column', gap: 6 }}>
            <h3
              style={{
                fontFamily: "'Playfair Display', Georgia, serif",
                fontSize: 18,
                fontWeight: 800,
                color: '#132819',
                lineHeight: 1.15,
                margin: 0,
              }}
            >
              Artisanal Dairy Delights
            </h3>
            <p style={{ fontSize: 11.5, color: '#4b5563', lineHeight: 1.35, margin: 0 }}>
              Pure desi cow ghee, fresh paneer, dahi and curd – crafted with care.
            </p>
            <div style={{ marginTop: 4 }}>
              <button
                type="button"
                className="mq-btn-outline-gold"
                style={{ padding: '6px 14px', fontSize: 12.5 }}
                onClick={() => navigate('/app/shop')}
              >
                <span>Browse the shop</span>
                <span style={{ fontSize: 13 }}>→</span>
              </button>
            </div>
          </div>
        </div>

        {/* ── 4. Section: Why choose MilQuu? ────────────────────────── */}
        <div>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12 }}>
            <h2
              style={{
                fontFamily: "'Playfair Display', Georgia, serif",
                fontSize: 21,
                fontWeight: 800,
                color: '#132819',
                margin: 0,
              }}
            >
              Why choose MilQuu?
            </h2>
            <span style={{ fontSize: 12, color: '#64748b', fontWeight: 500 }}>
              Pure choices. Better living.
            </span>
          </div>

          <div className="mq-why-grid">
            <div className="mq-why-card">
              <div className="mq-why-circle">
                <Icon name="leaf" size={20} color="#785a15" strokeWidth={2} />
              </div>
              <span className="mq-why-text">Daily<br />fresh delivery</span>
            </div>

            <div className="mq-why-card">
              <div className="mq-why-circle">
                <Icon name="shield-check" size={20} color="#785a15" strokeWidth={2} />
              </div>
              <span className="mq-why-text">High<br />quality milk</span>
            </div>

            <div className="mq-why-card">
              <div className="mq-why-circle">
                <Icon name="truck" size={20} color="#785a15" strokeWidth={2} />
              </div>
              <span className="mq-why-text">On-time<br />delivery</span>
            </div>

            <div className="mq-why-card">
              <div className="mq-why-circle">
                <Icon name="heart" size={20} color="#785a15" strokeWidth={2} />
              </div>
              <span className="mq-why-text">Healthy<br />for your family</span>
            </div>
          </div>
        </div>

        {/* ── 5. Promo Banner ("GOODNESS IN EVERY GLASS") ────────────── */}
        <div
          style={{
            position: 'relative',
            borderRadius: 22,
            overflow: 'hidden',
            background: 'linear-gradient(135deg, #f7efe4 0%, #f4e8d8 100%)',
            border: '1px solid #ebd9c3',
            padding: 0,
            display: 'flex',
            alignItems: 'center',
            minHeight: 125,
          }}
        >
          <div
            style={{
              width: '38%',
              height: '100%',
              minHeight: 125,
              backgroundImage: 'url(/img/custom/milk_splash.webp)',
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              flexShrink: 0,
            }}
          />

          <div style={{ flex: 1, padding: '14px 14px 14px 8px', display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span
              style={{
                fontSize: 9.5,
                fontWeight: 800,
                letterSpacing: '0.08em',
                color: '#856214',
                textTransform: 'uppercase',
              }}
            >
              GOODNESS IN EVERY GLASS
            </span>
            <h4
              style={{
                fontFamily: "'Playfair Display', Georgia, serif",
                fontSize: 16,
                fontWeight: 800,
                color: '#132819',
                lineHeight: 1.15,
                margin: 0,
              }}
            >
              Pure. Natural. Nutritious.
            </h4>
            <p style={{ fontSize: 11, color: '#64748b', lineHeight: 1.3, margin: 0 }}>
              Subscribe today and give your family the best.
            </p>
            <div style={{ marginTop: 4 }}>
              <button
                type="button"
                className="mq-btn-gold"
                style={{ padding: '6px 14px', fontSize: 12 }}
                onClick={() => navigate('/app/plan')}
              >
                <span>Start now</span>
                <span style={{ fontSize: 13 }}>→</span>
              </button>
            </div>
          </div>
        </div>

      </div>

      {/* Fixed travelling products layer (z-index 8: above cards, below TabBar z-10 & Header z-40) */}
      {!reducedMotion && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            pointerEvents: 'none',
            zIndex: 8,
            overflow: 'visible',
          }}
        >
          {APP_HERO_PRODUCTS.map((product) => (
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
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'contain',
                  objectPosition: 'bottom',
                  pointerEvents: 'none',
                  userSelect: 'none',
                  filter: 'drop-shadow(0 10px 16px rgba(0,0,0,0.2))',
                }}
              />
            </div>
          ))}
        </div>
      )}

      <div style={{ height: 16 }} />
      <TabBar />
    </Screen>
  );
}
