import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, ShoppingCart } from 'lucide-react';
import { useCart } from '../context/CartContext';
import api from '../utils/api.js';
import SEOHead from '../components/seo/SEOHead';
import { productSEOData } from '../data/products-seo.js';
import { SHOP } from '../data/shop.generated.js';
import { trackSelectItem, trackAddToCart } from '../utils/analytics';
import { enter } from '../utils/firstPage';
import { versionedImg } from '../utils/assetUrl';

// Pages Google may show, described in the same words as on the product page.
const GUIDE = Object.values(productSEOData).filter((p) => !p.robots?.includes('noindex'));

// Product category metadata
const categoryMeta = {
  'milk': {
    title: 'Fresh Milk',
    description: 'Quality-checked milk from trusted processing partners, delivered within hours in Navi Mumbai.',
    bgLight: 'bg-milquu-green/5',
    blobColor: 'bg-milquu-green/20',
  },
  'by-products': {
    title: 'Dairy Delights',
    description: 'Traditional dairy products made from quality-sourced milk.',
    bgLight: 'bg-milquu-gold/5',
    blobColor: 'bg-milquu-gold/20',
  }
};

// Milk in "milk", other dairy in "by-products"; vegetables are not sold here.
const groupProducts = (rows) => {
  const grouped = {
    'milk': { ...categoryMeta['milk'], products: [] },
    'by-products': { ...categoryMeta['by-products'], products: [] }
  };
  rows.forEach(p => {
    const cat = (p.category || '').toLowerCase().trim();
    if (cat.includes('vegetable') || cat.includes('veggie')) return;
    grouped[cat.includes('milk') ? 'milk' : 'by-products'].products.push(p);
  });
  return grouped;
};

