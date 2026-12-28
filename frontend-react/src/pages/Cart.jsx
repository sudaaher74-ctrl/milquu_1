import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import { Minus, Plus, Trash2, ArrowLeft, CheckCircle, ArrowRight, ShoppingCart, Wallet } from 'lucide-react';
import DeliverySlotSelector from '../components/cart/DeliverySlotSelector';
import api from '../utils/api';
import SEOHead from '../components/seo/SEOHead';
import { LAUNCH_MESSAGE, useBeforeOpening } from '../utils/launch';
import { trackBeginCheckout, trackPurchase } from '../utils/analytics';

const Cart = () => {
  const beforeOpening = useBeforeOpening();
  const { cartItems, updateQuantity, removeFromCart, clearCart, addToCart } = useCart();
  const [step, setStep] = useState(1); // 1: View Cart, 2: Checkout Form, 3: Success
  const [formData, setFormData] = useState({
    name: '', phone: '', address: '', city: '', pincode: ''
  });
  const { user } = useAuth();
  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [walletBalance, setWalletBalance] = useState(null); // null until known, or signed out
  const [allProducts, setAllProducts] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [selectedSlot, setSelectedSlot] = useState(null); // { id, deliveryDate, window }

  useEffect(() => {
    api.get('/api/products')
      .then(({ data }) => setAllProducts(data))
      .catch(err => console.error(err));
  }, []);

  const userId = user?._id;
  useEffect(() => {
    if (!userId) return undefined;
    let active = true;
    api.get('/api/users/wallet')
      .then(({ data }) => { if (active) setWalletBalance(Number(data?.walletBalance) || 0); })
      .catch(() => { if (active) setWalletBalance(null); });
    return () => { active = false; };
  }, [userId]);

  // Only what can actually be ordered today
  const recommendedProducts = allProducts.filter(p => parseInt(p.stock, 10) > 0 && !cartItems.find(item => item._id === p._id || item.id === p.id));

  // Calculate totals
  const subtotal = cartItems.reduce((total, item) => {
    const priceNum = typeof item.price === 'string' ? parseFloat(item.price.replace(/[^0-9.-]+/g,"")) : item.price;
    return total + (priceNum * item.quantity);
  }, 0);
  
  const deliveryFee = 0; // Free delivery for now
  const total = subtotal + deliveryFee;
  const canUseWallet = Boolean(user) && walletBalance !== null;
  const walletCovers = canUseWallet && walletBalance >= total;

  const loadScript = (src) => {
    return new Promise((resolve) => {
      if (document.querySelector(`script[src="${src}"]`)) {
        return resolve(true);
      }
      const script = document.createElement('script');
      script.src = src;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  // One order at a time: a second tap while the first is on its way (or while
  // the payment sheet is open) would place, or charge for, a second order.
  const setBusy = (busy) => {
    submittingRef.current = busy;
    setSubmitting(busy);
  };

  const handleCheckoutSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current) return;
    setBusy(true);
    let sheetOpen = false;
    try {
      sheetOpen = await submitCheckout();
    } finally {
      if (!sheetOpen) setBusy(false);
    }
  };

  /** Resolves true when the payment sheet is open and will finish the order. */
  const submitCheckout = async () => {

    if (!selectedSlot) {
      alert('Please choose a delivery slot before placing your order.');
      return;
    }

    const nameRegex = /^[A-Za-z\s]+$/;
    if (!nameRegex.test(formData.name)) {
      alert("Please enter a valid name without numbers or special characters.");
      return;
    }
    
    // Checked before any payment is taken, so a typo never leaves a customer
    // charged for an order the server then refuses.
    const digits = String(formData.phone || '').replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
    if (!/^[6-9]\d{9}$/.test(digits)) {
      alert('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (String(formData.address || '').trim().length < 5 || !formData.city) {
      alert('Please enter your full delivery address and city.');
      return;
    }

    if (paymentMethod === 'WALLET' && !walletCovers) {
      alert('Your wallet does not cover this order. Add money or choose another way to pay.');
      return;
    }

    if (paymentMethod === 'COD' || paymentMethod === 'WALLET') {
      await saveOrder(paymentMethod);
    } else {
      const res = await loadScript('https://checkout.razorpay.com/v1/checkout.js');
      
      if (!res) {
        alert('Razorpay SDK failed to load. Are you online? Check if an adblocker is active.');
        return;
      }

      if (!window.Razorpay) {
        alert('Razorpay failed to initialize. Please check your browser settings.');
        return;
      }

      try {
        // Create Razorpay order on backend. The server prices the cart itself;
        // never an amount. The delivery details go too, so the order is placed
        // even if this page is closed right after paying.
        const { data: orderData } = await api.post('/api/payment/orders', {
          items: cartPayload(),
          checkout: {
            name: formData.name,
            phone: formData.phone,
            shippingAddress: shippingAddress(),
            deliverySlot: selectedSlot.id
          }
        });

        if (!orderData || !orderData.id) {
          alert('Failed to initialize payment. Please try again.');
          return;
        }

        // Fetch Razorpay key dynamically
        const key = orderData.key_id || (await api.get('/api/payment/key')).data.key;

        const options = {
          key,
          amount: orderData.amount,
          currency: orderData.currency,
          name: "Milquu Fresh",
          description: "Farm Fresh Milk Delivery",
          order_id: orderData.id,
          handler: async function (response) {
            // The server verifies the signature and the amount itself when
            // the order is placed, so there is no separate verify call.
            await saveOrder('ONLINE', {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature
            });
            setBusy(false);
          },
          modal: { ondismiss: () => setBusy(false) },
          prefill: {
            name: formData.name,
            contact: formData.phone,
            method: paymentMethod !== 'COD' && paymentMethod !== 'ONLINE' ? 'upi' : undefined
          },
          theme: {
            color: paymentMethod === 'PHONEPE' ? "#5f259f" : paymentMethod === 'GPAY' ? "#1a73e8" : paymentMethod === 'CRED' ? "#000000" : "#D3AC67"
          }
        };

        const paymentObject = new window.Razorpay(options);
        paymentObject.on('payment.failed', function (response) {
          alert("Payment Failed: " + response.error.description);
        });
        paymentObject.open();
        return true;

      } catch (error) {
        console.error(error);
        alert(error.response?.data?.message || 'Error connecting to payment gateway.');
      }
    }
  };

  // Cart lines as the server wants them: product and quantity (plus the unit,
  // which picks the 500 ml price). Prices are never sent — the server
  // recomputes every one.
  const cartPayload = () => cartItems.map(item => ({
    product: String(item._id || item.id),
    quantity: item.quantity,
    unit: item.unit || (item.name?.includes('500') ? '500 ml' : '1 Litre'),
    name: item.name
  }));

  const shippingAddress = () => ({
    address: formData.address,
    city: formData.city,
    postalCode: formData.pincode
  });

  const saveOrder = async (method, razorpayDetails = {}) => {
    try {
      const orderData = {
        name: formData.name,
        phone: formData.phone,
        items: cartPayload(),
        shippingAddress: shippingAddress(),
        paymentMethod: method,
        deliverySlot: selectedSlot?.id || 'Morning',
        ...razorpayDetails
      };

      // Guests and signed-in customers alike. It used to post to
      // /api/users/orders, which needs a login and a different payload, so
      // the customer was charged and the order was then rejected.
      await api.post('/api/orders/checkout', orderData);
      trackPurchase({
        transaction_id: razorpayDetails.razorpay_payment_id || `${method}-${Date.now()}`,
        value: total,
        currency: 'INR',
        items: cartItems,
      });
      setStep(3); // Success page
      clearCart();
    } catch (err) {
      console.error(err);
      const message = err.response?.data?.message || 'An error occurred while submitting order.';
      const paymentId = razorpayDetails.razorpay_payment_id;
      alert(paymentId
        ? `${message}\n\nYour payment reference is ${paymentId}. Please share it with us so we can sort this out.`
        : message);
    }
  };

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  if (step === 3) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-[#FDFBF7] to-white pt-24 pb-12 flex items-center justify-center relative overflow-hidden">
        <SEOHead
          title="Order Confirmed | MilQuuFresh"
          description="Your fresh dairy order has been confirmed."
          robots="noindex, nofollow"
        />
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-[0.03] mix-blend-overlay pointer-events-none"></div>
        <motion.div 
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.5, type: 'spring' }}
          className="bg-white/90 backdrop-blur-2xl p-8 sm:p-10 rounded-[2rem] shadow-[0_20px_40px_-15px_rgba(0,0,0,0.1)] border border-white text-center max-w-md mx-4 relative overflow-hidden"
        >
          <div className="absolute inset-0 bg-gradient-to-tr from-milquu-green/5 to-milquu-gold/5 pointer-events-none"></div>
          <div className="relative z-10">
            <motion.div 
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 200, delay: 0.2 }}
              className="w-20 h-20 bg-gradient-to-br from-milquu-green/20 to-milquu-green/5 rounded-full flex items-center justify-center mx-auto mb-6 text-milquu-green shadow-inner"
            >
              <CheckCircle size={40} />
            </motion.div>
            <h2 className="text-3xl font-serif font-bold text-milquu-dark mb-3">Order Confirmed! 🥛</h2>
            <p className="text-gray-600 text-base font-sans mb-6">
            Thank you, {formData.name}. Your order has been placed!
          </p>
          {selectedSlot && (
            <div className="bg-milquu-green/5 border border-milquu-green/20 rounded-xl p-3 mb-4 text-sm">
              <p className="font-bold text-milquu-dark">
                {selectedSlot.id === 'Morning' ? '🌅' : '🌇'} {selectedSlot.id} Delivery
              </p>
              <p className="text-gray-600 text-xs mt-1">
                📅 {selectedSlot.deliveryDate?.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}
              </p>
              <p className="text-gray-600 text-xs">⏰ {selectedSlot.window}</p>
            </div>
          )}
            <Link to="/">
              <button className="bg-milquu-dark hover:bg-milquu-gold text-white px-8 py-3.5 rounded-full font-sans text-sm font-bold transition-all duration-300 shadow-lg hover:shadow-xl hover:-translate-y-0.5 mt-2">
                Return Home
              </button>
            </Link>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#FDFBF7] to-white pt-28 pb-12 relative overflow-hidden">
      <SEOHead
        title="Your Shopping Cart | MilQuuFresh"
        description="Review your fresh dairy order and checkout."
        robots="noindex, nofollow"
      />
      {/* Background Orbs */}
      <div className="absolute top-0 left-0 w-full h-[40vh] pointer-events-none bg-milquu-gold/5 rounded-b-[120px]"></div>
      <div className="absolute top-40 -left-40 w-[600px] h-[600px] rounded-full blur-[120px] bg-milquu-green/10 opacity-40 pointer-events-none"></div>

      <div className="max-w-2xl mx-auto px-4 sm:px-6 relative z-10">
        
        {step === 1 ? (
          <Link to="/products" className="inline-flex items-center text-gray-400 hover:text-milquu-dark font-sans text-sm mb-6 transition-colors">
            <ArrowLeft size={16} className="mr-2" />
            Continue Shopping
          </Link>
        ) : (
          <button onClick={() => setStep(1)} className="inline-flex items-center text-gray-400 hover:text-milquu-dark font-sans text-sm mb-6 transition-colors">
            <ArrowLeft size={16} className="mr-2" />
            Back to Cart
          </button>
        )}

        {cartItems.length === 0 && step === 1 ? (
          <div className="text-center py-12 bg-white/50 backdrop-blur-lg rounded-[24px] border border-white/60 shadow-sm">
            <h2 className="text-xl font-serif text-gray-400 mb-4">Your cart is perfectly empty.</h2>
            <Link to="/products">
              <button className="bg-milquu-gold hover:bg-milquu-green text-white px-6 py-2.5 rounded-full font-sans text-sm font-bold shadow-md transition-colors">
                Explore Farm Fresh Products
              </button>
            </Link>
          </div>
        ) : (
          <div className="bg-white/90 backdrop-blur-2xl p-6 sm:p-8 rounded-[24px] border border-white/60 shadow-xl relative overflow-hidden">
            
            {/* Step Indicator */}
            <div className="flex items-center justify-between mb-8">
              <h1 className="text-2xl font-serif font-bold text-milquu-dark">
                {step === 1 ? 'Your Cart' : 'Checkout'}
              </h1>
              <div className="flex items-center space-x-2 text-sm font-sans">
                <span className={`font-bold ${step === 1 ? 'text-milquu-dark' : 'text-gray-400'}`}>1. Cart</span>
                <span className="text-gray-300">-</span>
                <span className={`font-bold ${step === 2 ? 'text-milquu-dark' : 'text-gray-400'}`}>2. Delivery</span>
              </div>
            </div>

            <AnimatePresence mode="wait">
              {step === 1 && (
                <motion.div 
                  key="step1"
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="space-y-6"
                >
                  {/* Cart Items List */}
                  <div className="space-y-4">
                    <AnimatePresence>
                      {cartItems.map((item) => (
                        <motion.div 
                          key={item._id || item.id}
                          layout
                          initial={{ opacity: 0, height: 0, y: -10 }}
                          animate={{ opacity: 1, height: 'auto', y: 0 }}
                          exit={{ opacity: 0, height: 0, overflow: 'hidden' }}
                          className="flex items-center justify-between border border-gray-100 bg-white/60 hover:bg-white p-4 rounded-2xl mb-3 shadow-sm hover:shadow-md transition-all duration-300"
                        >
                          <div className="flex items-center gap-3 sm:gap-4">
                            <div className="w-12 h-12 sm:w-16 sm:h-16 bg-gray-50 rounded-xl flex-shrink-0 flex items-center justify-center p-1">
                              <img src={item.image} alt={`Image of ${item.name} in the cart`} className="h-full object-contain" />
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <h3 className="text-sm sm:text-base font-serif font-bold text-milquu-dark leading-snug">{item.name}</h3>
                                {item.unit && (
                                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                    item.unit.includes('500') 
                                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' 
                                      : 'bg-blue-100 text-blue-800 border border-blue-300'
                                  }`}>
                                    {item.unit}
                                  </span>
                                )}
                              </div>
                              <p className="text-gray-500 font-sans text-xs mt-0.5">
                                ₹{typeof item.price === 'string' ? parseFloat(item.price.replace(/[^0-9.-]+/g,"")) : item.price} / unit
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-col sm:flex-row items-end sm:items-center gap-2 sm:gap-6">
                            <div className="flex items-center space-x-2 bg-gray-50/80 rounded-full px-2 sm:px-3 py-1 sm:py-1.5 border border-gray-100">
                              <button onClick={() => updateQuantity(item._id || item.id, -1)} className="text-gray-400 hover:text-milquu-dark">
                                <Minus size={14} />
                              </button>
                              <span className="font-sans font-bold text-sm w-4 text-center">{item.quantity}</span>
                              <button onClick={() => updateQuantity(item._id || item.id, 1)} className="text-gray-400 hover:text-milquu-dark">
                                <Plus size={14} />
                              </button>
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="text-sm sm:text-base font-sans font-bold text-milquu-dark">
                                ₹{(typeof item.price === 'string' ? parseFloat(item.price.replace(/[^0-9.-]+/g,"")) : item.price) * item.quantity}
                              </span>
                              <button onClick={() => removeFromCart(item._id || item.id)} className="text-gray-300 hover:text-red-400">
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>

                  {/* Calculations */}
                  <div className="bg-gradient-to-br from-gray-50/80 to-white/90 p-5 rounded-2xl border border-gray-100 font-sans text-sm space-y-2.5 shadow-sm">
                    <div className="flex justify-between text-gray-600">
                      <span>Items Subtotal</span>
                      <span className="font-semibold text-milquu-dark">₹{subtotal}</span>
                    </div>
                    <div className="flex justify-between text-gray-600 items-center">
                      <span>Early Morning Doorstep Delivery</span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-gray-400 line-through text-xs">₹30</span>
                        <span className="font-bold text-xs uppercase px-1.5 py-0.5 rounded bg-green-100 text-green-700">FREE</span>
                      </div>
                    </div>
                    <div className="flex justify-between text-gray-600 items-center">
                      <span>Insulated Fresh Pouch</span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-gray-400 line-through text-xs">₹15</span>
                        <span className="font-bold text-xs uppercase px-1.5 py-0.5 rounded bg-green-100 text-green-700">FREE</span>
                      </div>
                    </div>

                    <div className="bg-green-50/80 border border-green-100/80 rounded-xl p-2.5 flex items-center justify-between text-xs text-green-800 font-medium">
                      <span>🎉 Purity Promise Savings</span>
                      <span className="font-bold text-green-700">You save ₹45</span>
                    </div>

                    <div className="border-t border-gray-200 pt-3 mt-3 flex justify-between items-center">
                      <div>
                        <span className="text-base font-bold text-milquu-dark">Total Amount</span>
                        <p className="text-[11px] text-gray-400">Inclusive of all taxes & delivery</p>
                      </div>
                      <span className="text-2xl font-sans font-bold text-milquu-dark">₹{total}</span>
                    </div>
                  </div>

                  <div className="mb-4 bg-blue-50/70 border border-blue-100 rounded-xl px-3.5 py-2.5 text-[11px] text-gray-700 flex flex-wrap items-center justify-between gap-2">
                    <span><strong className="text-milquu-dark">₹0 Delivery · No Minimum Order</strong> · 0% GST</span>
                    <span className="text-milquu-blue font-semibold">Wallet · UPI · Card · NetBanking · COD</span>
                  </div>

                  {beforeOpening && <p className="mb-3 text-center text-sm text-gray-600">{LAUNCH_MESSAGE}</p>}
                  <button 
                    disabled={beforeOpening}
                    onClick={() => {
                      trackBeginCheckout(cartItems);
                      setStep(2);
                    }}
                    className="w-full bg-milquu-dark hover:bg-milquu-gold text-white px-4 py-3.5 rounded-full font-sans font-bold text-sm transition-colors shadow-md flex items-center justify-center disabled:opacity-50 disabled:pointer-events-none"
                  >
                    Proceed to Checkout <ArrowRight size={16} className="ml-2" />
                  </button>

                  {/* Recommended Products */}
                  {recommendedProducts.length > 0 && (
                    <div className="pt-6 mt-6 border-t border-gray-100">
                      <h3 className="text-lg font-serif font-bold text-milquu-dark mb-4">You Might Also Like</h3>
                      <div className="flex overflow-x-auto gap-4 pb-4 snap-x hide-scrollbar">
                        {recommendedProducts.map(product => {
                          const isMilk = (product.category || '').toLowerCase() === 'milk' || (product.name || '').toLowerCase().includes('milk');
                          const rawPrice = typeof product.price === 'number' ? product.price : parseFloat(String(product.price).replace(/[^0-9.-]+/g, '')) || 0;
                          return (
                            <div key={product._id || product.id} className="min-w-[155px] max-w-[155px] bg-white border border-gray-100 rounded-2xl p-3 snap-start shadow-sm flex flex-col hover:shadow-xl hover:-translate-y-1 transition-all duration-300 group">
                              <img src={product.image} className="h-16 object-contain mx-auto mb-2 drop-shadow-md group-hover:scale-110 transition-transform duration-300" alt={product.name} />
                              <h4 className="font-serif font-bold text-xs text-milquu-dark leading-tight mb-1 line-clamp-1">{product.name}</h4>
                              <p className="text-[10px] text-gray-500 font-sans mb-2">₹{rawPrice} / {product.unit || '1 Litre'}</p>
                              
                              {isMilk ? (
                                <div className="grid grid-cols-2 gap-1 mt-auto">
                                  <button
                                    type="button"
                                    onClick={() => addToCart({
                                      ...product,
                                      _id: `${product._id || product.id}-1L`,
                                      id: `${product.id || product._id}-1L`,
                                      price: rawPrice,
                                      unit: '1 Litre',
                                      name: `${product.name} (1L)`
                                    })}
                                    className="py-1 px-1 bg-blue-50 hover:bg-blue-600 hover:text-white text-blue-700 font-bold text-[10px] rounded-lg border border-blue-200 transition-colors text-center"
                                  >
                                    1L ₹{rawPrice}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => addToCart({
                                      ...product,
                                      _id: `${product._id || product.id}-500ml`,
                                      id: `${product.id || product._id}-500ml`,
                                      price: Math.ceil(rawPrice / 2),
                                      unit: '500 ml',
                                      name: `${product.name} (500 ml)`
                                    })}
                                    className="py-1 px-1 bg-emerald-50 hover:bg-emerald-600 hover:text-white text-emerald-700 font-bold text-[10px] rounded-lg border border-emerald-200 transition-colors text-center"
                                  >
                                    500ml ₹{Math.ceil(rawPrice / 2)}
                                  </button>
                                </div>
                              ) : (
                                <div className="flex justify-between items-center mt-auto">
                                  <span className="font-sans font-bold text-sm text-milquu-dark">₹{rawPrice}</span>
                                  <button 
                                    onClick={() => addToCart(product)} 
                                    className="bg-milquu-green/10 text-milquu-green p-1.5 rounded-full hover:bg-milquu-green hover:text-white transition-colors"
                                  >
                                    <ShoppingCart size={14} />
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </motion.div>
              )}

              {step === 2 && (
                <motion.div 
                  key="step2"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                >
                  <form onSubmit={handleCheckoutSubmit} className="space-y-4">
                    <h4 className="font-serif font-bold text-milquu-dark text-sm mb-3">Delivery Details</h4>
                    
                    {/* Delivery Slot Selector */}
                    <DeliverySlotSelector
                      value={selectedSlot?.id || null}
                      onChange={(id, deliveryDate, window) => setSelectedSlot({ id, deliveryDate, window })}
                    />
                    
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input required type="text" name="name" pattern="[A-Za-z\s]+" title="Name should only contain letters and spaces" placeholder="Full Name" onChange={handleInputChange} className="w-full bg-white/80 border border-gray-200 rounded-xl px-4 py-3 font-sans text-sm focus:outline-none focus:ring-2 focus:ring-milquu-gold/50 shadow-sm transition-all hover:bg-white" />
                      <input required type="tel" name="phone" placeholder="Phone Number" onChange={handleInputChange} className="w-full bg-white/80 border border-gray-200 rounded-xl px-4 py-3 font-sans text-sm focus:outline-none focus:ring-2 focus:ring-milquu-gold/50 shadow-sm transition-all hover:bg-white" />
                    </div>
                    
                    <textarea required name="address" placeholder="Full Delivery Address" onChange={handleInputChange} rows="2" className="w-full bg-white/80 border border-gray-200 rounded-xl px-4 py-3 font-sans text-sm focus:outline-none focus:ring-2 focus:ring-milquu-gold/50 shadow-sm transition-all hover:bg-white resize-none"></textarea>
                    
                    <div className="grid grid-cols-2 gap-3">
                      <select required name="city" value={formData.city} onChange={handleInputChange} className="w-full bg-white/80 border border-gray-200 rounded-xl px-4 py-3 font-sans text-sm focus:outline-none focus:ring-2 focus:ring-milquu-gold/50 shadow-sm transition-all hover:bg-white appearance-none text-gray-600">
                        <option value="" disabled>Select Delivery Area</option>
                        <option value="Panvel">Panvel</option>
                        <option value="New Panvel">New Panvel</option>
                        <option value="Khanda Colony">Khanda Colony</option>
                        <option value="Kamothe">Kamothe</option>
                        <option value="Karanjade">Karanjade</option>
                        <option value="Kharghar">Kharghar</option>
                        <option value="Belapur">Belapur</option>
                        <option value="Nerul">Nerul</option>
                      </select>
                      <input required type="text" name="pincode" placeholder="Pincode" onChange={handleInputChange} className="w-full bg-white/80 border border-gray-200 rounded-xl px-4 py-3 font-sans text-sm focus:outline-none focus:ring-2 focus:ring-milquu-gold/50 shadow-sm transition-all hover:bg-white" />
                    </div>

                    <div className="mt-4 space-y-3">
                      <h4 className="font-serif font-bold text-milquu-dark text-sm mb-2">Payment Method</h4>
                      
                      {canUseWallet && (
                        <label htmlFor="payment-wallet" className={`flex items-center p-4 rounded-2xl border-2 transition-all duration-300 ${paymentMethod === 'WALLET' ? 'bg-milquu-blue/5 border-milquu-blue shadow-md scale-[1.02]' : 'bg-white/60 border-gray-100'} ${walletCovers ? 'cursor-pointer hover:bg-white hover:shadow-md' : 'cursor-not-allowed'}`}>
                          <input
                            id="payment-wallet"
                            type="radio"
                            name="payment"
                            value="WALLET"
                            checked={paymentMethod === 'WALLET'}
                            disabled={!walletCovers}
                            onChange={() => setPaymentMethod('WALLET')}
                            className="mr-4 w-5 h-5 text-milquu-blue focus:ring-milquu-blue"
                          />
                          <div className="flex-1 flex items-center space-x-3 sm:space-x-4">
                            <div className="w-16 h-12 flex items-center justify-center bg-white rounded-lg border border-gray-100 p-2 shadow-sm">
                              <Wallet size={22} className="text-milquu-blue" />
                            </div>
                            <div>
                              <span className="font-bold text-base text-milquu-dark block">MilQuuFresh Wallet</span>
                              {walletCovers ? (
                                <span className="text-sm text-gray-500">Balance ₹{walletBalance.toLocaleString('en-IN')}</span>
                              ) : (
                                <span className="text-sm text-gray-600">
                                  Balance ₹{walletBalance.toLocaleString('en-IN')} — <Link to="/account?tab=wallet" className="font-semibold text-milquu-blue underline">add ₹{Math.ceil(total - walletBalance).toLocaleString('en-IN')}</Link> to use it
                                </span>
                              )}
                            </div>
                          </div>
                        </label>
                      )}

                      <label htmlFor="payment-cod" className={`flex items-center p-4 rounded-2xl border-2 cursor-pointer transition-all duration-300 ${paymentMethod === 'COD' ? 'bg-milquu-gold/5 border-milquu-gold shadow-[0_4px_20px_-4px_rgba(211,172,103,0.3)] scale-[1.02]' : 'bg-white/60 border-gray-100 hover:bg-white hover:shadow-md hover:-translate-y-0.5'}`}>
                        <input 
                          id="payment-cod"
                          type="radio" 
                          name="payment" 
                          value="COD" 
                          checked={paymentMethod === 'COD'}
                          onChange={() => setPaymentMethod('COD')}
                          className="mr-4 w-5 h-5 text-milquu-gold focus:ring-milquu-gold"
                        />
                        <div className="flex-1 flex items-center space-x-3 sm:space-x-4">
                          <div className="w-16 h-12 flex items-center justify-center bg-white rounded-lg border border-gray-100 p-2 shadow-sm">
                            <span className="font-bold text-milquu-dark text-xl">💵</span>
                          </div>
                          <div>
                            <span className="font-bold text-base text-milquu-dark block">Cash on Delivery</span>
                            <span className="text-sm text-gray-500">Pay with cash when milk arrives</span>
                          </div>
                        </div>
                      </label>

                      <label htmlFor="payment-phonepe" className={`flex items-center p-4 rounded-2xl border-2 cursor-pointer transition-all duration-300 ${paymentMethod === 'PHONEPE' ? 'bg-[#5f259f]/5 border-[#5f259f] shadow-[0_4px_20px_-4px_rgba(95,37,159,0.3)] scale-[1.02]' : 'bg-white/60 border-gray-100 hover:bg-white hover:shadow-md hover:-translate-y-0.5'}`}>
                        <input 
                          id="payment-phonepe"
                          type="radio" 
                          name="payment" 
                          value="PHONEPE" 
                          checked={paymentMethod === 'PHONEPE'}
                          onChange={() => setPaymentMethod('PHONEPE')}
                          className="mr-4 w-5 h-5 text-[#5f259f] focus:ring-[#5f259f]"
                        />
                        <div className="flex-1 flex items-center space-x-3 sm:space-x-4">
                          <div className="w-16 h-12 flex items-center justify-center bg-white rounded-lg border border-gray-100 p-1 shadow-sm">
                            <img src="https://download.logo.wine/logo/PhonePe/PhonePe-Logo.wine.png" alt="PhonePe" className="h-full w-full object-contain" />
                          </div>
                          <div>
                            <span className="font-bold text-base text-milquu-dark block">PhonePe</span>
                            <span className="text-sm text-gray-500">Pay directly using PhonePe UPI</span>
                          </div>
                        </div>
                      </label>

                      <label htmlFor="payment-gpay" className={`flex items-center p-4 rounded-2xl border-2 cursor-pointer transition-all duration-300 ${paymentMethod === 'GPAY' ? 'bg-[#1a73e8]/5 border-[#1a73e8] shadow-[0_4px_20px_-4px_rgba(26,115,232,0.3)] scale-[1.02]' : 'bg-white/60 border-gray-100 hover:bg-white hover:shadow-md hover:-translate-y-0.5'}`}>
                        <input 
                          id="payment-gpay"
                          type="radio" 
                          name="payment" 
                          value="GPAY" 
                          checked={paymentMethod === 'GPAY'}
                          onChange={() => setPaymentMethod('GPAY')}
                          className="mr-4 w-5 h-5 text-[#1a73e8] focus:ring-[#1a73e8]"
                        />
                        <div className="flex-1 flex items-center space-x-3 sm:space-x-4">
                          <div className="w-16 h-12 flex items-center justify-center bg-white rounded-lg border border-gray-100 p-1 shadow-sm">
                            <img src="https://pay.google.com/about/static_kcs/images/logos/google-pay-logo.svg" alt="GPay" className="h-full w-full object-contain" />
                          </div>
                          <div>
                            <span className="font-bold text-base text-milquu-dark block">Google Pay</span>
                            <span className="text-sm text-gray-500">Pay directly using GPay UPI</span>
                          </div>
                        </div>
                      </label>

                      <label htmlFor="payment-cred" className={`flex items-center p-4 rounded-2xl border-2 cursor-pointer transition-all duration-300 ${paymentMethod === 'CRED' ? 'bg-black/5 border-black shadow-[0_4px_20px_-4px_rgba(0,0,0,0.3)] scale-[1.02]' : 'bg-white/60 border-gray-100 hover:bg-white hover:shadow-md hover:-translate-y-0.5'}`}>
                        <input 
                          id="payment-cred"
                          type="radio" 
                          name="payment" 
                          value="CRED" 
                          checked={paymentMethod === 'CRED'}
                          onChange={() => setPaymentMethod('CRED')}
                          className="mr-4 w-5 h-5 text-black focus:ring-black"
                        />
                        <div className="flex-1 flex items-center space-x-3 sm:space-x-4">
                          <div className="w-16 h-12 flex items-center justify-center bg-black rounded-lg border border-gray-100 p-2 shadow-sm">
                            <img src="https://cred.club/assets/images/cred-logo-white.svg" alt="CRED"
                              onError={(e) => { e.target.style.display='none'; e.target.nextSibling.style.display='flex'; }}
                              className="h-full w-full object-contain" />
                            <span style={{display:'none'}} className="text-white font-black text-lg tracking-widest">CRED</span>
                          </div>
                          <div>
                            <span className="font-bold text-base text-milquu-dark block">CRED UPI</span>
                            <span className="text-sm text-gray-500">Pay directly using CRED UPI</span>
                          </div>
                        </div>
                      </label>
                    </div>

                    <button 
                      type="submit"
                      disabled={submitting}
                      className="disabled:opacity-60 disabled:cursor-not-allowed w-full bg-milquu-dark hover:bg-milquu-gold text-white px-4 py-3.5 rounded-full font-sans font-bold text-sm transition-colors shadow-md mt-6"
                    >
                      {submitting ? 'Placing your order…' : paymentMethod === 'COD' ? `Place Order (Pay ₹${total} on Delivery)` : paymentMethod === 'WALLET' ? `Pay ₹${total} from Wallet` : `Pay ₹${total} Now`}
                    </button>
                  </form>
                </motion.div>
              )}
            </AnimatePresence>

          </div>
        )}
      </div>
    </div>
  );
};

export default Cart;
