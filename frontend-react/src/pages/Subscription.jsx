import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../utils/api.js';
import { useAuth } from '../context/AuthContext';
import { rechargeWallet, RechargeError } from '../utils/razorpay';
import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, CalendarDays, Milk, Wallet } from 'lucide-react';
import SEOHead from '../components/seo/SEOHead';
import { trackSubscribe } from '../utils/analytics';
import { versionedImg } from '../utils/assetUrl';
import { priceOf, milkPrice, packPrice, COW, A2, BUFFALO, GHEE, PANEER } from '../data/prices';
import { SERVED_AREAS, LOCATION_PAGES } from '../data/locations';
import { enter } from '../utils/firstPage';

const DEFAULT_PRODUCTS = [
  { id: 'a2', name: 'A2 Cow Milk', basePrice: priceOf('farm-fresh-cow-milk'), image: '/img/products/A2milk.webp' },
  { id: 'buffalo', name: 'Premium Buffalo Milk', basePrice: priceOf('pure-buffalo-milk'), image: '/img/products/buffalomilk.webp' },
  { id: 'cow', name: 'Premium Cow Milk', basePrice: priceOf('premium-cow-milk'), image: '/img/products/cowmilk.webp' },
];

const frequencies = [
  { id: 'daily', name: 'Daily Delivery', desc: 'Every morning' },
  { id: 'alt', name: 'Alternate Days', desc: 'Every other morning' },
  { id: 'weekly', name: 'Once a Week', desc: 'Every Sunday' },
];

// timeSlots removed as delivery is only in the morning

// How each choice maps onto the plan API, and deliveries in a typical month
// (used to size the upfront wallet top-up).
const RHYTHM = {
  daily: { frequency: 'daily', perMonth: 30 },
  alt: { frequency: 'alternate', perMonth: 15 },
  weekly: { frequency: 'custom', weekdays: [0], perMonth: 4 } // every Sunday
};

