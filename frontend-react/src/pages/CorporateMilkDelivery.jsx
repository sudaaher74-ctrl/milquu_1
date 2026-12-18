import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  FileText,
  MapPin,
  ShieldCheck,
  Sunrise
} from 'lucide-react';
import SEOHead from '../components/seo/SEOHead';
import api from '../utils/api';
import toast from '../utils/toast';

const CORRIDORS = [
  'CBD Belapur',
  'Vashi',
  'Airoli',
  'Kharghar',
  'Nerul',
  'Panvel',
  'Sanpada',
  'Turbhe & MIDC',
  'Mumbai (BKC / Lower Parel)'
];

const CorporateMilkDelivery = () => {
  const [companyName, setCompanyName] = useState('');
  const [area, setArea] = useState('CBD Belapur');
  const [dailyLitres, setDailyLitres] = useState('15 Litres / day');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedMsg, setSubmittedMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleaned = phone.replace(/\D/g, '');
    if (!/^[6-9]\d{9}$/.test(cleaned)) {
      toast.error('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!companyName.trim()) {
      toast.error('Please enter your company or office name.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/api/waitlist/join', {
        phone: cleaned,
        leadType: 'Corporate',
        companyName: companyName.trim(),
        area,
        dailyLitres,
        productPreference: `Corporate (${dailyLitres})`
      });
      setSubmittedMsg(
        res.data?.message ||
          'Your office is on our priority corporate waitlist! Our team will contact you as soon as bulk morning slots open.'
      );
      setPhone('');
      setCompanyName('');
      toast.success('Corporate office added to waitlist!');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not submit waitlist request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <SEOHead path="/corporate-milk-delivery-navi-mumbai" />

      <div className="min-h-screen w-full relative overflow-hidden bg-[#F4F3EC] text-[#181818] font-sans">
        {/* Two-tone Split Background */}
        <div
          aria-hidden="true"
          className="hidden lg:block fixed top-0 right-0 bottom-0 w-[34%] bg-[#F1CE6A] pointer-events-none z-0"
        />

        <main className="relative z-10 w-full max-w-7xl mx-auto px-6 sm:px-10 pt-28 pb-16 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Left Column: SEO Hero + Corporate Waitlist Form */}
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-black/5 shadow-2xs text-xs font-bold text-[#181818]">
              <Building2 size={14} />
              <span>Corporate Office &amp; Bulk Pantry Milk Supply — Navi Mumbai</span>
            </div>

            <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-[#181818] leading-[1.06]">
              Corporate Milk Delivery in Navi Mumbai
            </h1>

            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F1CE6A] text-[#181818] text-xs font-bold">
              High Demand &middot; Fresh Batches Sell Out in 10–15 Minutes
            </div>

            <p className="text-sm sm:text-base text-stone-600 leading-relaxed max-w-2xl">
              MilQuuFresh delivers farm-fresh, unadulterated Cow Milk and Buffalo Milk every morning
              to leading corporate offices, IT parks, and commercial towers across{' '}
              <strong className="text-[#181818]">
                CBD Belapur, Vashi, Airoli, Kharghar, Nerul, and Panvel
              </strong>
              . Because our daily farm supply is strictly limited for purity, all slots sell out
              rapidly—join our corporate priority waitlist below to reserve morning pantry delivery.
            </p>

            {/* Corporate Waitlist Card */}
            <div className="bg-white rounded-3xl border border-black/5 shadow-md p-6 sm:p-7 max-w-xl">
              {submittedMsg ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-emerald-700 font-semibold text-sm">
                    <CheckCircle2 size={18} />
                    <span>Corporate Office Registered on Priority Waitlist!</span>
                  </div>
                  <p className="text-xs text-stone-600 leading-relaxed">{submittedMsg}</p>
                  <button
                    type="button"
                    onClick={() => setSubmittedMsg('')}
                    className="text-xs font-semibold text-[#181818] underline pt-1 cursor-pointer"
                  >
                    Register another office
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-stone-600 mb-1.5">
                      Company / Office Name
                    </label>
                    <input
                      type="text"
                      required
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="e.g. Lakhani Centrium / Immunity Infracons"
                      className="w-full px-4 py-2.5 rounded-2xl bg-[#F6F5F3] border border-transparent focus:border-black/15 outline-none text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-stone-600 mb-1.5">
                        Office Area
                      </label>
                      <select
                        value={area}
                        onChange={(e) => setArea(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-2xl bg-[#F6F5F3] border border-transparent focus:border-black/15 outline-none text-sm cursor-pointer"
                      >
                        {CORRIDORS.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-stone-600 mb-1.5">
                        Daily Milk Requirement
                      </label>
                      <select
                        value={dailyLitres}
                        onChange={(e) => setDailyLitres(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-2xl bg-[#F6F5F3] border border-transparent focus:border-black/15 outline-none text-sm cursor-pointer"
                      >
                        <option value="5–10 Litres / day">5–10 Litres / day</option>
                        <option value="15–25 Litres / day">15–25 Litres / day</option>
                        <option value="30–50 Litres / day">30–50 Litres / day</option>
                        <option value="50+ Litres / day">50+ Litres / day</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3 pt-1">
                    <div className="flex-1 flex items-center bg-[#F6F5F3] rounded-full px-4 py-2.5 border border-transparent focus-within:border-black/15">
                      <span className="text-xs font-bold text-stone-500 pr-2.5 border-r border-stone-300">
                        +91
                      </span>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        placeholder="Office mobile / WhatsApp"
                        className="bg-transparent border-none outline-none pl-3 text-sm w-full font-medium"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-6 py-3 rounded-full bg-[#181818] text-white text-xs sm:text-sm font-semibold hover:bg-stone-800 transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-60"
                    >
                      <span>{submitting ? 'Saving...' : 'Join Office Waitlist'}</span>
                      <ArrowRight size={15} />
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Active Corporate Corridors */}
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500 mb-2.5">
                Active Corporate Delivery Corridors in Navi Mumbai &amp; Mumbai
              </h2>
              <div className="flex flex-wrap gap-2">
                {CORRIDORS.map((hub) => (
                  <span
                    key={hub}
                    className="px-3 py-1.5 rounded-full bg-white border border-black/5 text-xs font-medium text-[#181818]"
                  >
                    {hub}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Corporate Benefits */}
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-white rounded-3xl border border-black/5 shadow-lg p-6 space-y-5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#181818]">Why Corporate Pantries Choose MilQuuFresh</span>
                <img src="/img/products/cowmilk.webp" alt="MilQuuFresh Corporate Milk" className="w-12 h-12 object-contain" />
              </div>
              <div className="space-y-4 text-xs sm:text-sm">
                <div className="flex items-start gap-3">
                  <Sunrise size={18} className="text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-[#181818]">Early Morning 6 AM Pantry Drop</div>
                    <p className="text-stone-500 text-xs">Fresh milk delivered to your office reception or pantry before staff arrive.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <FileText size={18} className="text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-[#181818]">10 / 15 / 30-Day Corporate Khata Billing</div>
                    <p className="text-stone-500 text-xs">Consolidated periodic invoices with daily litre calendar tracking for finance teams.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <ShieldCheck size={18} className="text-emerald-700 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-[#181818]">100% Pure &amp; Lab-Tested Quality</div>
                    <p className="text-stone-500 text-xs">Zero adulteration or preservatives—ideal for daily office tea, coffee, and pantry use.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Clock size={18} className="text-stone-700 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-[#181818]">High-Demand Priority Allocation</div>
                    <p className="text-stone-500 text-xs">Waitlisted corporate offices receive first call whenever daily farm capacity expands.</p>
                  </div>
                </div>
              </div>
              <div className="pt-2 border-t border-black/5 flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-stone-500">
                  <MapPin size={14} /> Navi Mumbai &amp; Mumbai
                </span>
                <Link to="/milk-delivery-navi-mumbai" className="font-semibold text-[#181818] underline">
                  View all delivery areas &rarr;
                </Link>
              </div>
            </div>
          </div>
        </main>
      </div>
    </>
  );
};

export default CorporateMilkDelivery;
