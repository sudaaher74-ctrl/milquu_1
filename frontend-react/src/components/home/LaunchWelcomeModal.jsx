import { useEffect, useState } from 'react';
import { Scissors, Sparkles } from 'lucide-react';

const STORAGE_KEY = 'milquu_inauguration_seen_v2';

// Deterministic celebratory confetti pieces
const CONFETTI = Array.from({ length: 48 }, (_, i) => {
  const colors = ['#5FA829', '#8CD651', '#F4C95D', '#FFFFFF', '#E5B83B', '#A8EE72'];
  const left = ((i * 37) % 96) + 2;
  const delay = ((i * 73) % 30) / 100;
  const duration = 1.4 + ((i * 29) % 10) / 10;
  const size = 6 + (i % 6);
  const drift = ((i % 2 === 0 ? 1 : -1) * (25 + ((i * 17) % 75)));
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
    setTimeout(() => setStage('opening'), 360);
    setTimeout(() => setStage('hidden'), 1750);
  };

  if (stage === 'hidden') return null;

  const isCut = stage === 'cutting' || stage === 'opening';
  const isOpening = stage === 'opening';

  // Fully opaque deep royal navy velvet curtains with vertical folds + center spotlight
  const curtainStyleLeft = {
    backgroundColor: '#071A33',
    backgroundImage: `
      radial-gradient(ellipse at 100% 42%, rgba(25, 76, 138, 0.45) 0%, rgba(7, 26, 51, 0) 68%),
      repeating-linear-gradient(
        90deg,
        #071A33 0px,
        #0E2D54 18px,
        #051226 38px,
        #0B2545 58px,
        #071A33 76px
      )
    `,
    transform: isOpening ? 'translate3d(-105%, 0, 0)' : 'translate3d(0, 0, 0)',
  };

  const curtainStyleRight = {
    backgroundColor: '#071A33',
    backgroundImage: `
      radial-gradient(ellipse at 0% 42%, rgba(25, 76, 138, 0.45) 0%, rgba(7, 26, 51, 0) 68%),
      repeating-linear-gradient(
        90deg,
        #071A33 0px,
        #0B2545 18px,
        #051226 38px,
        #0E2D54 58px,
        #071A33 76px
      )
    `,
    transform: isOpening ? 'translate3d(105%, 0, 0)' : 'translate3d(0, 0, 0)',
  };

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
        @keyframes mqScissorsSnip {
          0% { transform: scale(1) rotate(-18deg); }
          45% { transform: scale(1.25) rotate(12deg); }
          100% { transform: scale(0.95) rotate(-10deg); opacity: 0; }
        }
        .mq-satin-ribbon {
          background: linear-gradient(
            180deg,
            #7BD43C 0%,
            #5FA829 38%,
            #3C7314 55%,
            #559B22 82%,
            #74C738 100%
          );
          box-shadow: 0 14px 36px rgba(0, 0, 0, 0.55), inset 0 1px 1px rgba(255, 255, 255, 0.45), inset 0 -1px 1px rgba(0, 0, 0, 0.3);
        }
      `}</style>

      {/* ── LEFT OPAQUE ROYAL NAVY VELVET CURTAIN ───────────────────────── */}
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 w-1/2 h-full border-r border-[#F4D373]/70 shadow-[16px_0_48px_rgba(0,0,0,0.7)] transition-transform duration-[1250ms] ease-[cubic-bezier(0.76,0,0.24,1)]"
        style={curtainStyleLeft}
      >
        <div className="absolute inset-y-0 right-0 w-2 bg-gradient-to-b from-[#F4D373] via-[#D4AF37] to-[#F4D373] opacity-90" />
      </div>

      {/* ── RIGHT OPAQUE ROYAL NAVY VELVET CURTAIN ──────────────────────── */}
      <div
        aria-hidden="true"
        className="fixed top-0 right-0 w-1/2 h-full border-l border-[#F4D373]/70 shadow-[-16px_0_48px_rgba(0,0,0,0.7)] transition-transform duration-[1250ms] ease-[cubic-bezier(0.76,0,0.24,1)]"
        style={curtainStyleRight}
      >
        <div className="absolute inset-y-0 left-0 w-2 bg-gradient-to-b from-[#F4D373] via-[#D4AF37] to-[#F4D373] opacity-90" />
      </div>

      {/* ── TOP GOLD STAGE TRIM ─────────────────────────────────────────── */}
      <div
        aria-hidden="true"
        className={`fixed top-0 left-0 right-0 h-1.5 z-30 bg-gradient-to-r from-[#0B2545] via-[#F4D373] to-[#0B2545] transition-opacity duration-500 ${
          isOpening ? 'opacity-0' : 'opacity-100'
        }`}
      />

      {/* ── SKIP BUTTON ─────────────────────────────────────────────────── */}
      <button
        type="button"
        onClick={handleSkip}
        className={`fixed top-6 right-6 z-40 px-4 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white/80 hover:text-white text-xs font-semibold backdrop-blur-sm border border-white/20 transition-opacity duration-300 cursor-pointer ${
          isOpening ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      >
        Skip →
      </button>

      {/* ── CEREMONIAL STAGE CONTENT ────────────────────────────────────── */}
      <div
        className={`relative z-20 w-full h-full flex flex-col items-center justify-center px-6 text-center transition-all duration-500 ${
          isOpening ? 'opacity-0 scale-95 pointer-events-none' : 'opacity-100 scale-100'
        }`}
      >
        {/* Top Crest: Logo + Ceremony Heading */}
        <div className="max-w-2xl mx-auto mb-9 sm:mb-11 flex flex-col items-center">
          <div className="relative mb-5">
            <div className="absolute -inset-4 rounded-full bg-[#5FA829]/30 blur-2xl animate-pulse" />
            <img
              src="/brand-logo-small.webp"
              alt="MilQuuFresh"
              className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-white p-1.5 shadow-[0_14px_40px_rgba(0,0,0,0.55)] border-[3px] border-[#F4D373]"
            />
          </div>

          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#0B2545]/80 border border-[#F4D373]/50 text-[#F8DF95] text-[11px] sm:text-xs font-bold uppercase tracking-[0.24em] mb-4 shadow-lg">
            <Sparkles size={13} className="text-[#8CD651]" />
            Grand Inauguration · January 2027
          </span>

          <h2
            id="inauguration-title"
            className="text-4xl sm:text-5xl md:text-6xl font-serif font-bold text-white tracking-tight leading-[1.08] drop-shadow-[0_6px_24px_rgba(0,0,0,0.55)]"
          >
            Welcome to{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#8CD651] via-[#D8F9B8] to-[#F4D373]">
              MilQuuFresh
            </span>
          </h2>

          <p className="mt-3.5 text-sm sm:text-base md:text-lg text-slate-200 max-w-xl font-sans leading-relaxed">
            Navi Mumbai&apos;s Pure 4:00 AM – 7:00 AM Farm-Fresh Milk &amp; Dairy Delivery Platform Is Officially Opening Its Doors.
          </p>
        </div>

        {/* ── HORIZONTAL CEREMONIAL SATIN RIBBON + SCISSORS MEDALLION ───── */}
        <div className="relative w-screen max-w-none flex items-center justify-center my-3">
          {/* Left Ribbon Half */}
          <div
            aria-hidden="true"
            className="h-11 sm:h-14 w-1/2 mq-satin-ribbon border-y-2 border-[#F4D373]/80 origin-left transition-all duration-500 ease-in"
            style={{
              transform: isCut
                ? 'translate3d(-12%, 48px, 0) rotate(-14deg)'
                : 'translate3d(0, 0, 0) rotate(0deg)',
              opacity: isCut ? 0 : 1,
            }}
          />
          {/* Right Ribbon Half */}
          <div
            aria-hidden="true"
            className="h-11 sm:h-14 w-1/2 mq-satin-ribbon border-y-2 border-[#F4D373]/80 origin-right transition-all duration-500 ease-in"
            style={{
              transform: isCut
                ? 'translate3d(12%, 48px, 0) rotate(14deg)'
                : 'translate3d(0, 0, 0) rotate(0deg)',
              opacity: isCut ? 0 : 1,
            }}
          />

          {/* Center Cut-the-Ribbon Interactive Medallion */}
          <button
            type="button"
            onClick={handleCutRibbon}
            className="absolute z-30 group flex items-center gap-3.5 px-8 sm:px-10 py-4 sm:py-5 rounded-full bg-gradient-to-r from-[#E5B83B] via-[#FCE69E] to-[#E5B83B] text-[#071A33] font-sans font-extrabold text-sm sm:text-base uppercase tracking-wider shadow-[0_16px_45px_rgba(0,0,0,0.55),0_0_30px_rgba(244,211,115,0.4)] hover:scale-105 active:scale-95 transition-all duration-300 border-2 border-white cursor-pointer"
          >
            <span
              className="w-10 h-10 rounded-full bg-[#071A33] text-[#8CD651] flex items-center justify-center shadow-inner"
              style={isCut ? { animation: 'mqScissorsSnip 0.35s ease-out forwards' } : undefined}
            >
              <Scissors size={19} className="group-hover:rotate-12 transition-transform" />
            </span>
            <span>{isCut ? 'Opening Doors…' : 'Cut the Ribbon & Enter'}</span>
          </button>
        </div>

        {/* Bottom Dedication */}
        <div className="mt-10 sm:mt-12 space-y-2 text-center">
          <p className="text-xs sm:text-sm font-semibold text-[#A8EE72] tracking-wide">
            Panvel · New Panvel · Karanjade · Kharghar · Kamothe · Taloja · CBD Belapur · Nerul
          </p>
          <p className="text-xs text-slate-300 font-sans">
            Founded by <span className="text-white font-semibold">Sudarshan Aher</span> · FSSAI Reg. 21526024002768
          </p>
        </div>
      </div>

      {/* ── CELEBRATORY CONFETTI BURST ──────────────────────────────────── */}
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
