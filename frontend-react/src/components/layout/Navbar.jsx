import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Menu, X, ShoppingCart, User } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';

/** `notice` sits above the links, at the very top of the page. */
const Navbar = ({ notice }) => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { t, i18n } = useTranslation();
  const { cartCount } = useCart();
  const { user } = useAuth();

  const changeLanguage = (lng) => {
    i18n.changeLanguage(lng);
  };

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navLinks = [
    { name: t('nav.home', 'Home'), href: '/' },
    { name: t('nav.products', 'Products'), href: '/products' },
    { name: t('nav.blog', 'Blog'), href: '/blog' },
    { name: t('nav.aboutUs', 'About Us'), href: '/about-us' },
    { name: t('nav.contact', 'Contact Us'), href: '/contact' },
    { name: t('nav.subscriptions', 'Subscriptions'), href: '/subscribe' },
  ];

  return (
    <>
      <motion.nav
        initial={{ y: -100 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className={`fixed top-0 left-0 right-0 z-[101] transition-all duration-300 ease-in-out block ${
          isScrolled ? 'pb-3 glass' : 'pb-6 bg-transparent'
        }`}
      >
        {notice}
        <div className={isScrolled ? 'pt-3' : 'pt-6'} />
        <div className="max-w-7xl mx-auto px-6 lg:px-12 flex justify-between items-center">
          {/* Logo */}
          <div className="flex-shrink-0 cursor-pointer">
            <Link to="/">
              <img src="/brand-logo-small.webp" alt="Milquu Fresh" className="h-16 md:h-20 w-auto object-contain rounded-full shadow-sm" />
            </Link>
          </div>

          {/* Desktop Menu */}
          <div className="hidden md:flex items-center space-x-8">
            {navLinks.map((link) => (
              <Link
                key={link.name}
                to={link.href}
                className={`text-sm font-medium font-sans uppercase tracking-wider transition-colors duration-200 ${
                  isScrolled ? 'text-milquu-dark hover:text-milquu-gold' : 'text-milquu-dark hover:text-milquu-gold'
                }`}
              >
                {link.name}
              </Link>
            ))}
          </div>

          {/* Right Section */}
          <div className="hidden md:flex items-center space-x-6">
            <select 
              onChange={(e) => changeLanguage(e.target.value)}
              value={i18n.language}
              className={`bg-transparent text-sm font-medium outline-none cursor-pointer transition-colors ${isScrolled ? 'text-milquu-dark' : 'text-milquu-dark'}`}
            >
              <option value="en">EN</option>
              <option value="hi">HI</option>
              <option value="mr">MR</option>
            </select>
            <Link to="/cart" className="relative group flex items-center justify-center p-2">
              <ShoppingCart size={22} className="text-milquu-dark group-hover:text-milquu-gold transition-colors duration-200" />
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-milquu-gold text-white text-[10px] font-bold h-4 w-4 rounded-full flex items-center justify-center shadow-md">
                  {cartCount}
                </span>
              )}
            </Link>
            {user ? (
              <Link to="/account" className="flex items-center space-x-2 text-milquu-dark hover:text-milquu-gold transition-colors duration-200">
                <div className="w-8 h-8 bg-milquu-gold/10 rounded-full flex items-center justify-center text-milquu-gold">
                  <User size={18} />
                </div>
                <span className="text-sm font-semibold">{user.name.split(' ')[0]}</span>
              </Link>
            ) : (
              <Link to="/login" className="text-sm font-semibold text-milquu-dark hover:text-milquu-gold transition-colors duration-200">
                Login
              </Link>
            )}
            <Link to="/subscribe">
              <button className="bg-milquu-gold hover:bg-milquu-green text-white px-6 py-2.5 rounded-full font-sans text-sm font-semibold tracking-wide transition-all duration-300 shadow-md hover:shadow-lg transform hover:-translate-y-0.5">
                Subscribe Now
              </button>
            </Link>
          </div>

          {/* Mobile Menu Toggle */}
          <div className="md:hidden flex items-center space-x-4">
            <select 
              onChange={(e) => changeLanguage(e.target.value)}
              value={i18n.language}
              className="bg-transparent text-sm font-medium outline-none cursor-pointer text-milquu-dark"
            >
              <option value="en">EN</option>
              <option value="hi">HI</option>
              <option value="mr">MR</option>
            </select>
            <Link to="/app/cart" className="relative group flex items-center justify-center p-2">
              <ShoppingCart size={22} className="text-milquu-dark" />
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-milquu-gold text-white text-[10px] font-bold h-4 w-4 rounded-full flex items-center justify-center shadow-md">
                  {cartCount}
                </span>
              )}
            </Link>
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="text-milquu-dark focus:outline-none"
            >
              {isMobileMenuOpen ? <X size={28} /> : <Menu size={28} />}
            </button>
          </div>
        </div>
      </motion.nav>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed inset-0 z-[100] bg-white/95 backdrop-blur-xl flex flex-col items-center justify-center space-y-8 md:hidden"
          >
            {navLinks.map((link) => (
              <Link
                key={link.name}
                to={link.href === '/products' ? '/app/shop' : link.href === '/subscribe' ? '/app/plan' : link.href === '/contact' ? '/app/help' : link.href}
                onClick={() => setIsMobileMenuOpen(false)}
                className="text-2xl font-serif text-milquu-dark hover:text-milquu-gold transition-colors"
              >
                {link.name}
              </Link>
            ))}
            
            <div className="w-16 h-px bg-gray-200 my-4"></div>
            
            {user ? (
              <Link
                to="/app/account"
                onClick={() => setIsMobileMenuOpen(false)}
                className="text-2xl font-serif text-milquu-dark hover:text-milquu-gold transition-colors flex items-center"
              >
                <User className="mr-2" /> My Account
              </Link>
            ) : (
              <Link
                to="/app/login"
                onClick={() => setIsMobileMenuOpen(false)}
                className="text-2xl font-serif text-milquu-dark hover:text-milquu-gold transition-colors"
              >
                Login
              </Link>
            )}

            <Link to="/app/plan" onClick={() => setIsMobileMenuOpen(false)}>
              <button className="mt-4 bg-milquu-gold text-white px-8 py-3 rounded-full font-sans text-lg font-semibold shadow-lg">
                Subscribe Now
              </button>
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default Navbar;
