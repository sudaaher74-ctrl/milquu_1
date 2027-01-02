import 'react';
import { Link } from 'react-router-dom';
import { MapPin, ArrowRight } from 'lucide-react';
import SEOHead from '../../components/seo/SEOHead';
import StickyMobileCTA from '../../components/seo/StickyMobileCTA';
import { milkPrice, packPrice, COW, A2, BUFFALO, GHEE, PANEER } from '../../data/prices';


const MilkDeliveryNaviMumbai = () => {


  const locations = [
    { name: 'Panvel', link: '/milk-delivery-panvel', desc: 'A2 Cow & Buffalo Milk' },
    { name: 'New Panvel', link: '/milk-delivery-new-panvel', desc: 'Free Daily Morning Delivery' },
    { name: 'Karanjade', link: '/milk-delivery-karanjade', desc: 'Quality-Checked Milk Delivery' },
    { name: 'Kharghar', link: '/organic-milk-kharghar', desc: 'Milk & Fresh Paneer' },
    { name: 'Belapur', link: '/fresh-cow-milk-belapur', desc: 'Fresh Cow Milk Delivery' },
    { name: 'Nerul', link: '/farm-fresh-milk-nerul', desc: 'Hassle-free Daily Subscriptions' },
    { name: 'Taloja', link: '/milk-delivery-taloja', desc: 'Phase 1 & 2 Morning Delivery' },
    { name: 'Kamothe', link: '/milk-delivery-kamothe', desc: 'All Sectors Daily Milk' }
  ];

  return (
    <div className="bg-white min-h-screen pb-16 md:pb-0">
      <SEOHead path="/milk-delivery-navi-mumbai" />

      <section className="bg-milquu-blue text-white py-24 px-4 relative">
        <div className="max-w-5xl mx-auto text-center relative z-10">
          <h1 className="text-4xl md:text-6xl font-bold font-serif mb-6 leading-tight">
            Farm-Fresh Milk Delivery <br className="hidden md:block"/> <span className="text-yellow-400">in Navi Mumbai</span>
          </h1>
          <p className="text-xl md:text-2xl opacity-90 mb-10 max-w-3xl mx-auto font-light">
            Pure Cow Milk, A2 Gir cow milk, and buffalo milk delivered in returnable glass bottles before 7:00 AM across Panvel, New Panvel &amp; Navi Mumbai. High-demand morning batches sell out in 10–15 minutes — join our priority waitlist.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link to="/subscribe" className="bg-white text-milquu-blue px-8 py-3.5 rounded-xl font-bold text-base hover:bg-gray-100 transition-all shadow-lg transform hover:-translate-y-0.5 inline-block">
              Start Milk Subscription
            </Link>
            <Link to="/glass-bottle-milk-delivery" className="bg-white/15 backdrop-blur-md text-white border border-white/30 px-8 py-3.5 rounded-xl font-bold text-base hover:bg-white hover:text-milquu-blue transition-all inline-block">
              Glass Bottle Delivery
            </Link>
          </div>
        </div>
      </section>

      <section className="py-20 px-4 bg-gray-50">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold font-serif text-gray-900 mb-4">Our Service Areas in Navi Mumbai</h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">Select your location below to see localized delivery timings and specific product availability in your neighborhood.</p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {locations.map((loc, idx) => (
              <Link key={idx} to={loc.link} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 hover:shadow-lg hover:border-blue-200 transition-all group flex flex-col justify-between h-full">
                <div>
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 bg-blue-50 text-milquu-blue rounded-full flex items-center justify-center">
                      <MapPin size={20} />
                    </div>
                    <h3 className="text-2xl font-bold text-gray-800">{loc.name}</h3>
                  </div>
                  <p className="text-gray-600 mb-6">{loc.desc}</p>
                </div>
                <div className="flex items-center text-milquu-blue font-bold group-hover:translate-x-2 transition-transform">
                  View Local Delivery <ArrowRight size={18} className="ml-2" />
                </div>
              </Link>
            ))}
          </div>

          <div className="mt-10 bg-blue-50/70 border border-blue-100 rounded-2xl p-6 text-center max-w-2xl mx-auto">
            <h3 className="text-lg font-serif font-bold text-gray-900 mb-2">Also Delivering in Kamothe & Taloja</h3>
            <p className="text-sm text-gray-600 mb-4">
              MilQuuFresh serves Kamothe and Taloja with fresh morning milk delivery before 7:00 AM.
            </p>
            <Link to="/subscribe" className="inline-flex items-center text-milquu-blue font-bold text-sm hover:underline">
              Start Subscription for Kamothe or Taloja &rarr;
            </Link>
          </div>
        </div>
      </section>

      <section className="py-20 px-4">
        <div className="max-w-4xl mx-auto prose prose-lg prose-blue">
          <h2>Milk Delivery Prices &amp; Pack Options in Navi Mumbai</h2>
          <p>
            Every morning between <strong>4:00 AM and 7:00 AM IST</strong>, MilQuuFresh delivers farm-fresh, unhomogenized milk in sanitized returnable glass bottles across Panvel, New Panvel, Karanjade, Kharghar, Kamothe, Taloja, CBD Belapur, and Nerul. Delivery is <strong>₹0 (free)</strong> with <strong>no minimum order</strong> and <strong>0% GST</strong> on fresh milk.
          </p>
          <div className="not-prose overflow-x-auto my-6 bg-slate-50 border border-slate-200 rounded-2xl p-4">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 pr-4 font-semibold">Dairy Product</th>
                  <th className="py-2.5 px-4 font-semibold">Real Price &amp; Size</th>
                  <th className="py-2.5 pl-4 font-semibold text-right">Delivery Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 text-slate-700">
                <tr>
                  <td className="py-2.5 pr-4 font-semibold text-milquu-dark">
                    <Link to="/product/premium-cow-milk" className="hover:text-milquu-blue hover:underline">Premium Cow Milk</Link>
                  </td>
                  <td className="py-2.5 px-4">{milkPrice(COW)}</td>
                  <td className="py-2.5 pl-4 text-right font-semibold text-emerald-700">₹0 Free</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 font-semibold text-milquu-dark">
                    <Link to="/product/farm-fresh-cow-milk" className="hover:text-milquu-blue hover:underline">A2 Gir Cow Milk</Link>
                  </td>
                  <td className="py-2.5 px-4">{milkPrice(A2)}</td>
                  <td className="py-2.5 pl-4 text-right font-semibold text-emerald-700">₹0 Free</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 font-semibold text-milquu-dark">
                    <Link to="/product/pure-buffalo-milk" className="hover:text-milquu-blue hover:underline">Premium Buffalo Milk</Link>
                  </td>
                  <td className="py-2.5 px-4">{milkPrice(BUFFALO)}</td>
                  <td className="py-2.5 pl-4 text-right font-semibold text-emerald-700">₹0 Free</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 font-semibold text-milquu-dark">
                    <Link to="/product/fresh-dahi" className="hover:text-milquu-blue hover:underline">Fresh Dahi (Curd)</Link>
                  </td>
                  <td className="py-2.5 px-4">{packPrice('fresh-dahi')}</td>
                  <td className="py-2.5 pl-4 text-right font-semibold text-emerald-700">₹0 Free</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 font-semibold text-milquu-dark">
                    <Link to="/product/fresh-paneer" className="hover:text-milquu-blue hover:underline">Fresh Cow Milk Paneer</Link>
                  </td>
                  <td className="py-2.5 px-4">{packPrice(PANEER)}</td>
                  <td className="py-2.5 pl-4 text-right font-semibold text-emerald-700">₹0 Free</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 font-semibold text-milquu-dark">
                    <Link to="/product/desi-cow-ghee" className="hover:text-milquu-blue hover:underline">Bilona Desi Cow Ghee</Link>
                  </td>
                  <td className="py-2.5 px-4">{packPrice(GHEE)}</td>
                  <td className="py-2.5 pl-4 text-right font-semibold text-emerald-700">₹0 Free</td>
                </tr>
              </tbody>
            </table>
          </div>

          <h2>How to Order &amp; How Morning Delivery Works</h2>
          <ol>
            <li><strong>Pick your milk or subscription:</strong> Order a one-time pack from <Link to="/products">milquufresh.in/products</Link> or set a Daily, Alternate-Day, or Weekly schedule on <Link to="/subscribe">milquufresh.in/subscribe</Link>.</li>
            <li><strong>Enter your Navi Mumbai address &amp; top up wallet:</strong> Save your society, wing, and flat number once. Pay via UPI, Card, or your prepaid MilQuuFresh Wallet.</li>
            <li><strong>9:00 PM IST cut-off for next-morning delivery:</strong> Orders and subscription changes confirmed before 9:00 PM IST are packed chilled to 4°C overnight and placed silently outside your door between <strong>4:00 AM and 7:00 AM IST</strong> the next morning.</li>
            <li><strong>Pause or skip anytime:</strong> Travelling or need extra milk for guests? Adjust your quantity or pause your delivery before 9:00 PM IST with zero penalty.</li>
          </ol>

          <h2>Why Choose MilQuu Fresh in Navi Mumbai</h2>
          <p>
            In a fast-paced city like Navi Mumbai, sourcing reliable, pure milk has become increasingly difficult. MilQuu Fresh brings together trusted farm partners, strict cold-chain chilling, and returnable glass-bottle packaging so <strong>daily milk delivery in Navi Mumbai</strong> is effortless. Read more about <Link to="/blog/benefits-of-farm-fresh-milk">farm fresh milk benefits</Link> and how our <Link to="/raw-farm-milk-vs-packet-milk">farm-fresh milk compares to supermarket packet milk</Link>.
          </p>
          <h3>Our Commitment to Purity &amp; Cold Chain</h3>
          <p>
            Every batch is tested for fat, SNF, and absence of adulterants or preservatives, chilled immediately to 4°C, and delivered within hours of milking rather than sitting in multi-day retail storage.
          </p>
          <h3>A Complete Morning Dairy Range</h3>
          <p>
            Alongside <Link to="/product/farm-fresh-cow-milk">A2 Gir Cow Milk</Link>, <Link to="/product/premium-cow-milk">Premium Cow Milk</Link>, and <Link to="/product/pure-buffalo-milk">Premium Buffalo Milk</Link>, we also deliver fresh cow milk paneer, Bilona desi cow ghee, and fresh dahi right to your doorstep across Navi Mumbai.
          </p>

          <h3>Frequently Asked Questions</h3>
          <div className="not-prose space-y-4 mt-4">
            <div className="bg-slate-50 border border-slate-100 rounded-2xl p-5">
              <h4 className="font-bold text-milquu-dark text-base mb-1.5">Does MilQuuFresh deliver fresh A2 Gir Cow Milk in Navi Mumbai?</h4>
              <p className="text-sm text-gray-600 leading-relaxed">
                Yes, MilQuuFresh provides fresh A2 Gir Cow Milk, Premium Cow Milk, Premium Buffalo Milk, Bilona A2 Cow Ghee, fresh dahi, and cow milk paneer across Panvel, New Panvel, Kharghar, Kamothe, Taloja, Nerul, CBD Belapur, and Karanjade.
              </p>
            </div>
            <div className="bg-slate-50 border border-slate-100 rounded-2xl p-5">
              <h4 className="font-bold text-milquu-dark text-base mb-1.5">How can I order milk online from MilQuuFresh and how fast does it arrive?</h4>
              <p className="text-sm text-gray-600 leading-relaxed">
                Order directly at{' '}
                <Link to="/products" className="text-milquu-blue font-semibold hover:underline">milquufresh.in/products</Link>{' '}
                or start a <Link to="/subscribe" className="text-milquu-blue font-semibold hover:underline">daily milk subscription</Link>. Orders placed before 9:00 PM IST are delivered the very next morning between 4:00 AM and 7:00 AM IST with ₹0 delivery fee.
              </p>
            </div>
          </div>
        </div>
      </section>

      <StickyMobileCTA />
    </div>
  );
};

export default MilkDeliveryNaviMumbai;
