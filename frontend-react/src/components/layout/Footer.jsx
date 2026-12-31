import 'react';
import { Link } from 'react-router-dom';
import { Mail, Phone, MapPin } from 'lucide-react';
import { WHATSAPP_DISPLAY, getWhatsAppUrl } from '../../utils/whatsapp';

const InstagramIcon = ({ size }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line></svg>;
const FacebookIcon = ({ size }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"></path></svg>;
const TwitterIcon = ({ size }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z"></path></svg>;
const LinkedinIcon = ({ size }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"></path><rect x="2" y="9" width="4" height="12"></rect><circle cx="4" cy="4" r="2"></circle></svg>;

const Footer = () => {
  return (
    <footer className="relative bg-milquu-dark text-white pt-16 pb-10 overflow-hidden">
      {/* Background Glow Effect */}
      <div className="absolute inset-0 z-0">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-3/4 h-32 bg-white/5 rounded-full blur-[100px] pointer-events-none"></div>
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-6 lg:px-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 mb-12">
          
          {/* Brand Column */}
          <div className="space-y-5 lg:col-span-2">
            <Link to="/" className="inline-block" aria-label="MilQuuFresh Home">
              <img src="/brand-logo-small.webp" alt="MilQuuFresh" className="h-16 w-auto object-contain rounded-full shadow-md" />
            </Link>
            <p className="text-gray-300 font-sans text-sm leading-relaxed max-w-sm">
              MilQuuFresh delivers farm-fresh, chemical-free A2 Cow Milk, Pure Cow Milk, Buffalo Milk, Bilona A2 Cow Ghee, and Soft Paneer across Navi Mumbai every morning between 4:00 AM and 7:00 AM.
            </p>
            <p className="text-xs font-sans text-milquu-gold/90 font-semibold tracking-wide">
              FSSAI Reg. No.: 21526024002768
            </p>
            <div className="flex space-x-3">
              <a href="https://instagram.com/milquufresh" target="_blank" rel="noreferrer noopener" aria-label="Instagram" className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center hover:bg-milquu-gold transition-colors duration-300 text-white"><InstagramIcon size={17} /></a>
              <a href="https://facebook.com" target="_blank" rel="noreferrer noopener" aria-label="Facebook" className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center hover:bg-milquu-gold transition-colors duration-300 text-white"><FacebookIcon size={17} /></a>
              <a href="https://twitter.com" target="_blank" rel="noreferrer noopener" aria-label="Twitter" className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center hover:bg-milquu-gold transition-colors duration-300 text-white"><TwitterIcon size={17} /></a>
              <a href="https://linkedin.com" target="_blank" rel="noreferrer noopener" aria-label="LinkedIn" className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center hover:bg-milquu-gold transition-colors duration-300 text-white"><LinkedinIcon size={17} /></a>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-base font-serif font-semibold mb-4 text-white border-b border-white/20 pb-2 inline-block">Company</h3>
            <ul className="space-y-2.5 font-sans text-sm text-gray-300">
              <li><Link to="/about-us" className="hover:text-milquu-gold transition-colors">About MilQuuFresh</Link></li>
              <li><Link to="/our-farm" className="hover:text-milquu-gold transition-colors">Our Partner Farms</Link></li>
              <li><Link to="/our-process" className="hover:text-milquu-gold transition-colors">Quality & Process</Link></li>
              <li><Link to="/quality-assurance" className="hover:text-milquu-gold transition-colors">Lab Testing & QA</Link></li>
              <li><Link to="/glass-bottle-milk-delivery" className="hover:text-milquu-gold transition-colors">Glass Bottle Delivery</Link></li>
              <li><Link to="/blog" className="hover:text-milquu-gold transition-colors">Dairy & Health Blog</Link></li>
              <li><Link to="/subscribe" className="hover:text-milquu-gold transition-colors">Milk Subscriptions</Link></li>
              <li><Link to="/milk-delivery-timings-and-subscription-guide" className="hover:text-milquu-gold transition-colors">Delivery Timings &amp; Guide</Link></li>
              <li><Link to="/a2-cow-milk-vs-regular-cow-milk-navi-mumbai" className="hover:text-milquu-gold transition-colors">A2 vs Regular Cow Milk</Link></li>
              <li><Link to="/raw-farm-milk-vs-packet-milk" className="hover:text-milquu-gold transition-colors">Farm Milk vs Packet Milk</Link></li>
              <li><Link to="/bulk-milk-delivery-hotels-cafes-navi-mumbai" className="hover:text-milquu-gold transition-colors">Bulk HoReCa Supply</Link></li>
              <li><Link to="/office-tea-coffee-milk-supplier-navi-mumbai" className="hover:text-milquu-gold transition-colors">Office Tea & Coffee Milk</Link></li>
            </ul>
          </div>

          {/* Products */}
          <div>
            <h3 className="text-base font-serif font-semibold mb-4 text-white border-b border-white/20 pb-2 inline-block">Fresh Dairy</h3>
            <ul className="space-y-2.5 font-sans text-sm text-gray-300">
              <li><Link to="/product/farm-fresh-cow-milk" className="hover:text-milquu-gold transition-colors">A2 Cow Milk</Link></li>
              <li><Link to="/product/premium-cow-milk" className="hover:text-milquu-gold transition-colors">Premium Cow Milk</Link></li>
              <li><Link to="/product/pure-buffalo-milk" className="hover:text-milquu-gold transition-colors">Premium Buffalo Milk</Link></li>
              <li><Link to="/product/desi-cow-ghee" className="hover:text-milquu-gold transition-colors">A2 Cow Ghee</Link></li>
              <li><Link to="/buffalo-ghee" className="hover:text-milquu-gold transition-colors">Buffalo Ghee Guide</Link></li>
              <li><Link to="/product/fresh-paneer" className="hover:text-milquu-gold transition-colors">Soft Paneer</Link></li>
              <li><Link to="/product/fresh-dahi" className="hover:text-milquu-gold transition-colors">Fresh Dahi</Link></li>
              <li><Link to="/products" className="text-milquu-gold hover:underline font-medium">View All Products &rarr;</Link></li>
            </ul>
          </div>

          {/* Service Areas */}
          <div>
            <h3 className="text-base font-serif font-semibold mb-4 text-white border-b border-white/20 pb-2 inline-block">Service Areas</h3>
            <ul className="space-y-2.5 font-sans text-sm text-gray-300">
              <li><Link to="/milk-delivery-panvel" className="hover:text-milquu-gold transition-colors">Milk Delivery Panvel</Link></li>
              <li><Link to="/milk-delivery-new-panvel" className="hover:text-milquu-gold transition-colors">Milk Delivery New Panvel</Link></li>
              <li><Link to="/milk-delivery-karanjade" className="hover:text-milquu-gold transition-colors">Milk Delivery Karanjade</Link></li>
              <li><Link to="/organic-milk-kharghar" className="hover:text-milquu-gold transition-colors">Milk Delivery Kharghar</Link></li>
              <li><Link to="/milk-delivery-kamothe" className="hover:text-milquu-gold transition-colors">Milk Delivery Kamothe</Link></li>
              <li><Link to="/milk-delivery-taloja" className="hover:text-milquu-gold transition-colors">Milk Delivery Taloja</Link></li>
              <li><Link to="/fresh-cow-milk-belapur" className="hover:text-milquu-gold transition-colors">Milk Delivery CBD Belapur</Link></li>
              <li><Link to="/farm-fresh-milk-nerul" className="hover:text-milquu-gold transition-colors">Milk Delivery Nerul</Link></li>
              <li><Link to="/milk-delivery-navi-mumbai" className="text-milquu-gold hover:underline font-medium">All Navi Mumbai Areas &rarr;</Link></li>
            </ul>
          </div>
          
        </div>

        {/* Contact Strip */}
        <div className="border-t border-white/10 pt-6 pb-6 grid grid-cols-1 md:grid-cols-3 gap-4 text-sm text-gray-300 font-sans">
          <div className="flex items-start space-x-3">
            <MapPin size={18} className="text-milquu-gold flex-shrink-0 mt-0.5" />
            <span>Lakhani Centrium, Sector 15, CBD Belapur, Navi Mumbai, Maharashtra 400614</span>
          </div>
          <div className="flex items-center space-x-3">
            <Phone size={18} className="text-milquu-gold flex-shrink-0" />
            <a href="tel:+918767067884" className="hover:text-milquu-gold transition-colors">+91 87670 67884</a>
          </div>
          <div className="flex items-center space-x-3">
            <Mail size={18} className="text-milquu-gold flex-shrink-0" />
            <a href="mailto:support@milquufresh.in" className="hover:text-milquu-gold transition-colors">support@milquufresh.in</a>
          </div>
        </div>

        {/* Copyright */}
        <div className="border-t border-white/10 pt-6 flex flex-col md:flex-row justify-between items-center text-xs text-gray-400 font-sans gap-3">
          <div className="text-center md:text-left space-y-1">
            <p>&copy; {new Date().getFullYear()} MilQuuFresh. All rights reserved. · FSSAI Reg. No. 21526024002768 · Free Morning Delivery (4:00 AM – 7:00 AM)</p>
            <p className="text-gray-400/90">
              Website built by{' '}
              <a href="https://divo.co.in" target="_blank" rel="noopener" className="text-milquu-gold hover:underline font-semibold">
                divo.co.in
              </a>{' '}
              · SEO powered by{' '}
              <a href="https://www.reigel.in" target="_blank" rel="noopener" className="text-milquu-gold hover:underline font-semibold">
                Reigel AI SEO
              </a>
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 mt-2 md:mt-0">
            <Link to="/privacy-policy" className="hover:text-white transition-colors">Privacy Policy</Link>
            <Link to="/terms" className="hover:text-white transition-colors">Terms & Conditions</Link>
            <Link to="/refund-policy" className="hover:text-white transition-colors">Refund & Cancellation Policy</Link>
            <Link to="/contact" className="hover:text-white transition-colors">Contact & Support</Link>
            <a 
              href={getWhatsAppUrl("Hello MilQuuFresh, I have a query about your fresh milk delivery.")}
              target="_blank"
              rel="noreferrer noopener"
              className="text-emerald-400 hover:text-emerald-300 transition-colors"
            >
              WhatsApp Us ({WHATSAPP_DISPLAY})
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