const ProductCard = ({ product, index, category, getProductSlug, addToCart, live }) => {
  const isMilk = (product.name || '').toLowerCase().includes('milk');
  const [selectedUnit, setSelectedUnit] = useState('1 Litre');

  // If it's milk and 500ml is selected, halve the price (round up). Otherwise use default.
  const currentPrice = (isMilk && selectedUnit === '500 ml') 
    ? Math.ceil(product.price / 2) 
    : product.price;

  const stockLevel = parseInt(product.stock, 10);
  const isOutOfStock = isNaN(stockLevel) ? true : stockLevel <= 0;

  const handleAddToCart = () => {
    const productToAdd = {
      ...product,
      _id: isMilk ? `${product._id}-${selectedUnit.replace(' ', '')}` : product._id,
      id: isMilk ? `${product.id || product._id}-${selectedUnit.replace(' ', '')}` : (product.id || product._id),
      price: currentPrice,
      unit: isMilk ? selectedUnit : product.unit,
      name: isMilk ? `${product.name} (${selectedUnit})` : product.name
    };
    addToCart(productToAdd);
    trackAddToCart(productToAdd);
  };

  const handleProductClick = () => {
    trackSelectItem({
      id: product._id || product.id,
      name: product.name,
      price: currentPrice,
      category: category.title,
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ duration: 0.6, delay: index * 0.1, ease: "easeOut" }}
      className="group h-full"
    >
      {/* Glassmorphic Box Card */}
      <div className="h-full flex flex-col items-center text-center relative group-hover:-translate-y-2 transition-all duration-500 bg-white border border-gray-100 shadow-sm hover:shadow-2xl rounded-2xl sm:rounded-3xl p-3 sm:p-6 pb-4 sm:pb-8 overflow-hidden z-10">

        {/* Decorative Background Glow inside Card */}
        <div className={`absolute top-0 right-0 w-24 sm:w-32 h-24 sm:h-32 rounded-full blur-[40px] sm:blur-[50px] ${category.blobColor} opacity-20 group-hover:opacity-60 transition-opacity duration-500 -z-10`}></div>

        {/* Floating Image */}
        <Link 
          to={`/product/${getProductSlug(product.name || '')}`} 
          onClick={handleProductClick}
          className="relative h-[110px] sm:h-[180px] lg:h-[240px] w-full flex justify-center items-center mb-4 sm:mb-6 cursor-pointer"
        >
          {/* Coming Soon Badge */}
          {live && isOutOfStock && (
            <div className="absolute top-2 right-2 z-30 bg-[#EEF3F8] text-milquu-blue text-[10px] sm:text-xs font-bold px-3 py-1.5 rounded-full shadow-sm border border-milquu-blue/15">
              COMING SOON
            </div>
          )}
          
          <motion.div
            animate={{ y: [0, -6, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut", delay: index * 0.2 }}
            className="relative z-10 h-full flex justify-center items-center"
          >
            <img 
              src={versionedImg(product.image)} 
              alt={product.name} 
              loading="lazy"
              decoding="async"
              className="h-full object-contain drop-shadow-xl group-hover:scale-110 transition-transform duration-500 origin-bottom"
            />
          </motion.div>
        </Link>

        {/* Product Info */}
        <div className="flex flex-col items-center text-center w-full z-20">
          <Link 
            to={`/product/${getProductSlug(product.name || '')}`}
            onClick={handleProductClick}
          >
            <h3 className="text-base sm:text-2xl font-serif font-bold text-gray-900 mb-2 sm:mb-3 leading-tight group-hover:text-milquu-blue transition-colors cursor-pointer line-clamp-2">
              {product.name}
            </h3>
          </Link>
          
          <div className="flex flex-col items-center space-y-0 sm:space-y-1 mb-3 sm:mb-5">
            <p className="text-gray-600 font-sans text-xs sm:text-base">
              <span className="font-bold text-gray-900 text-base sm:text-lg">₹{currentPrice}</span>
            </p>
            <p className="text-gray-400 font-sans text-[10px] sm:text-sm">
              Unit: {isMilk ? selectedUnit : product.unit}
            </p>
          </div>

          {/* Size Selector for Milk */}
          {isMilk && (
            <div className="flex flex-col sm:flex-row bg-gray-50 p-1 rounded-xl sm:rounded-full mb-4 sm:mb-6 border border-gray-200 w-full sm:w-auto">
              <button
                onClick={() => setSelectedUnit('1 Litre')}
                className={`px-2 sm:px-4 py-1.5 rounded-lg sm:rounded-full text-[10px] sm:text-xs font-bold transition-all duration-300 w-full sm:w-auto ${selectedUnit === '1 Litre' ? 'bg-white text-milquu-blue shadow border border-gray-100' : 'text-gray-500 hover:text-gray-700'}`}
              >
                1 Litre
              </button>
              <button
                onClick={() => setSelectedUnit('500 ml')}
                className={`px-2 sm:px-4 py-1.5 rounded-lg sm:rounded-full text-[10px] sm:text-xs font-bold transition-all duration-300 w-full sm:w-auto ${selectedUnit === '500 ml' ? 'bg-white text-milquu-blue shadow border border-gray-100' : 'text-gray-500 hover:text-gray-700'}`}
              >
                500 ml
              </button>
            </div>
          )}
          {!isMilk && <div className="mb-4 sm:mb-6 h-[50px] sm:h-[34px]"></div>}
          
          {/* Premium CTA Button / Notify on WhatsApp when Coming Soon */}
          {!live ? (
            <div className="h-[32px] sm:h-[48px] w-full rounded-lg sm:rounded-xl bg-gray-50" aria-hidden="true"></div>
          ) : isOutOfStock ? (
            <a
              href={`https://wa.me/918767067884?text=${encodeURIComponent(`Hi MilQuuFresh, please notify me when ${product.name} is back in stock.`)}`}
              target="_blank"
              rel="noreferrer noopener"
              className="w-full flex items-center justify-center space-x-1 sm:space-x-2 font-sans font-bold text-xs sm:text-base py-2 sm:py-3 rounded-lg sm:rounded-xl transition-all duration-300 shadow-sm hover:shadow-md bg-[#EDF7E5] text-[#2E5E0E] border border-[#5FA829]/30 hover:bg-milquu-gold hover:text-white"
            >
              <span>Notify Me</span>
            </a>
          ) : (
            <button
              onClick={handleAddToCart}
              className="w-full flex items-center justify-center space-x-1 sm:space-x-2 font-sans font-bold text-xs sm:text-base py-2 sm:py-3 rounded-lg sm:rounded-xl transition-all duration-300 shadow-sm hover:shadow-md bg-milquu-cream text-milquu-blue border border-blue-100 hover:bg-milquu-blue hover:text-white"
            >
              <ShoppingCart size={14} className="sm:w-4 sm:h-4" />
              <span>Add</span>
            </button>
          )}
        </div>

      </div>
    </motion.div>
  );
};

const CategoryListing = () => {
  const { addToCart } = useCart();
  // Starts from the list saved at build time; stock and buying wait for the live one.
  const [categories, setCategories] = useState(() => groupProducts(SHOP));
  const [live, setLive] = useState(false);
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const categoryFilter = searchParams.get('category'); // 'milk' or 'by-products'

  const getProductSlug = (name) => {
    const n = name.toLowerCase();
    if (n.includes('buffalo') && n.includes('pouch')) return 'buffalo-milk-pouch';
    if (n.includes('cow') && n.includes('pouch')) return 'cow-milk-pouch';
    if (n.includes('buffalo')) return 'pure-buffalo-milk';
    if (n.includes('paneer')) return 'fresh-paneer';
    if (n.includes('ghee')) return 'desi-cow-ghee';
    if (n.includes('dahi') || n.includes('curd')) return 'fresh-dahi';
    if (n.includes('lassi')) return 'sweet-lassi';
    if (n.includes('a2') || n.includes('gir')) return 'farm-fresh-cow-milk';
    if (n.includes('cow') || n.includes('milk')) return 'premium-cow-milk';
    return n.trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  };

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const { data } = await api.get('/api/products');
        
        setCategories(groupProducts(data));
        setLive(true);
      } catch (error) {
        console.error('Error fetching products', error);
      }
    };
    fetchProducts();
  }, []);
  
  return (
    <div className="min-h-screen bg-milquu-cream pt-24 pb-20 relative overflow-hidden">
      <SEOHead 
        path="/products" 
        title={categoryFilter && categoryMeta[categoryFilter] ? `${categoryMeta[categoryFilter].title} | MilQuuFresh` : undefined}
      />
      
      {/* Background Decorative Blur */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] rounded-full blur-[120px] bg-milquu-blue/10 pointer-events-none"></div>
      <div className="absolute bottom-0 left-0 w-[600px] h-[600px] rounded-full blur-[120px] bg-milquu-gold/5 pointer-events-none"></div>

      <div className="max-w-7xl mx-auto px-6 lg:px-12 relative z-10">
        
        {/* Header Section */}
        <div className="mb-12 text-center max-w-3xl mx-auto relative pt-8">
          <Link to="/" className="inline-flex items-center text-gray-500 hover:text-milquu-blue font-sans mb-8 transition-colors absolute left-0 top-0 bg-white px-4 py-2 rounded-full shadow-sm">
            <ArrowLeft size={16} className="mr-2" />
            <span className="text-sm font-bold">Back to Home</span>
          </Link>
          
          <motion.div
            initial={enter({ opacity: 0, y: -20 })}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <span className="text-milquu-gold font-bold tracking-widest text-sm uppercase mb-3 block">MilQuuFresh Store</span>
            <h1 className="text-3xl md:text-5xl font-serif font-bold text-gray-900 tracking-tight">
              Fresh Milk & Dairy Products in Navi Mumbai
            </h1>
            <p className="mt-3 text-sm md:text-base text-gray-600 max-w-xl mx-auto">
              Pure Gir cow milk, buffalo milk, bilona desi ghee, and fresh malai paneer delivered in Navi Mumbai every morning between 4:00 AM and 7:00 AM. Free delivery · Order before 9:00 PM IST.
            </p>
          </motion.div>
        </div>

        {
          Object.entries(categories)
            .filter(([key]) => !categoryFilter || key === categoryFilter)
            .map(([key, category]) => (
            category.products.length > 0 && (
              <div key={key} className="mb-24">
                <div className="mb-10 text-center">
                  <h2 className="text-3xl font-serif font-bold text-gray-900 mb-2">{category.title}</h2>
                  <p className="text-gray-500">{category.description}</p>
                </div>

                {/* Products Grid */}
                <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-8">
                  {category.products.map((product, index) => (
                    <ProductCard 
                      key={product._id || product.id} 
                      product={product} 
                      index={index} 
                      category={category}
                      getProductSlug={getProductSlug}
                      addToCart={addToCart}
                      live={live}
                    />
                  ))}
                </div>
              </div>
            )
          ))
        }

        <section className="max-w-5xl mx-auto border-t border-gray-200 pt-12">
          <h2 className="text-3xl font-serif font-bold text-gray-900 mb-8 text-center">Which one is right for you?</h2>
          <div className="grid md:grid-cols-2 gap-x-12 gap-y-8">
            {GUIDE.map((p) => (
              <div key={p.slug}>
                <h3 className="text-lg font-serif font-bold text-gray-900 mb-2">
                  <Link to={`/product/${p.slug}`} className="hover:text-milquu-blue transition-colors">{p.displayName || p.name}</Link>
                </h3>
                <p className="text-gray-600 font-sans text-sm leading-relaxed">{p.guide || p.details}</p>
              </div>
            ))}
          </div>
        </section>

      </div>
    </div>
  );
};

export default CategoryListing;
