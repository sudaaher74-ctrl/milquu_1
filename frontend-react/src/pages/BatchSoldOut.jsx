import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Droplets,
  Sprout,
  ShieldCheck,
  Sunrise,
  FlaskConical,
  MapPin,
  User,
  ChevronsRight
} from 'lucide-react';
import api from '../utils/api';
import toast from '../utils/toast';
import { priceOf } from '../data/prices';

const NEXT_BATCH_PRODUCTS = [
  {
    name: 'Cow Milk (Pouch)',
    size: '1 Litre',
    price: `₹${priceOf('cow-milk-pouch')}`,
    image: '/img/products/cowmilk.webp'
  },
  {
    name: 'A2 Cow Milk',
    size: '1 Litre',
    price: `₹${priceOf('farm-fresh-cow-milk')}`,
    image: '/img/products/A2milk.webp'
  },
  {
    name: 'Buffalo Milk',
    size: '1 Litre',
    price: `₹${priceOf('pure-buffalo-milk')}`,
    image: '/img/products/buffalomilk.webp'
  },
  {
    name: 'A2 Cow Ghee',
    size: '1 kg',
    price: `₹${priceOf('desi-cow-ghee')}`,
    image: '/img/products/A2ghee.webp'
  }
];

const LEFT_BADGES = [
  { label: '100% Pure', icon: Droplets },
  { label: 'Farm Direct', icon: Sprout },
  { label: 'No Preservatives', icon: ShieldCheck }
];

const RIGHT_BADGES = [
  { label: 'Morning Fresh', icon: Sunrise },
  { label: 'Lab Tested', icon: FlaskConical },
  { label: 'Mumbai & Navi Mumbai', icon: MapPin }
];

