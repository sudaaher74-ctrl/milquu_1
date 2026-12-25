import { motion } from 'framer-motion';
import { ShieldCheck, Clock, Snowflake, Award } from 'lucide-react';
import { Link } from 'react-router-dom';

const highlights = [
  {
    image: '/img/banners/morning.webp',
    badge: '4:00 AM – 7:00 AM IST',
    title: 'Silent Morning Doorstep Drop',
    caption: 'Placed neatly outside your door before you wake up — zero delivery fees, no minimum order.',
  },
  {
    image: '/img/custom/hero_milk_bottle.webp',
    badge: 'Lab Tested · Pure',
    title: 'Farm-Direct & Chemical-Free',
    caption: 'Sourced fresh from trusted partner farms, chilled immediately, and delivered with 0% GST.',
  },
  {
    image: '/img/banners/ghee.webp',
    badge: 'Small-Batch Craft',
    title: 'Traditional Bilona & Fresh Dairy',
    caption: 'Pure Cow Milk, A2 Gir Cow Milk, Buffalo Milk, Bilona Ghee, Dahi, Lassi, and Paneer.',
  },
];

const TrustShowcase = () => {
  return (
    <section className="py-20 lg:py-28 bg-gradient-to-b from-[#FDFBF7] to-white relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-6 lg:px-12 relative z-10">
        <div className="text-center max-w-3xl mx-auto mb-14">
          <span className="text-milquu-gold font-bold tracking-widest text-xs uppercase mb-3 block">
            Trusted Across Navi Mumbai
          </span>
          <h2 className="text-3xl md:text-5xl font-serif font-bold text-gray-900 mb-4 tracking-tight">
            From Farm to Your Doorstep{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-milquu-blue to-indigo-600 italic">
              Before 7 AM
            </span>
          </h2>
          <p className="text-gray-600 font-sans text-base">
            Serving families in New Panvel, Panvel, Karanjade, Kharghar, CBD Belapur, and Nerul with verified purity and flexible subscriptions.
          </p>
        </div>

        {/* Visual Showcase Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
          {highlights.map((item, idx) => (
            <motion.div
              key={item.title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: idx * 0.1 }}
              className="bg-white rounded-3xl overflow-hidden border border-gray-100 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col"
            >
              <div className="h-56 w-full overflow-hidden relative bg-gray-50">
                <img
                  src={item.image}
                  alt={item.title}
                  loading="lazy"
                  className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                />
                <span className="absolute top-4 left-4 bg-white/95 backdrop-blur-sm text-milquu-dark text-[11px] font-bold px-3 py-1 rounded-full shadow-sm">
                  {item.badge}
                </span>
              </div>
              <div className="p-6 flex-1 flex flex-col">
                <h3 className="text-xl font-serif font-bold text-gray-900 mb-2">{item.title}</h3>
                <p className="text-sm text-gray-600 font-sans leading-relaxed">{item.caption}</p>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Verified Trust Strip */}
        <div className="bg-milquu-dark text-white rounded-3xl p-6 md:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 w-full md:w-auto flex-1">
            <div className="flex items-center gap-3">
              <ShieldCheck className="text-milquu-gold shrink-0" size={22} />
              <div>
                <p className="text-xs font-bold text-white">FSSAI Registered</p>
                <p className="text-[11px] text-gray-300">21526024002768</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Clock className="text-milquu-gold shrink-0" size={22} />
              <div>
                <p className="text-xs font-bold text-white">9:00 PM IST Cut-off</p>
                <p className="text-[11px] text-gray-300">Pause or skip anytime</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Snowflake className="text-milquu-gold shrink-0" size={22} />
              <div>
                <p className="text-xs font-bold text-white">Strict Cold Chain</p>
                <p className="text-[11px] text-gray-300">Zero preservatives</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Award className="text-milquu-gold shrink-0" size={22} />
              <div>
                <p className="text-xs font-bold text-white">₹0 Delivery · 0% GST</p>
                <p className="text-[11px] text-gray-300">UPI, Card, COD & Wallet</p>
              </div>
            </div>
          </div>

          <Link
            to="/products"
            className="bg-milquu-gold hover:bg-yellow-500 text-milquu-dark font-bold text-sm px-6 py-3 rounded-full transition-colors whitespace-nowrap shadow-md"
          >
            Order Fresh Dairy &rarr;
          </Link>
        </div>

        {/* Helpful Guides & Comparisons */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-gray-500 font-sans">
          <span className="font-semibold text-gray-700">Guides:</span>
          <Link to="/blog/benefits-of-farm-fresh-milk" className="hover:text-milquu-blue underline-offset-2 hover:underline">Benefits of Farm-Fresh Milk</Link>
          <Link to="/blog/cow-vs-buffalo-milk" className="hover:text-milquu-blue underline-offset-2 hover:underline">Cow Milk vs Buffalo Milk</Link>
          <Link to="/blog/why-fresh-dairy-matters" className="hover:text-milquu-blue underline-offset-2 hover:underline">Why Fresh Dairy Matters</Link>
          <Link to="/a2-cow-milk-vs-regular-cow-milk-navi-mumbai" className="hover:text-milquu-blue underline-offset-2 hover:underline">A2 vs Regular Cow Milk</Link>
          <Link to="/raw-farm-milk-vs-packet-milk" className="hover:text-milquu-blue underline-offset-2 hover:underline">Farm Milk vs Packet Milk</Link>
        </div>
      </div>
    </section>
  );
};

export default TrustShowcase;
