import { useEffect, useState } from 'react';
import { Scissors, Sparkles } from 'lucide-react';

const STORAGE_KEY = 'milquu_inauguration_seen_v1';

// Deterministic celebratory confetti pieces (Logo Leaf Green, Soft Gold, Crisp Milk White, Sky Accent)
const CONFETTI = Array.from({ length: 42 }, (_, i) => {
  const colors = ['#5FA829', '#8CD651', '#F4C95D', '#FFFFFF', '#A8EE72', '#E5B83B'];
  const left = ((i * 37) % 96) + 2;
  const delay = ((i * 73) % 35) / 100;
  const duration = 1.4 + ((i * 29) % 10) / 10;
  const size = 6 + (i % 6);
  const drift = ((i % 2 === 0 ? 1 : -1) * (20 + (i * 17) % 70));
  const rot = (i * 47) % 360;
  return {
    id: i,
    color: colors[i % colors.length],
    left: `${left}%`,
    delay: `${delay}s`,
    duration: `${duration}s`,
    size,
    drift: `${drift}px`,
    rot: `${rot}deg`,
  };
});

const LaunchWelcomeModal = () => {
  // 'hidden' | 'ready' | 'cutting' | 'opening'
  const [stage, setStage] = useState('hidden');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    // Never show to search crawlers or automated audits
    if (/bot|crawl|spider|slurp|lighthouse|playwright/i.test(navigator.userAgent)) return;
    try {
      if (sessionStorage.getItem(STORAGE_KEY) === '1') return;
    } catch {
      // ignore storage errors
    }

    const timer = setTimeout(() => setStage('ready'), 120);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (stage === 'hidden') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e) => {
      if (e.key === 'Escape') handleSkip();
    };
    window.addEventListener('keydown', onKey);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [stage]);

  const markSeen = () => {
    try {
      sessionStorage.setItem(STORAGE_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  const handleSkip = () => {
    markSeen();
    setStage('hidden');
  };

  const handleCutRibbon = () => {
    if (stage !== 'ready') return;
    markSeen();
    setStage('cutting');

    // Brief snip beat, then part the royal curtains dramatically
    setTimeout(() => setStage('opening'), 360);
    // Unmount cleanly after curtains finish gliding off-screen
    setTimeout(() => setStage('hidden'), 1750);
  };

  if (stage === 'hidden') return null;

  const isCut = stage === 'cutting' || stage === 'opening';
  const isOpening = stage === 'opening';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="inauguration-title"
      className="fixed inset-0 z-[9999] overflow-hidden select-none"
    >
      <style>{`
        @keyframes mqConfettiFall {
          0% { transform: translate3d(0, -10vh, 0) rotate(0deg); opacity: 1; }
          85% { opacity: 1; }
          100% { transform: translate3d(var(--drift), 105vh, 0) rotate(540deg); opacity: 0; }
        }
        @keyframes mqRibbonShimmer {
          0% { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }
        @keyframes mqScissorsSnip {
          0% { transform: scale(1) rotate(-18deg); }
          45% { transform: scale(1.22) rotate(10deg); }
          100% { transform: scale(0.95) rotate(-12deg); opacity: 0; }
        }
        .mq-curtain-pleats {
          background-image: repeating-linear-gradient(
            90deg,
            rgba(255, 255, 255, 0.045) 0px,
            rgba(255, 255, 255, 0.045) 14px,
            rgba(0, 0, 0, 0.22) 28px,
            rgba(255, 255, 255, 0.02) 44px
          );
        }
        .mq-satin-ribbon {
          background: linear-gradient(
            180deg,
            #76c93a 0%,
            #5fa829 45%,
            #427a18 55%,
            #5fa829 100%
          );
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.35);
        }
      `}</style>

      {/* ── LEFT ROYAL NAVY CURTAIN ─────────────────────────────────────── */}
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 w-1/2 h-full bg-gradient-to-r from-[#06162C] via-[#0B2545] to-[#11345E] mq-curtain-pleats border-r-2 border-[#E5B83B]/60 shadow-[12px_0_40px_rgba(0,0,0,0.6)] transition-transform duration-[1250ms] ease-[cubic-bezier(0.76,0,0.24,1)]"
        style={{ transform: isOpening ? 'translate3d(-105%, 0, 0)' : 'translate3d(0, 0, 0)' }}
      >
        <div className="absolute inset-y-0 right-0 w-1.5 bg-gradient-to-b from-[#F4D373] via-[#5FA829] to-[#F4D373] opacity-80" />
      </div>

      {/* ── RIGHT ROYAL NAVY CURTAIN ────────────────────────────────────── */}
      <div
        aria-hidden="true"
        className="fixed top-0 right-0 w-1/2 h-full bg-gradient-to-l from-[#06162C] via-[#0B2545] to-[#11345E] mq-curtain-pleats border-l-2 border-[#E5B83B]/60 shadow-[-12px_0_40px_rgba(0,0,0,0.6)] transition-transform duration-[1250ms] ease-[cubic-bezier(0.76,0,0.24,1)]"
        style={{ transform: isOpening ? 'translate3d(105%, 0, 0)' : 'translate3d(0, 0, 0)' }}
      >
        <div className="absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-[#F4D373] via-[#5FA829] to-[#F4D373] opacity-80" />
      </div>

      {/* ── TOP VALANCE / SKIP BUTTON ───────────────────────────────────── */}
      <button
        type="button"
        onClick={handleSkip}
        className={`fixed top-5 right-5 z-40 px-4 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white/80 hover:text-white text-xs font-semibold backdrop-blur-sm border border-white/15 transition-opacity duration-300 cursor-pointer ${
          isOpening ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      >
        Skip →
      </button>

      {/* ── CEREMONIAL STAGE CONTENT (CENTERED OVER CURTAINS) ───────────── */}
      <div
        className={`relative z-20 w-full h-full flex flex-col items-center justify-center px-6 text-center transition-all duration-500 ${
          isOpening ? 'opacity-0 scale-95 pointer-events-none' : 'opacity-100 scale-100'
        }`}
      >
        {/* Top Crest: Logo + Ceremony Heading */}
        <div className="max-w-2xl mx-auto mb-10 sm:mb-12 flex flex-col items-center">
          <div className="relative mb-5">
            <div className="absolute -inset-3 rounded-full bg-[#5FA829]/30 blur-xl animate-pulse" />
            <img
              src="/brand-logo-small.webp"
              alt="MilQuuFresh"
              className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-white p-1 shadow-[0_12px_36px_rgba(0,0,0,0.45)] border-2 border-[#F4D373]/80"
            />
          </div>

          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 border border-[#F4D373]/40 text-[#F6DC8C] text-[11px] sm:text-xs font-bold uppercase tracking-[0.22em] mb-4 backdrop-blur-sm">
            <Sparkles size={13} className="text-[#8CD651]" />
            Grand Inauguration · 1 January 2027
          </span>

          <h2
            id="inauguration-title"
            className="text-3xl sm:text-5xl md:text-6xl font-serif font-bold text-white tracking-tight leading-[1.08] drop-shadow-[0_6px_20px_rgba(0,0,0,0.45)]"
          >
            Welcome to{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#8CD651] via-[#D8F9B8] to-[#F4D373]">
              MilQuuFresh
            </span>
          </h2>

          <p className="mt-3 sm:mt-4 text-sm sm:text-base md:text-lg text-slate-200/90 max-w-xl font-sans leading-relaxed">
            Navi Mumbai&apos;s Pure 4:00 AM – 7:00 AM Farm-Fresh Milk &amp; Dairy Delivery Platform Is Officially Opening Its Doors.
          </p>
        </div>

        {/* ── HORIZONTAL CEREMONIAL SATIN RIBBON + SCISSORS BUTTON ──────── */}
        <div className="relative w-screen max-w-none flex items-center justify-center my-2">
          {/* Left Ribbon Half */}
          <div
            aria-hidden="true"
            className="h-10 sm:h-12 w-1/2 mq-satin-ribbon border-y border-[#F4D373]/70 origin-left transition-all duration-500 ease-in"
            style={{
              transform: isCut
                ? 'translate3d(-12%, 42px, 0) rotate(-14deg)'
                : 'translate3d(0, 0, 0) rotate(0deg)',
              opacity: isCut ? 0 : 1,
            }}
          />
          {/* Right Ribbon Half */}
          <div
            aria-hidden="true"
            className="h-10 sm:h-12 w-1/2 mq-satin-ribbon border-y border-[#F4D373]/70 origin-right transition-all duration-500 ease-in"
            style={{
              transform: isCut
                ? 'translate3d(12%, 42px, 0) rotate(14deg)'
                : 'translate3d(0, 0, 0) rotate(0deg)',
              opacity: isCut ? 0 : 1,
            }}
          />

          {/* Center Cut-the-Ribbon Interactive Medallion */}
          <button
            type="button"
            onClick={handleCutRibbon}
            className="absolute z-30 group flex items-center gap-3 px-7 sm:px-9 py-4 sm:py-4.5 rounded-full bg-gradient-to-r from-[#F4D373] via-[#FCE69E] to-[#E5B83B] text-[#0B2545] font-sans font-extrabold text-sm sm:text-base uppercase tracking-wider shadow-[0_14px_40px_rgba(244,211,115,0.45)] hover:shadow-[0_16px_50px_rgba(140,214,81,0.55)] hover:scale-105 active:scale-95 transition-all duration-300 border-2 border-white cursor-pointer"
          >
            <span
              className="w-9 h-9 rounded-full bg-[#0B2545] text-[#8CD651] flex items-center justify-center shadow-inner"
              style={isCut ? { animation: 'mqScissorsSnip 0.35s ease-out forwards' } : undefined}
            >
              <Scissors size={18} className="group-hover:rotate-12 transition-transform" />
            </span>
            <span>{isCut ? 'Opening Doors…' : 'Cut the Ribbon & Enter'}</span>
          </button>
        </div>

        {/* Bottom Founder Dedication */}
        <div className="mt-10 sm:mt-12 space-y-1.5 text-center">
          <p className="text-xs sm:text-sm font-semibold text-[#A8EE72] tracking-wide">
            Panvel · New Panvel · Karanjade · Kharghar · Kamothe · Taloja · CBD Belapur · Nerul
          </p>
          <p className="text-xs text-slate-300/80 font-sans">
            Founded by <span className="text-white font-semibold">Sudarshan Aher</span> · FSSAI Reg. 21526024002768
          </p>
        </div>
      </div>

      {/* ── CELEBRATORY CONFETTI BURST (TRIGGERS ON RIBBON CUT) ─────────── */}
      {isCut && (
        <div aria-hidden="true" className="fixed inset-0 z-50 pointer-events-none overflow-hidden">
          {CONFETTI.map((c) => (
            <span
              key={c.id}
              style={{
                position: 'absolute',
                top: '-12px',
                left: c.left,
                width: `${c.size}px`,
                height: `${c.size * 1.6}px`,
                backgroundColor: c.color,
                borderRadius: '2px',
                '--drift': c.drift,
                transform: `rotate(${c.rot})`,
                animation: `mqConfettiFall ${c.duration} cubic-bezier(0.2, 0.7, 0.3, 1) ${c.delay} forwards`,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default LaunchWelcomeModal;