const Subscription = () => {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [serverProducts, setServerProducts] = useState([]);
  const [serviceAreas, setServiceAreas] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [products, setProducts] = useState(DEFAULT_PRODUCTS);
  const [selectedProduct, setSelectedProduct] = useState('cow');
  const [selectedUnit, setSelectedUnit] = useState('1 Litre');
  const [quantity, setQuantity] = useState(1);
  const [selectedFreq, setSelectedFreq] = useState('daily');
  const [stockMap, setStockMap] = useState({});

  const [walletBalance, setWalletBalance] = useState(null);
  const [formData, setFormData] = useState({
    name: '', phone: '', address: '', city: '', pincode: ''
  });

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  // A plan is paid for from the customer's wallet, one delivery at a time, by
  // the nightly engine — the same model as the customer app. This page used
  // to take 30 days' payment through Razorpay and then post a plan the server
  // always rejected, so customers were charged and got nothing. Now the
  // payment tops up the wallet (credited and verified by the server) and the
  // plan is created against the signed-in account.
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!user) {
      alert('Please sign in or create an account to start a subscription.');
      navigate('/login', { state: { from: '/subscribe' } });
      return;
    }

    const digits = String(formData.phone || '').replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
    if (!/^[6-9]\d{9}$/.test(digits)) {
      alert('Please enter a valid 10-digit mobile number.');
      return;
    }

    const selectedProdDetails = products.find(p => p.id === selectedProduct);
    const serverProduct = serverProducts.find(
      p => p.name.trim().toLowerCase() === selectedProdDetails?.name.trim().toLowerCase()
    );
    if (!serverProduct) {
      alert('That milk is not available for subscription right now. Please choose another.');
      return;
    }

    const rhythm = RHYTHM[selectedFreq] || RHYTHM.daily;
    const unitRate = selectedUnit === '500 ml' ? Math.ceil(selectedProdDetails.basePrice / 2) : selectedProdDetails.basePrice;
    const upfront = unitRate * quantity * rhythm.perMonth;

    setIsSubmitting(true);
    try {
      // 1. Delivery address on the account — the plan is delivered there.
      const { data: profile } = await api.put('/api/users/profile', {
        name: formData.name,
        phone: formData.phone,
        deliveryAddress: {
          line1: formData.address,
          line2: formData.pincode ? `Pincode ${formData.pincode}` : '',
          area: formData.city
        }
      });
      login({ ...user, ...profile });

      // 2. Top the wallet up to cover about a month, if it doesn't already.
      const { data: wallet } = await api.get('/api/users/wallet');
      const shortfall = Math.ceil(upfront - (wallet.walletBalance || 0));
      if (shortfall > 0) {
        const paid = await rechargeWallet({ amount: shortfall, user: { ...user, name: formData.name, phone: digits } });
        if (!paid) return; // customer closed the payment sheet
      }

      // 3. The plan itself, priced by the server.
      const { data: plan } = await api.post('/api/users/subscriptions', {
        items: [{ product: serverProduct._id, quantity, unit: selectedUnit }],
        frequency: rhythm.frequency,
        weekdays: rhythm.weekdays
      });

      trackSubscribe({
        value: upfront,
        currency: 'INR',
        plan: rhythm.frequency,
        product: serverProduct.name,
      });

      const firstDay = plan?.startDate
        ? new Date(plan.startDate).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })
        : 'your next delivery day';
      alert(`Your subscription is active from ${firstDay}. Each delivery is paid from your wallet.`);
      setFormData({ name: '', phone: '', address: '', city: '', pincode: '' });
      navigate('/account');
    } catch (err) {
      console.error(err);
      alert(err instanceof RechargeError ? err.message : (err.response?.data?.message || 'Could not start your subscription. Please try again.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    const fetchStockAndPrices = async () => {
      try {
        const { data } = await api.get('/api/products');
        if (data && data.length) {
          setServerProducts(data.filter(p => p.category === 'milk'));
          const map = {};
          data.forEach(p => {
            const stockVal = parseInt(p.stock, 10);
            map[p.name] = isNaN(stockVal) ? 0 : stockVal;
          });
          setStockMap(map);

          // Dynamically synchronize basePrice from live database
          const updatedProducts = DEFAULT_PRODUCTS.map(item => {
            const serverProd = data.find(p => p.name.trim().toLowerCase() === item.name.trim().toLowerCase());
            if (serverProd && serverProd.price) {
              return { ...item, basePrice: serverProd.planPrice || serverProd.price };
            }
            return item;
          });
          setProducts(updatedProducts);

          // Automatically default to an in-stock product if current selection is out of stock
          setSelectedProduct(curr => {
            const currItem = updatedProducts.find(p => p.id === curr);
            const currStock = currItem ? map[currItem.name] : 0;
            if (currStock !== undefined && currStock > 0) return curr;
            const firstInStock = updatedProducts.find(p => (map[p.name] ?? 0) > 0);
            return firstInStock ? firstInStock.id : curr;
          });
        }
      } catch (err) {
        console.error("Error fetching product data", err);
      } finally {
        setLoadingProducts(false);
      }
    };
    fetchStockAndPrices();
    api.get('/api/service-areas')
      .then(({ data }) => setServiceAreas(Array.isArray(data) ? data : []))
      .catch(() => setServiceAreas([]));
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    if (!user) return undefined; // the balance is only shown to a signed-in customer
    let active = true;
    api.get('/api/users/wallet')
      .then(({ data }) => {
        if (active) setWalletBalance(Number(data?.walletBalance || 0));
      })
      .catch(() => {
        if (active) setWalletBalance(null);
      });
    return () => { active = false; };
  }, [user]);

  const activeProd = products.find(p => p.id === selectedProduct) || products[0];
  const activeRhythm = RHYTHM[selectedFreq] || RHYTHM.daily;
  const activeUnitRate = selectedUnit === '500 ml' ? Math.ceil((activeProd?.basePrice || 0) / 2) : (activeProd?.basePrice || 0);
  const estimatedMonthly = activeUnitRate * quantity * activeRhythm.perMonth;
  const walletShortfall = walletBalance !== null ? Math.max(0, Math.ceil(estimatedMonthly - walletBalance)) : null;

  return (<>{<div className="min-h-screen bg-white pt-32 pb-24 relative overflow-hidden">
      
      {/* Background Ambience */}
      <div className="absolute top-40 -left-40 w-[600px] h-[600px] rounded-full blur-[120px] bg-milquu-green/20 opacity-30 mix-blend-multiply pointer-events-none"></div>
      <div className="absolute bottom-20 -right-40 w-[600px] h-[600px] rounded-full blur-[120px] bg-milquu-gold/20 opacity-30 mix-blend-multiply pointer-events-none"></div>

      {/* Floating Blurred Product Backgrounds */}
      <motion.div 
        animate={{ y: [0, -30, 0], rotate: [0, 10, 0] }}
        transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
        className="absolute top-24 lg:top-40 -left-6 lg:left-32 w-[90px] sm:w-[120px] lg:w-[180px] opacity-60 lg:opacity-100 drop-shadow-2xl pointer-events-none z-0"
      >
        <img src="/img/products/cowmilk.webp" alt="Cow Milk Background" loading="lazy" className="w-full h-auto object-contain" />
      </motion.div>

      <motion.div 
        animate={{ y: [0, 40, 0], rotate: [0, -15, 0] }}
        transition={{ duration: 10, repeat: Infinity, ease: "easeInOut", delay: 2 }}
        className="absolute bottom-60 lg:bottom-60 -right-8 lg:right-20 w-[100px] sm:w-[140px] lg:w-[200px] opacity-60 lg:opacity-100 drop-shadow-2xl pointer-events-none z-0"
      >
        <img src="/img/products/buffalomilk.webp" alt="Buffalo Milk Background" loading="lazy" className="w-full h-auto object-contain" />
      </motion.div>

      <motion.div 
        animate={{ y: [0, -20, 0], rotate: [0, -8, 0] }}
        transition={{ duration: 11, repeat: Infinity, ease: "easeInOut", delay: 4 }}
        className="absolute top-48 lg:top-60 right-0 lg:right-40 w-[80px] sm:w-[120px] lg:w-[160px] opacity-60 lg:opacity-100 drop-shadow-2xl pointer-events-none z-0"
      >
        <img src="/img/products/A2milk.webp" alt="A2 Milk Background" loading="lazy" className="w-full h-auto object-contain" />
      </motion.div>

      <SEOHead path="/subscribe" />

      <div className="max-w-4xl mx-auto px-6 lg:px-12 relative z-10">
        
        {/* Header Section */}
        <div className="text-center mb-10 pt-4">
          <span className="text-milquu-gold font-bold tracking-widest text-xs uppercase mb-2 block">Fresh Morning Rounds</span>
          <h1 className="text-3xl md:text-5xl font-serif font-bold text-gray-900 tracking-tight">
            Daily Milk Subscription in Navi Mumbai
          </h1>
          <p className="mt-3 text-sm md:text-base text-gray-600 max-w-xl mx-auto">
            Choose your pure milk, quantity, and delivery days. Delivered fresh in sterilized glass bottles before 7:00 AM across Navi Mumbai.
          </p>
        </div>

        {/* Subscription Form Wrapper */}
        <motion.div
          initial={enter({ opacity: 0, y: 40 })}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.2, ease: "easeOut" }}
          className="bg-white/80 backdrop-blur-2xl rounded-[40px] p-8 md:p-12 border border-white/60 shadow-[0_8px_30px_rgb(0,0,0,0.06)] relative overflow-hidden"
        >
          <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-milquu-gold/10 to-transparent opacity-50 rounded-bl-[150px] pointer-events-none"></div>

          <form onSubmit={handleSubmit} className="space-y-12 relative z-10">
            
            {/* Step 1: Product Selection */}
            <div>
              <div className="flex items-center space-x-3 mb-6">
                <div className="w-10 h-10 rounded-full bg-milquu-gold/10 flex items-center justify-center text-milquu-gold">
                  <Milk size={20} />
                </div>
                <h3 className="text-2xl font-serif font-bold text-milquu-dark">Step 1: Choose Your Milk</h3>
              </div>
              
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-4 mb-6">
                {products.map(product => {
                  const currentPrice = selectedUnit === '500 ml' ? Math.ceil(product.basePrice / 2) : product.basePrice;
                  const isOutOfStock = stockMap[product.name] !== undefined && stockMap[product.name] <= 0;
                  return (
                    <button
                      key={product.id}
                      type="button"
                      disabled={isOutOfStock}
                      onClick={() => !isOutOfStock && setSelectedProduct(product.id)}
                      className={`relative p-2 sm:p-4 rounded-2xl border-2 transition-all duration-300 flex flex-col items-center text-center ${
                        isOutOfStock ? 'border-red-200 bg-red-50/40 opacity-60 cursor-not-allowed' :
                        selectedProduct === product.id 
                        ? 'border-milquu-gold bg-[#F7FBF4] shadow-md scale-[1.02]' 
                        : 'border-gray-100 bg-white hover:border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      {isOutOfStock && (
                        <div className="absolute top-2 right-2 bg-[#EEF3F8] text-milquu-blue border border-milquu-blue/15 text-[9px] font-bold px-2 py-0.5 rounded-full z-20 whitespace-nowrap">
                          COMING SOON
                        </div>
                      )}
                      {!isOutOfStock && selectedProduct === product.id && (
                        <div className="absolute top-2 right-2 text-milquu-gold z-10">
                          <CheckCircle2 size={16} className="sm:w-5 sm:h-5" />
                        </div>
                      )}
                      <div className="h-16 sm:h-20 w-full flex items-center justify-center mb-2">
                        <img src={versionedImg(product.image)} alt={product.name} className={`h-full object-contain drop-shadow-md transition-transform duration-300 ${!isOutOfStock ? 'group-hover:scale-110' : 'grayscale'}`} />
                      </div>
                      <span className={`font-sans font-bold text-[10px] sm:text-xs mb-0.5 leading-tight ${isOutOfStock ? 'text-gray-500' : 'text-milquu-dark'}`}>{product.name}</span>
                      <span className="text-[9px] sm:text-xs font-sans font-medium text-gray-500">
                        {loadingProducts ? '—' : `₹${currentPrice}/${selectedUnit === '500 ml' ? '500ml' : 'L'}`}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Unit Selector */}
              <div className="flex justify-center mt-6">
                <div className="flex bg-gray-100/80 p-1.5 rounded-full border border-gray-200/50">
                  <button
                    type="button"
                    onClick={() => setSelectedUnit('1 Litre')}
                    className={`px-6 py-2 sm:px-8 sm:py-3 rounded-full text-sm font-bold transition-all duration-300 ${selectedUnit === '1 Litre' ? 'bg-white text-milquu-gold shadow-md' : 'text-gray-500 hover:text-gray-700'}`}
                  >
                    1 Litre
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedUnit('500 ml')}
                    className={`px-6 py-2 sm:px-8 sm:py-3 rounded-full text-sm font-bold transition-all duration-300 ${selectedUnit === '500 ml' ? 'bg-white text-milquu-gold shadow-md' : 'text-gray-500 hover:text-gray-700'}`}
                  >
                    500 ml
                  </button>
                </div>
              </div>

              {/* Quantity (QTY) Selector */}
              <div className="mt-8 pt-6 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-4 bg-[#FAF8F5] p-5 sm:p-6 rounded-3xl border border-[#EDE7DC]">
                <div className="text-center sm:text-left">
                  <span className="text-base font-bold text-milquu-dark block">
                    Daily Milk Quantity (QTY)
                  </span>
                  <span className="text-xs text-gray-500 font-medium">
                    Select how many {selectedUnit === '500 ml' ? '500ml packs' : 'litres'} you need every morning
                  </span>
                </div>

                <div className="flex items-center space-x-3">
                  <button
                    type="button"
                    onClick={() => setQuantity(prev => Math.max(1, prev - 1))}
                    disabled={quantity <= 1}
                    className="w-11 h-11 rounded-full bg-white border border-gray-200 shadow-sm flex items-center justify-center text-xl font-bold text-gray-700 hover:bg-gray-50 active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
                    aria-label="Decrease quantity"
                  >
                    −
                  </button>
                  <div className="w-20 text-center bg-white py-1.5 px-3 rounded-2xl border border-gray-200 shadow-inner">
                    <span className="text-xl font-bold text-milquu-dark font-sans block">{quantity}</span>
                    <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider block">
                      {selectedUnit === '500 ml' ? (quantity === 1 ? 'Pack' : 'Packs') : (quantity === 1 ? 'Litre' : 'Litres')}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setQuantity(prev => Math.min(10, prev + 1))}
                    disabled={quantity >= 10}
                    className="w-11 h-11 rounded-full bg-white border border-gray-200 shadow-sm flex items-center justify-center text-xl font-bold text-gray-700 hover:bg-gray-50 active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
                    aria-label="Increase quantity"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Price & Monthly Summary Preview */}
              {(() => {
                const selectedProd = products.find(p => p.id === selectedProduct);
                const unitRate = selectedUnit === '500 ml' ? Math.ceil((selectedProd?.basePrice || 66) / 2) : (selectedProd?.basePrice || 66);
                const dailyTotal = unitRate * quantity;
                const monthlyTotal = dailyTotal * (RHYTHM[selectedFreq]?.perMonth || 30);
                return (
                  <div className="mt-4 bg-gradient-to-r from-[#FBF7EE] to-[#F7F2E7] border border-[#ECDDBF] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
                    <div>
                      <span className="text-[11px] font-bold text-[#856214] uppercase tracking-wider block">
                        Estimated Subscription Plan
                      </span>
                      {loadingProducts ? (
                        <p className="text-sm font-medium text-gray-500 mt-0.5">Loading live pricing...</p>
                      ) : (
                        <p className="text-sm font-medium text-gray-700 mt-0.5">
                          ₹{unitRate} × {quantity} {selectedUnit === '500 ml' ? 'pkt' : 'L'} = <strong className="text-milquu-dark font-bold">₹{dailyTotal} / morning</strong>
                        </p>
                      )}
                    </div>
                    <div className="sm:text-right">
                      <span className="text-2xl font-bold text-[#856214] font-sans block">
                        {loadingProducts ? '—' : `₹${monthlyTotal.toLocaleString()}`}
                      </span>
                      <span className="text-[11px] text-gray-500 font-medium">approx. one month · Free delivery · Pause by 9 PM IST</span>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Step 2: Frequency Selection */}
            <div>
              <div className="flex items-center space-x-3 mb-6">
                <div className="w-10 h-10 rounded-full bg-milquu-green/10 flex items-center justify-center text-milquu-green">
                  <CalendarDays size={20} />
                </div>
                <h3 className="text-2xl font-serif font-bold text-milquu-dark">Step 2: Choose Frequency</h3>
              </div>
              
              <div className="grid grid-cols-3 gap-2 sm:gap-4">
                {frequencies.map(freq => (
                  <button
                    key={freq.id}
                    type="button"
                    onClick={() => setSelectedFreq(freq.id)}
                    className={`relative p-2 sm:p-5 rounded-2xl border-2 transition-all duration-300 text-center sm:text-left ${
                      selectedFreq === freq.id 
                      ? 'border-milquu-green bg-[#F7FCF8] shadow-md scale-[1.02]' 
                      : 'border-gray-100 bg-white hover:border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    {selectedFreq === freq.id && (
                      <div className="absolute top-2 sm:top-4 right-2 sm:right-4 text-milquu-green">
                        <CheckCircle2 size={16} className="sm:w-5 sm:h-5" />
                      </div>
                    )}
                    <span className="block font-sans font-bold text-[10px] sm:text-base text-milquu-dark mb-0.5 sm:mb-1">{freq.name}</span>
                    <span className="block text-[9px] sm:text-sm font-sans font-medium text-gray-500 leading-tight sm:leading-normal">{freq.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Step 3: Time Selection removed as delivery is only morning */}

            <hr className="border-gray-100" />

            {/* Step 4: Delivery Details */}
            <div>
              <h3 className="text-2xl font-serif font-bold text-milquu-dark mb-6">Delivery Details</h3>
              <div className="space-y-6">
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-sans font-semibold text-gray-700 mb-2">Full Name</label>
                    <input 
                      required
                      type="text" 
                      name="name"
                      value={formData.name}
                      onChange={handleInputChange}
                      placeholder="Jane Doe"
                      className="w-full bg-gray-50/50 border border-gray-200 rounded-2xl px-6 py-4 outline-none focus:bg-white focus:border-milquu-gold focus:ring-2 focus:ring-milquu-gold/20 transition-all font-sans"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-sans font-semibold text-gray-700 mb-2">Phone Number</label>
                    <input 
                      required
                      type="tel" 
                      name="phone"
                      value={formData.phone}
                      onChange={handleInputChange}
                      placeholder="+91 98765 43210"
                      className="w-full bg-gray-50/50 border border-gray-200 rounded-2xl px-6 py-4 outline-none focus:bg-white focus:border-milquu-gold focus:ring-2 focus:ring-milquu-gold/20 transition-all font-sans"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-sans font-semibold text-gray-700 mb-2">Complete Delivery Address</label>
                  <textarea 
                    required
                    rows="3" 
                    name="address"
                    value={formData.address}
                    onChange={handleInputChange}
                    placeholder="Apartment, Society, Street..."
                    className="w-full bg-gray-50/50 border border-gray-200 rounded-2xl px-6 py-4 outline-none focus:bg-white focus:border-milquu-gold focus:ring-2 focus:ring-milquu-gold/20 transition-all font-sans resize-none"
                  ></textarea>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-sans font-semibold text-gray-700 mb-2">City</label>
                    <select 
                      required
                      name="city"
                      value={formData.city}
                      onChange={handleInputChange}
                      className="w-full bg-gray-50/50 border border-gray-200 rounded-2xl px-6 py-4 outline-none focus:bg-white focus:border-milquu-gold focus:ring-2 focus:ring-milquu-gold/20 transition-all font-sans appearance-none text-gray-700"
                    >
                      <option value="" disabled>Select Delivery Area</option>
                      {serviceAreas.map(area => (
                        <option key={area.slug} value={area.slug}>{area.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-sans font-semibold text-gray-700 mb-2">Pincode</label>
                    <input 
                      required
                      type="text" 
                      name="pincode"
                      value={formData.pincode}
                      onChange={handleInputChange}
                      placeholder="e.g., 400001"
                      className="w-full bg-gray-50/50 border border-gray-200 rounded-2xl px-6 py-4 outline-none focus:bg-white focus:border-milquu-gold focus:ring-2 focus:ring-milquu-gold/20 transition-all font-sans"
                    />
                  </div>
                </div>

              </div>
            </div>

            {/* Step 5: Wallet Payment */}
            <div className="pt-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-6">
                <h3 className="text-2xl font-serif font-bold text-milquu-dark">MilQuuFresh Wallet</h3>
                <span className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-full px-3 py-1 self-start sm:self-auto">
                  ₹0 Delivery · No Minimum Order · 0% GST · Prepaid Wallet
                </span>
              </div>

              <div className="rounded-2xl border-2 border-milquu-gold/40 bg-[#F7FBF4] p-5 sm:p-6 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-milquu-blue/10 text-milquu-blue flex items-center justify-center shrink-0">
                      <Wallet size={24} />
                    </div>
                    <div>
                      <span className="font-bold text-base text-milquu-dark block">
                        Paid Automatically from Your MilQuuFresh Wallet
                      </span>
                      <p className="text-sm text-gray-600 mt-0.5 leading-relaxed">
                        Subscriptions deduct only for delivered mornings from your prepaid wallet. Pause or skip anytime before 9:00 PM IST.
                      </p>
                    </div>
                  </div>
                  {user && walletBalance !== null && (
                    <div className="bg-white rounded-xl border border-gray-200 px-4 py-2.5 text-left sm:text-right shrink-0">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 block">
                        Current Wallet Balance
                      </span>
                      <span className="text-xl font-extrabold text-milquu-blue">
                        ₹{walletBalance.toLocaleString('en-IN')}
                      </span>
                    </div>
                  )}
                </div>

                {user && walletBalance !== null ? (
                  <div className={`rounded-xl px-4 py-3 text-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 ${
                    walletShortfall === 0
                      ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                      : 'bg-amber-50 border border-amber-200 text-amber-900'
                  }`}>
                    {walletShortfall === 0 ? (
                      <span className="font-semibold flex items-center gap-2">
                        <CheckCircle2 size={17} className="text-emerald-600 shrink-0" />
                        Your ₹{walletBalance.toLocaleString('en-IN')} wallet balance covers this plan (₹0 extra due now).
                      </span>
                    ) : (
                      <>
                        <span>
                          Est. monthly plan: <strong>₹{estimatedMonthly.toLocaleString('en-IN')}</strong> · Your wallet has <strong>₹{walletBalance.toLocaleString('en-IN')}</strong>. Clicking <strong>Start Subscription</strong> will top up the remaining <strong>₹{walletShortfall.toLocaleString('en-IN')}</strong> via UPI / Card.
                        </span>
                        <Link
                          to="/account?tab=wallet"
                          className="text-xs font-bold text-milquu-blue hover:underline whitespace-nowrap"
                        >
                          Manage Wallet →
                        </Link>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl bg-blue-50/70 border border-blue-100 px-4 py-3 text-sm text-gray-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <span>
                      Top up your wallet via UPI (PhonePe, Google Pay, CRED) or Card before starting your subscription.
                    </span>
                    <Link
                      to={user ? '/account?tab=wallet' : '/login'}
                      className="text-xs font-bold text-milquu-blue hover:underline whitespace-nowrap"
                    >
                      {user ? 'Go to My Wallet →' : 'Sign in to view balance →'}
                    </Link>
                  </div>
                )}
              </div>
            </div>

            {/* Submit */}
            <div className="pt-6">
              <button 
                type="submit" 
                disabled={isSubmitting}
                className="w-full bg-milquu-blue hover:bg-[#081c36] text-white px-8 py-5 rounded-full flex items-center justify-center space-x-2 transition-all duration-300 shadow-[0_12px_28px_rgba(11,37,69,0.22)] hover:-translate-y-0.5 cursor-pointer disabled:opacity-60 disabled:cursor-wait group/btn"
              >
                <span className="font-sans font-bold uppercase tracking-wide text-base">
                  {isSubmitting ? 'Starting your plan…' : 'Start Subscription'}
                </span>
                <ArrowRight size={20} className="text-[#8CD651] ml-2 group-hover/btn:translate-x-1 transition-transform" />
              </button>
            </div>

          </form>
        </motion.div>

        {/* What the plan includes — real prices, schedule options, and delivery rules */}
        <section className="mt-12 space-y-6" aria-label="About the subscription">
          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-white/80 rounded-3xl p-8 border border-gray-100">
              <h2 className="text-2xl font-serif font-bold text-milquu-dark mb-3">What Your Daily Milk Subscription Includes</h2>
              <p className="text-gray-600 leading-relaxed">
                MilQuuFresh runs a dedicated morning milk route across Navi Mumbai for families who want unhomogenized, farm-direct milk without visiting a shop every morning. Choose between{' '}
                <Link to="/product/premium-cow-milk" className="text-milquu-blue font-semibold hover:underline">Premium Cow Milk</Link>,{' '}
                <Link to="/product/farm-fresh-cow-milk" className="text-milquu-blue font-semibold hover:underline">A2 Gir Cow Milk</Link>, or{' '}
                <Link to="/product/pure-buffalo-milk" className="text-milquu-blue font-semibold hover:underline">Premium Buffalo Milk</Link>{' '}
                in 500 ml or 1 Litre returnable glass bottles.
              </p>
              <ul className="mt-4 space-y-2 text-gray-600 list-disc pl-5">
                <li><strong>Morning delivery window:</strong> Silent doorstep drop between 4:00 AM and 7:00 AM IST.</li>
                <li><strong>Zero hidden charges:</strong> ₹0 delivery fee, no minimum order value, and 0% GST on fresh milk.</li>
                <li><strong>Flexible 9:00 PM IST cut-off:</strong> Pause for travel, skip a single morning, change bottle quantity, or cancel anytime before 9:00 PM for the next morning.</li>
                <li><strong>Transparent prepaid wallet:</strong> Only delivered mornings are deducted from your MilQuuFresh wallet; if a delivery ever fails, the amount is automatically refunded back to your wallet.</li>
                <li><strong>Add fresh dairy anytime:</strong> Pair your milk round with <Link to="/product/fresh-dahi" className="text-milquu-blue font-semibold hover:underline">Fresh Dahi</Link>, <Link to="/product/fresh-paneer" className="text-milquu-blue font-semibold hover:underline">Cow Milk Paneer</Link>, or <Link to="/product/desi-cow-ghee" className="text-milquu-blue font-semibold hover:underline">Bilona Desi Cow Ghee</Link>.</li>
              </ul>
            </div>

            <div className="bg-white/80 rounded-3xl p-8 border border-gray-100">
              <h2 className="text-2xl font-serif font-bold text-milquu-dark mb-3">How to Start in 3 Simple Steps</h2>
              <ol className="space-y-2.5 text-gray-600 list-decimal pl-5">
                <li><strong>Build your plan above:</strong> Pick your milk type, pack size (500 ml or 1 Litre), daily quantity, and delivery schedule (Daily, Alternate Days, or Once a Week).</li>
                <li><strong>Add your Navi Mumbai address:</strong> Sign in with your phone number and enter your flat, wing, society name, and locality.</li>
                <li><strong>Top up your wallet:</strong> Recharge via UPI (PhonePe, Google Pay, CRED) or Card. Plans confirmed before 9:00 PM IST start delivering the very next morning between 4:00 AM and 7:00 AM.</li>
              </ol>

              <h3 className="text-lg font-bold text-milquu-dark mt-6 mb-2">Where We Deliver Every Morning</h3>
              <p className="text-gray-600 leading-relaxed">
                {SERVED_AREAS.map((area, i) => {
                  const page = LOCATION_PAGES.find((l) => l.areaSlug === area.slug);
                  return (
                    <span key={area.slug}>
                      {i > 0 && ', '}
                      {page ? <Link to={page.path} className="text-milquu-blue font-semibold hover:underline">{area.name}</Link> : area.name}
                    </span>
                  );
                })}
                . See our <Link to="/milk-delivery-timings-and-subscription-guide" className="text-milquu-blue font-semibold hover:underline">delivery timings and subscription guide</Link> or explore{' '}
                <Link to="/blog/benefits-of-farm-fresh-milk" className="text-milquu-blue font-semibold hover:underline">farm fresh milk benefits</Link> and our{' '}
                <Link to="/blog/is-low-fat-milk-right-for-you" className="text-milquu-blue font-semibold hover:underline">fresh milk dairy guide</Link>.
              </p>
            </div>
          </div>

          <div className="bg-white/90 rounded-3xl p-8 border border-gray-100">
            <h2 className="text-2xl font-serif font-bold text-milquu-dark mb-2">Subscription Milk &amp; Dairy Price List</h2>
            <p className="text-sm text-gray-600 mb-5">
              Same transparent farm-direct pricing across all 8 Navi Mumbai localities — ₹0 delivery fee, no surge charges, and no long-term lock-in.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b border-gray-200 text-xs uppercase tracking-wider text-gray-500">
                    <th className="py-3 pr-4 font-semibold">Product</th>
                    <th className="py-3 px-4 font-semibold">Available Sizes &amp; Price</th>
                    <th className="py-3 px-4 font-semibold">Best For</th>
                    <th className="py-3 pl-4 font-semibold text-right">Delivery Fee</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-gray-700">
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-milquu-dark">
                      <Link to="/product/premium-cow-milk" className="hover:text-milquu-blue hover:underline">Premium Cow Milk</Link>
                    </td>
                    <td className="py-3 px-4">{milkPrice(COW)}</td>
                    <td className="py-3 px-4">Daily family tea, coffee &amp; light nutrition</td>
                    <td className="py-3 pl-4 text-right font-semibold text-emerald-700">₹0 (Free)</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-milquu-dark">
                      <Link to="/product/farm-fresh-cow-milk" className="hover:text-milquu-blue hover:underline">A2 Gir Cow Milk</Link>
                    </td>
                    <td className="py-3 px-4">{milkPrice(A2)}</td>
                    <td className="py-3 px-4">Easy A2 beta-casein digestion for kids &amp; elders</td>
                    <td className="py-3 pl-4 text-right font-semibold text-emerald-700">₹0 (Free)</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-milquu-dark">
                      <Link to="/product/pure-buffalo-milk" className="hover:text-milquu-blue hover:underline">Premium Buffalo Milk</Link>
                    </td>
                    <td className="py-3 px-4">{milkPrice(BUFFALO)}</td>
                    <td className="py-3 px-4">Thick malai, rich chai, homemade curd &amp; sweets</td>
                    <td className="py-3 pl-4 text-right font-semibold text-emerald-700">₹0 (Free)</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-milquu-dark">
                      <Link to="/product/fresh-dahi" className="hover:text-milquu-blue hover:underline">Fresh Dahi (Curd)</Link>
                    </td>
                    <td className="py-3 px-4">{packPrice('fresh-dahi')}</td>
                    <td className="py-3 px-4">Naturally set probiotic curd for daily meals</td>
                    <td className="py-3 pl-4 text-right font-semibold text-emerald-700">₹0 (Free)</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-milquu-dark">
                      <Link to="/product/fresh-paneer" className="hover:text-milquu-blue hover:underline">Fresh Cow Milk Paneer</Link>
                    </td>
                    <td className="py-3 px-4">{packPrice(PANEER)}</td>
                    <td className="py-3 px-4">Soft, chemical-free paneer made from cow milk</td>
                    <td className="py-3 pl-4 text-right font-semibold text-emerald-700">₹0 (Free)</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-milquu-dark">
                      <Link to="/product/desi-cow-ghee" className="hover:text-milquu-blue hover:underline">Bilona Desi Cow Ghee</Link>
                    </td>
                    <td className="py-3 px-4">{packPrice(GHEE)}</td>
                    <td className="py-3 px-4">Traditional granular (danedar) A2 cow ghee</td>
                    <td className="py-3 pl-4 text-right font-semibold text-emerald-700">₹0 (Free)</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white/80 rounded-3xl p-8 border border-gray-100">
            <h2 className="text-2xl font-serif font-bold text-milquu-dark mb-4">Common Subscription Questions</h2>
            <div className="grid md:grid-cols-2 gap-4 text-sm">
              <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
                <h3 className="font-bold text-milquu-dark mb-1">Can I pause milk delivery when travelling?</h3>
                <p className="text-gray-600 leading-relaxed">
                  Yes. Open your MilQuuFresh account or app and pause or skip any date before 9:00 PM IST. No money is deducted for paused days, and your wallet balance stays safe.
                </p>
              </div>
              <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
                <h3 className="font-bold text-milquu-dark mb-1">Is there any minimum lock-in or monthly commitment?</h3>
                <p className="text-gray-600 leading-relaxed">
                  No. You can start with as little as 500 ml on alternate days, switch between Cow, A2 Gir Cow, and Buffalo milk anytime, or cancel before 9:00 PM IST with zero penalty.
                </p>
              </div>
            </div>
          </div>
        </section>

      </div>
    </div>}</>);
};

export default Subscription;