const BatchSoldOut = ({ onExploreSite, asModal = false }) => {
  const [phone, setPhone] = useState('');
  const [selectedProduct, setSelectedProduct] = useState('Cow Milk (Pouch)');
  const [cardStartIndex, setCardStartIndex] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submittedMessage, setSubmittedMessage] = useState('');

  useEffect(() => {
    if (!asModal) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [asModal]);

  const visibleProducts = [
    NEXT_BATCH_PRODUCTS[cardStartIndex % NEXT_BATCH_PRODUCTS.length],
    NEXT_BATCH_PRODUCTS[(cardStartIndex + 1) % NEXT_BATCH_PRODUCTS.length]
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleaned = phone.replace(/\D/g, '');
    if (!/^[6-9]\d{9}$/.test(cleaned)) {
      toast.error('Please enter a valid 10-digit mobile number.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/api/waitlist/join', {
        phone: cleaned,
        productPreference: selectedProduct
      });
      setSubmittedMessage(
        res.data?.message ||
          'You are on the priority waitlist! We will inform you as soon as fresh milk is available.'
      );
      setPhone('');
      toast.success('Added to priority waitlist!');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not join waitlist. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role={asModal ? 'dialog' : undefined}
      aria-modal={asModal ? 'true' : undefined}
      aria-label={asModal ? 'Priority Milk Waitlist' : undefined}
      className={
        asModal
          ? 'fixed inset-0 z-[9999] w-full h-full overflow-y-auto overflow-x-hidden bg-[#F8FBF6] text-[#0F2744] font-sans flex flex-col'
          : 'min-h-screen w-full relative overflow-hidden bg-[#F8FBF6] text-[#0F2744] font-sans flex flex-col'
      }
    >
      {/* Two-tone Split Background (Desktop: 66% milk-white / 34% Deep Logo Navy) */}
      <div
        aria-hidden="true"
        className="hidden lg:block fixed top-0 right-0 bottom-0 w-[34%] bg-[#0B2545] pointer-events-none z-0"
      />

      {/* Minimal Top Header */}
      <header className="relative z-10 w-full max-w-7xl mx-auto px-6 sm:px-10 py-6 flex items-center justify-between">
        <div className="flex items-center gap-12">
          <div className="text-2xl font-extrabold tracking-tight text-[#0B2545] flex items-center">
            MilQuuFresh<span className="text-[#5FA829] ml-0.5">.</span>
          </div>
          <nav className="hidden md:flex items-center gap-8 text-xs font-medium text-slate-600">
            <span>Fresh Dairy</span>
            <span>Farm Direct</span>
            <span>Morning Delivery</span>
            <a href="tel:+918767067884" className="hover:text-[#0B2545] transition-colors">
              +91 87670 67884
            </a>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {onExploreSite && (
            <button
              type="button"
              onClick={onExploreSite}
              className="px-4 py-2 rounded-full bg-white text-[#0B2545] text-xs font-bold shadow-sm border border-[#0B2545]/10 hover:bg-[#EDF7E5] transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <span>Explore Website</span>
              <ArrowRight size={13} className="text-[#5FA829]" />
            </button>
          )}
          <span className="hidden sm:inline-flex px-3.5 py-1.5 rounded-full bg-[#5FA829] text-white text-xs font-bold shadow-2xs">
            Waitlist Open
          </span>
          <Link
            to="/login"
            title="Admin / Member Login"
            className="w-10 h-10 rounded-full bg-white shadow-sm flex items-center justify-center text-[#0B2545] hover:scale-105 transition-transform"
          >
            <User size={18} />
          </Link>
        </div>
      </header>

      {/* Main Split Content */}
      <div className="relative z-10 flex-1 w-full max-w-7xl mx-auto px-6 sm:px-10 py-6 lg:py-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        {/* Left Column: Hero Copy + Waitlist Form + Mini Cards */}
        <div className="lg:col-span-5 space-y-6">
          <div>
            <div className="inline-flex items-center gap-2 mb-3 px-3.5 py-1.5 rounded-full bg-white/95 border border-[#0B2545]/10 shadow-2xs text-[11px] font-bold text-[#0B2545]">
              <span className="w-2 h-2 rounded-full bg-[#5FA829] animate-pulse" />
              <span>Navi Mumbai &amp; Mumbai&apos;s Most In-Demand Fresh Milk</span>
            </div>
            <h2 className="text-5xl sm:text-6xl font-black tracking-tight text-[#0B2545] leading-[1.04]">
              Batch is
              <br />
              Sold Out
            </h2>
            <div className="inline-flex items-center gap-2 mt-4 px-3.5 py-1.5 rounded-full bg-[#EDF7E5] border border-[#5FA829]/30 text-[#2E5E0E] text-xs font-bold">
              Every Fresh Batch Sells Out in 10–15 Minutes
            </div>
          </div>

          <p className="text-sm sm:text-[15px] text-stone-600 leading-relaxed max-w-md">
            Because we deliver 100% pure, limited farm-direct batches across <strong className="text-[#181818]">Navi Mumbai &amp; Mumbai</strong>, our entire stock sells out within <strong className="text-[#181818]">10 to 15 minutes</strong> of opening. Join our priority waitlist now—we&apos;ll alert you first before the next batch drops.
          </p>

          {/* High-Demand Proof Strip */}
          <div className="grid grid-cols-3 gap-2.5 max-w-md">
            <div className="bg-white/85 rounded-2xl px-3.5 py-2.5 border border-black/5 shadow-2xs">
              <div className="text-base font-black text-[#181818] tabular-nums">10–15m</div>
              <div className="text-[10px] font-medium text-stone-500 leading-tight mt-0.5">Avg. batch sell-out time</div>
            </div>
            <div className="bg-white/85 rounded-2xl px-3.5 py-2.5 border border-black/5 shadow-2xs">
              <div className="text-base font-black text-[#181818]">#1 Choice</div>
              <div className="text-[10px] font-medium text-stone-500 leading-tight mt-0.5">Mumbai &amp; Navi Mumbai</div>
            </div>
            <div className="bg-white/85 rounded-2xl px-3.5 py-2.5 border border-black/5 shadow-2xs">
              <div className="text-base font-black text-emerald-700">100%</div>
              <div className="text-[10px] font-medium text-stone-500 leading-tight mt-0.5">Limited pure farm slots</div>
            </div>
          </div>

          {/* Waitlist Action Row */}
          {submittedMessage ? (
            <div className="bg-white rounded-3xl p-5 shadow-md border border-emerald-100 max-w-md space-y-2">
              <div className="flex items-center gap-2 text-emerald-700 font-semibold text-sm">
                <CheckCircle2 size={18} />
                <span>You&apos;re on the Priority Waitlist!</span>
              </div>
              <p className="text-xs text-stone-600 leading-relaxed">{submittedMessage}</p>
              <button
                type="button"
                onClick={() => setSubmittedMessage('')}
                className="text-xs font-semibold text-[#181818] underline pt-1 cursor-pointer"
              >
                Add another number
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 max-w-lg">
              <div className="flex-1 flex items-center bg-white rounded-full px-4 py-3 shadow-md border border-black/5 focus-within:ring-2 focus-within:ring-[#181818]/15">
                <span className="text-xs font-bold text-stone-500 pr-2.5 border-r border-stone-200">
                  +91
                </span>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="Enter your mobile number"
                  aria-label="10-digit mobile number"
                  required
                  className="bg-transparent border-none outline-none pl-3 text-sm text-[#181818] placeholder:text-stone-400 w-full font-medium"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3.5 rounded-full bg-[#0B2545] text-white text-xs sm:text-sm font-semibold hover:bg-[#5FA829] transition-colors shadow-lg flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                <span>{submitting ? 'Saving...' : 'Notify Me'}</span>
                <ArrowRight size={15} />
              </button>
            </form>
          )}

          {onExploreSite && (
            <div className="pt-1">
              <button
                type="button"
                onClick={onExploreSite}
                className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#181818] hover:underline cursor-pointer"
              >
                <span>Or explore our full website &amp; dairy catalog</span>
                <ArrowRight size={14} />
              </button>
            </div>
          )}

          {/* Mini Product Preview Cards (Matching Reference) */}
          <div className="pt-4">
            <div className="text-xs font-bold text-[#181818] mb-3">
              Next Fresh Batch : <span className="font-normal text-stone-500">(tap to select preference)</span>
            </div>
            <div className="flex items-center gap-3.5">
              {visibleProducts.map((p) => {
                const active = selectedProduct === p.name;
                return (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => setSelectedProduct(p.name)}
                    className={`flex-1 min-w-[140px] bg-white rounded-2xl p-3.5 shadow-md text-left flex items-center gap-3 transition-all cursor-pointer border ${
                      active ? 'border-[#0B2545] ring-2 ring-[#5FA829]' : 'border-black/5 hover:border-black/15'
                    }`}
                  >
                    <img
                      src={p.image}
                      alt={p.name}
                      className="w-11 h-14 object-contain shrink-0"
                    />
                    <div className="min-w-0">
                      <span className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#EDF7E5] text-[#2E5E0E] mb-1">
                        {active ? 'Selected' : 'Waitlist'}
                      </span>
                      <div className="text-xs font-bold text-[#181818] truncate">{p.name}</div>
                      <div className="text-[11px] text-stone-400">{p.size}</div>
                      <div className="text-sm font-extrabold text-[#181818] mt-0.5">{p.price}</div>
                    </div>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setCardStartIndex((i) => i + 1)}
                aria-label="More products"
                className="w-10 h-10 rounded-full bg-white shadow-md border border-black/5 flex items-center justify-center text-[#181818] hover:bg-stone-50 shrink-0 cursor-pointer"
              >
                <ChevronsRight size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Centerpiece Bottle Straddling Split + Floating Badges */}
        <div className="lg:col-span-7 relative flex flex-col sm:flex-row items-center justify-center gap-6 py-6 lg:py-0">
          {/* Mobile navy accent strip behind bottle */}
          <div
            aria-hidden="true"
            className="lg:hidden absolute inset-y-4 right-0 w-1/2 rounded-3xl bg-[#0B2545] -z-10"
          />

          {/* Left 3 Floating Badges */}
          <div className="flex sm:flex-col gap-4 sm:gap-7 z-10 order-2 sm:order-1">
            {LEFT_BADGES.map(({ label, icon: Icon }) => (
              <div key={label} className="flex items-center sm:justify-end gap-3">
                <span className="text-xs font-semibold text-[#0B2545] hidden sm:inline">{label}</span>
                <div className="w-11 h-11 rounded-full bg-white shadow-md flex items-center justify-center text-[#5FA829]">
                  <Icon size={18} strokeWidth={1.9} />
                </div>
              </div>
            ))}
          </div>

          {/* Centerpiece Milk Bottle with subtle botanical SVG doodles */}
          <div className="relative flex items-center justify-center z-10 order-1 sm:order-2 px-4">
            <svg
              aria-hidden="true"
              viewBox="0 0 260 360"
              className="absolute inset-0 w-full h-full pointer-events-none opacity-40"
              fill="none"
              stroke="#5FA829"
              strokeWidth="1.2"
              strokeLinecap="round"
            >
              <path d="M40 95 C25 80, 22 55, 36 42 M36 42 C46 54, 48 75, 40 95" />
              <path d="M220 110 C236 92, 240 68, 225 54 M225 54 C215 68, 212 88, 220 110" />
              <path d="M28 190 C14 178, 12 160, 24 148 M24 148 C34 158, 36 176, 28 190" />
              <path d="M232 225 C245 212, 246 192, 234 182" />
              <line x1="26" y1="240" x2="26" y2="295" strokeDasharray="4 5" />
              <line x1="234" y1="250" x2="234" y2="305" strokeDasharray="4 5" />
            </svg>

            <img
              src="/img/products/cowmilk.webp"
              alt="MilQuuFresh Farm Fresh Milk Bottle"
              className="w-52 sm:w-64 lg:w-72 h-auto object-contain drop-shadow-[0_24px_32px_rgba(0,0,0,0.28)] relative z-10"
            />
          </div>

          {/* Right 3 Floating Badges */}
          <div className="flex sm:flex-col gap-4 sm:gap-7 z-10 order-3">
            {RIGHT_BADGES.map(({ label, icon: Icon }) => (
              <div key={label} className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-white shadow-md flex items-center justify-center text-[#0B2545]">
                  <Icon size={18} strokeWidth={1.9} />
                </div>
                <span className="text-xs font-semibold text-white hidden sm:inline">{label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default BatchSoldOut;
