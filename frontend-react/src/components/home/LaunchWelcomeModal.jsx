import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Clock, ShieldCheck, Sparkles, Truck, X } from 'lucide-react';

const STORAGE_KEY = 'milquu_launch_welcome_seen_v1';
// First morning launch delivery: 1 January 2027, 04:00 AM IST
const LAUNCH_AT = new Date('2027-01-01T04:00:00+05:30').getTime();

const getRemaining = () => {
  const diff = LAUNCH_AT - Date.now();
  if (diff <= 0) return null;
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  const secs = Math.floor((diff % (1000 * 60)) / 1000);
  return { hours, mins, secs };
};

const pad = (n) => String(n).padStart(2, '0');

const LaunchWelcomeModal = () => {
  const [open, setOpen] = useState(false);
  const [remaining, setRemaining] = useState(null);

  useEffect(() => {
    // Never show to automated crawlers or if already dismissed in this session
    if (typeof window === 'undefined') return;
    if (/bot|crawl|spider|slurp|lighthouse|playwright/i.test(navigator.userAgent)) return;
    try {
      if (sessionStorage.getItem(STORAGE_KEY) === '1') return;
    } catch {
      // ignore storage errors
    }

    // Small delay so the hero paints first with zero LCP impact
    const timer = setTimeout(() => {
      setRemaining(getRemaining());
      setOpen(true);
    }, 350);

    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const tick = setInterval(() => setRemaining(getRemaining()), 1000);
    const onKey = (e) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKey);

    return () => {
      document.body.style.overflow = prevOverflow;
      clearInterval(tick);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const handleClose = () => {
    setOpen(false);
    try {
      sessionStorage.setItem(STORAGE_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  if (!open) return null;

  const isLive = !remaining;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="launch-welcome-title"
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 bg-[#0B2545]/70 backdrop-blur-md animate-[fadeIn_0.25s_ease-out]"
      onClick={handleClose}
    >
      <div
        className="relative w-full max-w-3xl rounded-[32px] overflow-hidden bg-[#F8FBF6] shadow-[0_28px_80px_rgba(6,22,44,0.45)] border border-white/25 grid grid-cols-1 md:grid-cols-12 max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close welcome message"
          className="absolute top-4 right-4 z-30 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[#0B2545] shadow-md flex items-center justify-center transition-transform hover:scale-105 cursor-pointer"
        >
          <X size={18} />
        </button>

        {/* Left Brand Showcase (Deep Logo Navy) */}
        <div className="md:col-span-5 relative bg-gradient-to-br from-[#0B2545] via-[#0F2F57] to-[#163F73] text-white p-6 sm:p-8 flex flex-col items-center justify-between text-center overflow-hidden">
          {/* Subtle Ambient Glows */}
          <div aria-hidden="true" className="absolute -top-12 -left-12 w-44 h-44 rounded-full bg-[#5FA829]/25 blur-3xl pointer-events-none" />
          <div aria-hidden="true" className="absolute -bottom-16 -right-12 w-48 h-48 rounded-full bg-[#8CD651]/20 blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col items-center">
            <img
              src="/brand-logo-small.webp"
              alt="MilQuuFresh"
              className="w-16 h-16 rounded-full shadow-lg border-2 border-white/20 mb-3 bg-white"
            />
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#5FA829]/20 border border-[#8CD651]/40 text-[#A8EE72] text-[11px] font-bold uppercase tracking-wider">
              <Sparkles size={12} /> {isLive ? 'Now Live' : 'Grand Launch · 1 Jan'}
            </span>
          </div>

          <div className="relative z-10 my-4 md:my-5 flex items-center justify-center">
            <img
              src="/images/hero/bottle-cow-hires.webp"
              alt="MilQuuFresh Farm Fresh Cow Milk 1 Litre Bottle"
              className="h-44 sm:h-52 md:h-60 w-auto object-contain drop-shadow-[0_18px_28px_rgba(0,0,0,0.4)]"
            />
          </div>

          <div className="relative z-10 w-full">
            {isLive ? (
              <div className="rounded-2xl bg-[#5FA829]/20 border border-[#8CD651]/35 px-3.5 py-2.5 text-xs font-bold text-[#D9F8BE]">
                First Morning Deliveries Are Officially Open!
              </div>
            ) : (
              <div className="rounded-2xl bg-white/10 backdrop-blur-sm border border-white/15 px-3.5 py-2.5">
                <p className="text-[10px] uppercase tracking-widest text-slate-300 font-semibold mb-1">
                  First 4 AM Delivery In
                </p>
                <div className="flex items-center justify-center gap-2 font-mono text-lg font-extrabold text-white tabular-nums">
                  <span>{pad(remaining.hours)}h</span>
                  <span className="text-[#8CD651]">:</span>
                  <span>{pad(remaining.mins)}m</span>
                  <span className="text-[#8CD651]">:</span>
                  <span>{pad(remaining.secs)}s</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Welcome Copy & Actions */}
        <div className="md:col-span-7 p-6 sm:p-8 md:p-9 flex flex-col justify-between bg-[#F8FBF6]">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EDF7E5] border border-[#5FA829]/25 text-[#2E5E0E] text-[11px] font-bold uppercase tracking-wider mb-3">
              <span className="w-2 h-2 rounded-full bg-[#5FA829] animate-pulse" />
              Welcome to MilQuuFresh
            </div>

            <h2
              id="launch-welcome-title"
              className="text-2xl sm:text-3xl font-serif font-bold text-[#0B2545] leading-tight mb-3"
            >
              We Are Launching Fresh Morning Milk Delivery in{' '}
              <span className="text-[#4C8B1E] italic">Navi Mumbai!</span>
            </h2>

            <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed mb-5">
              Start 2027 with pure, chilled, preservative-free cow milk, A2 Gir cow milk, buffalo milk, bilona desi ghee &amp; fresh dahi — delivered silently to your doorstep before breakfast.
            </p>

            {/* 3 Launch Highlights */}
            <div className="space-y-2.5 mb-6">
              <div className="flex items-center gap-3 bg-white rounded-2xl px-4 py-2.5 border border-gray-100 shadow-2xs">
                <Clock size={18} className="text-[#5FA829] shrink-0" />
                <span className="text-xs sm:text-sm font-semibold text-[#0F2744]">
                  4:00 AM – 7:00 AM IST Morning Doorstep Drop
                </span>
              </div>
              <div className="flex items-center gap-3 bg-white rounded-2xl px-4 py-2.5 border border-gray-100 shadow-2xs">
                <Truck size={18} className="text-[#5FA829] shrink-0" />
                <span className="text-xs sm:text-sm font-semibold text-[#0F2744]">
                  ₹0 Delivery Fee · 0% GST · Pause Anytime Before 9 PM
                </span>
              </div>
              <div className="flex items-center gap-3 bg-white rounded-2xl px-4 py-2.5 border border-gray-100 shadow-2xs">
                <ShieldCheck size={18} className="text-[#5FA829] shrink-0" />
                <span className="text-xs sm:text-sm font-semibold text-[#0F2744]">
                  FSSAI Registered (21526024002768) · 8 Navi Mumbai Areas
                </span>
              </div>
            </div>
          </div>

          <div>
            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <Link
                to="/subscribe"
                onClick={handleClose}
                className="flex-1 px-6 py-3.5 rounded-full bg-[#5FA829] hover:bg-[#4C8B1E] text-white font-bold text-sm shadow-[0_10px_24px_rgba(95,168,41,0.3)] transition-all hover:-translate-y-0.5 flex items-center justify-center gap-2"
              >
                <span>Start Subscription</span>
                <ArrowRight size={16} />
              </Link>
              <button
                type="button"
                onClick={handleClose}
                className="px-6 py-3.5 rounded-full bg-white hover:bg-[#EEF3F8] text-[#0B2545] border border-[#0B2545]/15 font-bold text-sm transition-colors cursor-pointer"
              >
                Explore Website
              </button>
            </div>

            <div className="mt-4 pt-3.5 border-t border-gray-200/70 flex items-center justify-between text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <CheckCircle2 size={13} className="text-[#5FA829]" />
                Orders &amp; Wallet Top-Ups Open Now
              </span>
              <span className="font-semibold text-[#0B2545]">— Sudarshan Aher, Founder</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LaunchWelcomeModal;
