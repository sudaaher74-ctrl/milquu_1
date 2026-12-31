import { scheduleRequest } from '../utils/scheduleRequest';
import SEOHead from '../components/seo/SEOHead';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { LogOut, User, Package, Calendar, Settings, Play, Pause, XCircle, X } from 'lucide-react';
import { motion } from 'framer-motion';
import api from '../utils/api';
import { rechargeWallet, RechargeError } from '../utils/razorpay';
import { canCancelOrder } from '../utils/orderCancel';
import { FALLBACK_AREAS } from './daily/catalogue';

const MyAccount = () => {
  const { user, login, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') || 'profile';
  const activeTab = ['orders', 'wallet', 'subscriptions'].includes(initialTab) ? initialTab : 'profile';
  const setActiveTab = (tab) => setSearchParams({ ...Object.fromEntries(searchParams), tab });
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [draft, setProfileForm] = useState(null);
  const profileForm = draft ?? {
    name: user?.name || '',
    phone: user?.phone || '',
    line1: user?.deliveryAddress?.line1 || user?.address || '',
    line2: user?.deliveryAddress?.line2 || '',
    area: user?.deliveryAddress?.area || '',
  };
  const [subscriptions, setSubscriptions] = useState([]);
  const [loadingSubs, setLoadingSubs] = useState(false);

  const [orders, setOrders] = useState([]);
  const [cancellingId, setCancellingId] = useState(null);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [pauseTarget, setPauseTarget] = useState(null);

  const [wallet, setWallet] = useState({ walletBalance: 0, reservedBalance: 0, withdrawableBalance: 0, transactions: [], withdrawalRequests: [] });
  const [loadingWallet, setLoadingWallet] = useState(false);
  const [rechargeAmount, setRechargeAmount] = useState('');
  const [recharging, setRecharging] = useState(false);
  const [areas, setAreas] = useState(FALLBACK_AREAS);
  const areaName = areas.find((a) => a.slug === user?.deliveryAddress?.area)?.name || user?.deliveryAddress?.area;

  useEffect(() => {
    let live = true;
    api.get('/api/service-areas')
      .then(({ data }) => { if (live && data?.length) setAreas(data); })
      .catch(() => { /* keep FALLBACK_AREAS so the picker still works */ });
    return () => { live = false; };
  }, []);
  
  // Withdrawal Modal States
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [withdrawData, setWithdrawData] = useState({ amount: '', method: 'UPI', upiId: '', accNo: '', ifsc: '', name: '' });
  const [loadingWithdraw, setLoadingWithdraw] = useState(false);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const { data } = await api.put('/api/users/profile', {
        name: profileForm.name,
        phone: profileForm.phone,
        deliveryAddress: {
          ...(user?.deliveryAddress || {}),
          line1: profileForm.line1,
          line2: profileForm.line2,
          area: profileForm.area,
        },
      });
      login({ ...user, ...data });
      setIsEditingProfile(false);
    } catch (err) {
      alert(err.response?.data?.message || 'Could not update profile. Please try again.');
    } finally {
      setSavingProfile(false);
    }
  };

  useEffect(() => {
    if (!user) {
      navigate('/login');
    }
  }, [user, navigate]);

  const fetchSubscriptions = async () => {
    setLoadingSubs(true);
    try {
      const { data } = await api.get('/api/users/subscriptions');
      setSubscriptions(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingSubs(false);
    }
  };

  const fetchOrders = async () => {
    setLoadingOrders(true);
    try {
      const { data } = await api.get('/api/users/orders');
      setOrders(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('fetchOrders error:', err);
      setOrders([]);
    } finally {
      setLoadingOrders(false);
    }
  };

  const fetchWallet = async () => {
    setLoadingWallet(true);
    try {
      const { data } = await api.get('/api/users/wallet');
      setWallet(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingWallet(false);
    }
  };

  useEffect(() => scheduleRequest(() => {
    if (user && activeTab === 'subscriptions') {
      fetchSubscriptions();
    } else if (user && activeTab === 'orders') {
      fetchOrders();
    } else if (user && activeTab === 'wallet') {
      fetchWallet();
    }
  }), [user, activeTab]);

  const handleRecharge = async (e) => {
    e.preventDefault();
    if (recharging) return;
    setRecharging(true);
    try {
      const paid = await rechargeWallet({ amount: rechargeAmount, user });
      if (!paid) return; // customer closed the payment sheet
      setRechargeAmount('');
      fetchWallet();
      alert('Your wallet has been topped up.');
    } catch (err) {
      console.error(err);
      alert(err instanceof RechargeError ? err.message : 'Could not start the payment. Please try again.');
    } finally {
      setRecharging(false);
    }
  };

  const handleWithdrawRequest = async (e) => {
    e.preventDefault();
    if (withdrawData.amount > wallet.withdrawableBalance) {
      alert(`You can only withdraw up to ₹${wallet.withdrawableBalance}`);
      return;
    }
    if (wallet.reservedBalance > 0 && (wallet.walletBalance - withdrawData.amount) < (wallet.reservedBalance * 3)) {
      if (!window.confirm('Warning: Your wallet balance may not be sufficient for upcoming deliveries. Are you sure you want to withdraw?')) {
        return;
      }
    }

    setLoadingWithdraw(true);
    try {
      const payload = {
        amount: Number(withdrawData.amount),
        refundMethod: withdrawData.method,
        upiId: withdrawData.method === 'UPI' ? withdrawData.upiId : undefined,
        bankDetails: withdrawData.method === 'Bank Account' ? {
          accountNumber: withdrawData.accNo,
          ifscCode: withdrawData.ifsc,
          accountName: withdrawData.name
        } : undefined
      };
      await api.post('/api/users/wallet/withdraw', payload);
      alert('Withdrawal request submitted successfully!');
      setShowWithdrawModal(false);
      setWithdrawData({ amount: '', method: 'UPI', upiId: '', accNo: '', ifsc: '', name: '' });
      fetchWallet();
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.message || 'Network error');
    } finally {
      setLoadingWithdraw(false);
    }
  };

  const handleCancelOrder = async (order) => {
    if (!window.confirm(`Cancel this order${order.isPaid ? ` and refund ₹${order.totalPrice}` : ''}? This cannot be undone.`)) return;
    setCancellingId(order._id);
    try {
      const { data } = await api.post(`/api/users/orders/${order._id}/cancel`);
      alert(data.message);
      fetchOrders();
    } catch (err) {
      alert(err.response?.data?.message || 'We could not cancel this order. Please contact us.');
    } finally {
      setCancellingId(null);
    }
  };

  const handleUpdateStatus = async (id, newStatus, pauseStartDate = null, pauseEndDate = null) => {
    try {
      const payload = { status: newStatus };
      if (pauseStartDate) payload.pauseStartDate = pauseStartDate;
      if (pauseEndDate) payload.pauseEndDate = pauseEndDate;
      await api.put(`/api/users/subscriptions/${id}/status`, payload);
      fetchSubscriptions();
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.message || 'Could not update your subscription. Please try again.');
    }
  };

  if (!user) return null;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (<>{<div className="min-h-screen bg-gradient-to-b from-milquu-cream to-white pt-28 pb-20 font-sans relative overflow-hidden">
      {/* Background Orbs */}
      <div className="absolute top-0 left-0 w-full h-[40vh] pointer-events-none bg-milquu-gold/5 rounded-b-[120px]"></div>
      <div className="absolute top-40 -right-40 w-[600px] h-[600px] rounded-full blur-[120px] bg-milquu-green/10 opacity-40 pointer-events-none"></div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        <div className="flex flex-col md:flex-row gap-8">
          
          {/* Sidebar */}
          <div className="w-full md:w-64 flex-shrink-0">
            <div className="bg-white/80 backdrop-blur-xl rounded-[24px] shadow-lg border border-white/60 p-6 mb-6 transition-all hover:shadow-xl relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-br from-white/40 to-transparent pointer-events-none"></div>
              <div className="relative z-10">
              <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center text-milquu-blue mb-4 mx-auto md:mx-0">
                <span className="text-2xl font-bold font-serif">{user?.name?.charAt(0) || 'U'}</span>
              </div>
              <h2 className="text-xl font-bold text-gray-800 text-center md:text-left">{user?.name || 'User'}</h2>
              </div>
            </div>

            <div className="bg-white/80 backdrop-blur-xl rounded-[24px] shadow-lg border border-white/60 overflow-hidden relative">
              <div className="absolute inset-0 bg-gradient-to-br from-white/40 to-transparent pointer-events-none"></div>
              <nav className="flex flex-col space-y-1 p-3 relative z-10">
                <button
                  onClick={() => setActiveTab('profile')}
                  className={`flex items-center px-4 py-3 text-sm font-medium rounded-xl transition-all duration-300 ${
                    activeTab === 'profile' ? 'bg-milquu-blue/10 text-milquu-blue shadow-sm font-bold' : 'text-gray-600 hover:bg-white hover:shadow-sm'
                  }`}
                >
                  <User className="mr-3 h-5 w-5" /> Profile Details
                </button>
                <button
                  onClick={() => setActiveTab('orders')}
                  className={`flex items-center px-4 py-3 text-sm font-medium rounded-xl transition-all duration-300 ${
                    activeTab === 'orders' ? 'bg-milquu-blue/10 text-milquu-blue shadow-sm font-bold' : 'text-gray-600 hover:bg-white hover:shadow-sm'
                  }`}
                >
                  <Package className="mr-3 h-5 w-5" /> Order History
                </button>
                <button
                  onClick={() => setActiveTab('wallet')}
                  className={`flex items-center px-4 py-3 text-sm font-medium rounded-xl transition-all duration-300 ${
                    activeTab === 'wallet' ? 'bg-milquu-blue/10 text-milquu-blue shadow-sm font-bold' : 'text-gray-600 hover:bg-white hover:shadow-sm'
                  }`}
                >
                  <svg className="mr-3 h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                  </svg> My Wallet
                </button>
                <button
                  onClick={() => setActiveTab('subscriptions')}
                  className={`flex items-center px-4 py-3 text-sm font-medium rounded-xl transition-all duration-300 ${
                    activeTab === 'subscriptions' ? 'bg-milquu-blue/10 text-milquu-blue shadow-sm font-bold' : 'text-gray-600 hover:bg-white hover:shadow-sm'
                  }`}
                >
                  <Calendar className="mr-3 h-5 w-5" /> My Subscriptions
                </button>
                <div className="border-t border-gray-100 my-2"></div>
                <button
                  onClick={handleLogout}
                  className="flex items-center px-4 py-3 text-sm font-medium text-red-600 rounded-xl hover:bg-red-50 transition-colors"
                >
                  <LogOut className="mr-3 h-5 w-5" /> Sign Out
                </button>
              </nav>
            </div>
          </div>

          {/* Main Content */}
          <div className="flex-1">
            <motion.div 
              key={activeTab}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="bg-white/90 backdrop-blur-2xl rounded-[2rem] shadow-xl border border-white/60 p-6 sm:p-10 relative overflow-hidden"
            >
              <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/40 to-white/80 pointer-events-none"></div>
              <div className="relative z-10">
              {activeTab === 'profile' && (
                <div>
                  <h3 className="text-2xl font-bold font-serif text-gray-800 mb-6">Profile Information</h3>
                  {isEditingProfile ? (
                    <form onSubmit={handleSaveProfile} className="space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                          <label className="block text-sm font-medium text-gray-500 mb-1">Full Name</label>
                          <input
                            type="text"
                            required
                            value={profileForm.name}
                            onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                            className="w-full bg-white px-4 py-3 rounded-xl border border-gray-200 text-gray-800 font-medium focus:outline-none focus:border-milquu-blue"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-500 mb-1">Email Address</label>
                          <div className="bg-gray-50 px-4 py-3 rounded-xl border border-gray-100 text-gray-500 font-medium">
                            {user?.email || 'Not provided'}
                          </div>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-500 mb-1">Phone Number</label>
                          <input
                            type="tel"
                            value={profileForm.phone}
                            onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                            className="w-full bg-white px-4 py-3 rounded-xl border border-gray-200 text-gray-800 font-medium focus:outline-none focus:border-milquu-blue"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-500 mb-1">Flat / House & Building</label>
                          <input
                            type="text"
                            value={profileForm.line1}
                            onChange={(e) => setProfileForm({ ...profileForm, line1: e.target.value })}
                            placeholder="Flat / House No., Society"
                            className="w-full bg-white px-4 py-3 rounded-xl border border-gray-200 text-gray-800 font-medium focus:outline-none focus:border-milquu-blue"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-500 mb-1">Street / Landmark</label>
                          <input
                            type="text"
                            value={profileForm.line2}
                            onChange={(e) => setProfileForm({ ...profileForm, line2: e.target.value })}
                            placeholder="Street, Landmark"
                            className="w-full bg-white px-4 py-3 rounded-xl border border-gray-200 text-gray-800 font-medium focus:outline-none focus:border-milquu-blue"
                          />
                        </div>
                        <div>
                          <label htmlFor="profile-area" className="block text-sm font-medium text-gray-500 mb-1">Delivery Area</label>
                          <select
                            id="profile-area"
                            value={profileForm.area}
                            onChange={(e) => setProfileForm({ ...profileForm, area: e.target.value })}
                            className="w-full bg-white px-4 py-3 rounded-xl border border-gray-200 text-gray-800 font-medium focus:outline-none focus:border-milquu-blue"
                          >
                            <option value="">Select your area</option>
                            {areas.map((a) => <option key={a.slug} value={a.slug}>{a.name}</option>)}
                          </select>
                        </div>
                      </div>
                      <div className="mt-8 flex justify-end gap-3">
                        <button
                          type="button"
                          onClick={() => setIsEditingProfile(false)}
                          className="bg-white border border-gray-200 text-gray-600 px-6 py-2.5 rounded-xl font-bold hover:bg-gray-50 shadow-sm"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={savingProfile}
                          className="bg-milquu-blue text-white px-6 py-2.5 rounded-xl font-bold hover:bg-blue-700 shadow-sm disabled:opacity-50"
                        >
                          {savingProfile ? 'Saving…' : 'Save Changes'}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                          <label className="block text-sm font-medium text-gray-500 mb-1">Full Name</label>
                          <div className="bg-gray-50 px-4 py-3 rounded-xl border border-gray-100 text-gray-800 font-medium">
                            {user?.name || 'Not provided'}
                          </div>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-500 mb-1">Email Address</label>
                          <div className="bg-gray-50 px-4 py-3 rounded-xl border border-gray-100 text-gray-800 font-medium">
                            {user?.email || 'Not provided'}
                          </div>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-500 mb-1">Phone Number</label>
                          <div className="bg-gray-50 px-4 py-3 rounded-xl border border-gray-100 text-gray-800 font-medium">
                            {user?.phone || 'Not provided'}
                          </div>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-500 mb-1">Delivery Address</label>
                          <div className="bg-gray-50 px-4 py-3 rounded-xl border border-gray-100 text-gray-800 font-medium">
                            {[user?.deliveryAddress?.line1, user?.deliveryAddress?.line2, areaName].filter(Boolean).join(', ') || user?.address || 'Not provided'}
                          </div>
                        </div>
                      </div>
                      <div className="mt-8 flex justify-end">
                        <button
                          type="button"
                          onClick={() => { setProfileForm(null); setIsEditingProfile(true); }}
                          className="bg-white border border-gray-200 text-gray-700 px-6 py-2.5 rounded-xl font-bold hover:bg-gray-50 shadow-sm flex items-center cursor-pointer"
                        >
                          <Settings size={16} className="mr-2" /> Edit Profile
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {activeTab === 'orders' && (
                <div>
                  <h3 className="text-2xl font-bold font-serif text-gray-800 mb-6">Order History</h3>
                  {loadingOrders ? (
                    <div className="flex justify-center py-12">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-milquu-blue"></div>
                    </div>
                  ) : orders.length > 0 ? (
                    <div className="space-y-4">
                      {orders.map(order => {
                        const orderId = order?._id ? String(order._id) : 'unknown';
                        const price = order?.totalPrice || order?.totalAmount || 0;
                        const date = order?.createdAt ? new Date(order.createdAt).toLocaleDateString() : '';
                        const status = order?.isDelivered ? 'Delivered' : (order?.deliveryStatus || 'Pending');
                        const statusClass = { Delivered: 'bg-green-100 text-green-700', Cancelled: 'bg-gray-100 text-gray-600', Failed: 'bg-red-100 text-red-700' }[status] || 'bg-blue-100 text-blue-700';
                        const itemCount = order?.orderItems?.length || order?.items?.length || 0;
                        return (
                          <div key={orderId} className="bg-white/80 border border-gray-200 rounded-2xl p-6 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300">
                            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                              <div>
                                <h4 className="font-bold text-gray-800">Order #{orderId.substring(0,8).toUpperCase()}</h4>
                                <p className="text-sm text-gray-500">₹{price} • {date}</p>
                                <div className="mt-2 flex items-center gap-2">
                                  <span className={`text-xs font-bold px-2 py-1 rounded-md ${statusClass}`}>
                                    {status.toUpperCase()}
                                  </span>
                                  {order?.refundedAmount > 0 && (
                                    <span className="text-xs font-semibold text-gray-600">₹{order.refundedAmount} refunded</span>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-3">
                                <span className="text-sm font-medium text-gray-600 bg-white border border-gray-200 px-3 py-1 rounded-lg">
                                  {itemCount} items
                                </span>
                                {canCancelOrder(order) && (
                                  <button
                                    type="button"
                                    onClick={() => handleCancelOrder(order)}
                                    disabled={cancellingId === order._id}
                                    className="text-sm font-semibold text-red-600 bg-white border border-gray-200 px-3 py-1 rounded-lg hover:bg-red-50 disabled:opacity-50"
                                  >
                                    {cancellingId === order._id ? 'Cancelling…' : 'Cancel order'}
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="text-center py-12 bg-gray-50 rounded-2xl border border-gray-100 border-dashed">
                      <Package size={48} className="mx-auto text-gray-300 mb-4" />
                      <p className="text-gray-500">You haven't placed any orders yet.</p>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'subscriptions' && (
                <div>
                  <h3 className="text-2xl font-bold font-serif text-gray-800 mb-6">Active Subscriptions</h3>
                  {loadingSubs ? (
                    <div className="flex justify-center py-12">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-milquu-blue"></div>
                    </div>
                  ) : subscriptions.length > 0 ? (
                    <div className="space-y-4">
                      {subscriptions.map(sub => (
                        <div key={sub._id} className="bg-white/80 border border-gray-200 rounded-2xl p-6 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300">
                          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                            <div>
                              <h4 className="font-bold text-gray-800">{sub.name || 'Milk Subscription'}</h4>
                              <p className="text-sm text-gray-500 capitalize">{sub.frequency} Delivery • ₹{sub.totalAmount}/delivery</p>
                              <div className="mt-2 flex items-center gap-2">
                                <span className={`text-xs font-bold px-2 py-1 rounded-md ${
                                  sub.status === 'Active' ? 'bg-green-100 text-green-700' : 
                                  sub.status === 'Paused' ? 'bg-yellow-100 text-yellow-700' : 
                                  'bg-red-100 text-red-700'
                                }`}>
                                  {sub.status.toUpperCase()}
                                </span>
                              </div>
                            </div>
                            <div className="flex gap-2 w-full md:w-auto">
                              {(sub.status === 'Paused' || sub.status === 'Cancelled') && (
                                <button 
                                  onClick={() => handleUpdateStatus(sub._id, 'Active')}
                                  className="flex-1 md:flex-none flex items-center justify-center bg-white border border-gray-200 text-green-600 px-4 py-2 rounded-lg font-semibold hover:bg-green-50 shadow-sm"
                                >
                                  <Play size={16} className="mr-2" /> Continue
                                </button>
                              )}
                              
                              {sub.status === 'Active' && (
                                <button 
                                  onClick={() => setPauseTarget({ id: sub._id, startDate: '', endDate: '' })}
                                  className="flex-1 md:flex-none flex items-center justify-center bg-white border border-gray-200 text-yellow-600 px-4 py-2 rounded-lg font-semibold hover:bg-yellow-50 shadow-sm"
                                >
                                  <Pause size={16} className="mr-2" /> Pause
                                </button>
                              )}

                              {sub.status !== 'Cancelled' && (
                                <button 
                                  onClick={() => handleUpdateStatus(sub._id, 'Cancelled')}
                                  className="flex-1 md:flex-none flex items-center justify-center bg-white border border-gray-200 text-red-600 px-4 py-2 rounded-lg font-semibold hover:bg-red-50 shadow-sm"
                                >
                                  <XCircle size={16} className="mr-2" /> Cancel
                                </button>
                              )}
                            </div>
                          </div>
                          
                          {/* Pause Dates Form */}
                          {pauseTarget?.id === sub._id && (
                            <div className="mt-4 bg-yellow-50 border border-yellow-200 rounded-xl p-4">
                              <h5 className="font-bold text-yellow-800 mb-2">Pause Subscription (Vacation Mode)</h5>
                              <div className="flex flex-col md:flex-row gap-4 mb-4">
                                <div className="flex-1">
                                  <label className="block text-xs font-semibold text-yellow-700 mb-1">Pause Start Date</label>
                                  <input 
                                    type="date" 
                                    min={new Date().toISOString().split('T')[0]}
                                    value={pauseTarget.startDate}
                                    onChange={(e) => setPauseTarget({ ...pauseTarget, startDate: e.target.value })}
                                    className="w-full px-3 py-2 border border-yellow-300 bg-white rounded-lg focus:ring-2 focus:ring-yellow-400 focus:outline-none"
                                  />
                                </div>
                                <div className="flex-1">
                                  <label className="block text-xs font-semibold text-yellow-700 mb-1">Pause End Date</label>
                                  <input 
                                    type="date" 
                                    min={pauseTarget.startDate || new Date().toISOString().split('T')[0]}
                                    value={pauseTarget.endDate}
                                    onChange={(e) => setPauseTarget({ ...pauseTarget, endDate: e.target.value })}
                                    className="w-full px-3 py-2 border border-yellow-300 bg-white rounded-lg focus:ring-2 focus:ring-yellow-400 focus:outline-none"
                                  />
                                </div>
                              </div>
                              <div className="flex justify-end gap-2">
                                <button 
                                  onClick={() => setPauseTarget(null)}
                                  className="px-4 py-2 text-sm font-semibold text-gray-600 hover:text-gray-800"
                                >
                                  Cancel
                                </button>
                                <button 
                                  disabled={!pauseTarget.startDate || !pauseTarget.endDate}
                                  onClick={() => {
                                    handleUpdateStatus(sub._id, 'Paused', pauseTarget.startDate, pauseTarget.endDate);
                                    setPauseTarget(null);
                                  }}
                                  className="px-4 py-2 text-sm font-bold text-white bg-yellow-500 rounded-lg hover:bg-yellow-600 disabled:opacity-50"
                                >
                                  Confirm Pause
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-12 bg-gray-50 rounded-2xl border border-gray-100 border-dashed">
                      <Calendar size={48} className="mx-auto text-gray-300 mb-4" />
                      <p className="text-gray-500">You don't have any active milk subscriptions.</p>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'wallet' && (
                <div>
                  <h3 className="text-2xl font-bold font-serif text-gray-800 mb-6">My Wallet</h3>
                  {loadingWallet ? (
                    <div className="flex justify-center py-12">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-milquu-blue"></div>
                    </div>
                  ) : (
                    <div>
                      {/* Wallet Balance Cards */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                        <div className="relative overflow-hidden bg-gradient-to-br from-[#0B2545] to-[#163D6B] p-6 rounded-3xl shadow-lg text-white flex flex-col justify-between hover:shadow-xl transition-shadow group">
                          <div className="absolute top-0 right-0 w-32 h-32 bg-[#5FA829] opacity-25 rounded-full blur-2xl group-hover:scale-110 transition-transform"></div>
                          <p className="text-slate-200 text-sm font-medium mb-2 relative z-10">Current Balance</p>
                          <h2 className="text-4xl font-bold relative z-10">₹{wallet.walletBalance}</h2>
                        </div>
                        
                        <div className="relative overflow-hidden bg-white/80 backdrop-blur-md border border-gray-200 p-6 rounded-3xl shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
                          <p className="text-gray-500 text-sm font-medium mb-2">Reserved Amount</p>
                          <div className="flex items-end gap-2">
                            <h2 className="text-4xl font-bold text-gray-800">₹{wallet.reservedBalance}</h2>
                            <span className="text-xs text-gray-400 mb-1 cursor-help" title="For active subscriptions & pending orders">ⓘ</span>
                          </div>
                        </div>

                        <div className="relative overflow-hidden bg-gradient-to-br from-green-50 to-green-100/50 border border-green-200 p-6 rounded-3xl shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
                          <p className="text-green-700 text-sm font-medium mb-2">Withdrawable Balance</p>
                          <h2 className="text-4xl font-bold text-green-800">₹{wallet.withdrawableBalance}</h2>
                          <button 
                            onClick={() => setShowWithdrawModal(true)}
                            className="mt-4 w-full bg-white text-green-700 border border-green-200 text-sm py-2 rounded-xl hover:bg-green-50 font-bold transition-colors shadow-sm"
                          >
                            Withdraw Money
                          </button>
                        </div>
                      </div>

                      {/* Recharge Form with Quick Preset Chips */}
                      <div className="bg-gradient-to-br from-white to-gray-50/70 border border-gray-100 p-6 rounded-3xl shadow-sm mb-8">
                        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4">
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="text-lg font-bold text-gray-800">Add Money to Wallet</h4>
                              <span className="text-[10px] font-bold uppercase tracking-wider bg-blue-50 text-milquu-blue px-2 py-0.5 rounded-full border border-blue-100">
                                ⚡ Instant Razorpay
                              </span>
                            </div>
                            <p className="text-xs text-gray-500 mt-1">Keep your balance topped up for hassle-free daily milk deliveries.</p>
                          </div>
                        </div>

                        {/* Quick Preset Amount Chips */}
                        <div className="flex flex-wrap items-center gap-2 mb-4">
                          <span className="text-xs font-semibold text-gray-400 mr-1">Quick Top-Up:</span>
                          {[500, 1000, 2000].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => setRechargeAmount(String(preset))}
                              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                                rechargeAmount === String(preset)
                                  ? 'bg-milquu-blue text-white shadow-md shadow-blue-500/20'
                                  : 'bg-white border border-gray-200 text-gray-700 hover:border-milquu-blue hover:text-milquu-blue'
                              }`}
                            >
                              + ₹{preset}
                              {preset === 1000 && <span className="ml-1 text-[9px] opacity-80 font-normal">(Popular)</span>}
                            </button>
                          ))}
                        </div>

                        <form onSubmit={handleRecharge} className="flex flex-col sm:flex-row gap-3">
                          <div className="relative flex-grow max-w-sm">
                            <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400 font-bold">
                              ₹
                            </span>
                            <input 
                              type="number" 
                              required 
                              min="100" 
                              placeholder="Enter custom amount" 
                              value={rechargeAmount}
                              onChange={(e) => setRechargeAmount(e.target.value)}
                              className="pl-8 pr-4 py-3 rounded-xl text-gray-800 outline-none w-full focus:ring-2 focus:ring-milquu-blue/30 border border-gray-200 bg-white font-semibold text-sm shadow-sm"
                            />
                          </div>
                          <button 
                            type="submit" 
                            disabled={recharging}
                            className="disabled:opacity-60 bg-milquu-gold text-white px-7 py-3 rounded-xl font-bold hover:bg-milquu-green active:scale-98 transition-all shadow-md shadow-milquu-gold/25 whitespace-nowrap text-sm cursor-pointer"
                          >
                            Recharge Now
                          </button>
                        </form>
                      </div>

                      {/* Withdrawal Tracking */}
                      {wallet.withdrawalRequests && wallet.withdrawalRequests.length > 0 && (
                        <div className="mb-8">
                          <h4 className="text-lg font-bold text-gray-800 mb-4">Refund Requests</h4>
                          <div className="space-y-3">
                            {wallet.withdrawalRequests.map(req => (
                              <div key={req._id} className="flex flex-col md:flex-row justify-between items-start md:items-center bg-orange-50 p-4 rounded-xl border border-orange-100 gap-2">
                                <div>
                                  <p className="font-semibold text-gray-800">Withdrawal to {req.refundMethod}</p>
                                  <p className="text-xs text-gray-500">{new Date(req.createdAt).toLocaleString()} • ID: {req._id.substring(0, 8)}</p>
                                </div>
                                <div className="text-right flex items-center gap-4 w-full md:w-auto justify-between md:justify-end">
                                  <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                                    req.status === 'Completed' ? 'bg-green-100 text-green-700' :
                                    req.status === 'Rejected' ? 'bg-red-100 text-red-700' :
                                    'bg-orange-200 text-orange-800'
                                  }`}>
                                    {req.status}
                                  </span>
                                  <p className="font-bold text-gray-800">₹{req.amount}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Transaction History */}
                      <h4 className="text-lg font-bold text-gray-800 mb-4">Transaction History</h4>
                      {wallet.transactions && wallet.transactions.length > 0 ? (
                        <div className="space-y-3">
                          {wallet.transactions.map(txn => (
                            <div key={txn._id} className="flex justify-between items-center bg-gray-50 p-4 rounded-xl border border-gray-100">
                              <div className="flex items-center gap-4">
                                <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold ${txn.type === 'credit' ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'}`}>
                                  {txn.type === 'credit' ? '+' : '-'}
                                </div>
                                <div>
                                  <p className="font-semibold text-gray-800">{txn.description}</p>
                                  <p className="text-xs text-gray-500">{new Date(txn.createdAt).toLocaleString()}</p>
                                </div>
                              </div>
                              <div className="text-right">
                                <p className={`font-bold ${txn.type === 'credit' ? 'text-green-600' : 'text-red-600'}`}>
                                  {txn.type === 'credit' ? '+' : '-'} ₹{txn.amount}
                                </p>
                                <p className="text-xs text-gray-500">Bal: ₹{txn.balanceAfter}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-xl border border-dashed border-gray-200">
                          No transactions yet. Recharge your wallet to get started!
                        </div>
                      )}
                    </div>
                  )}

                  {/* Withdrawal Modal */}
                  {showWithdrawModal && (
                    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                      <div className="bg-white rounded-3xl p-6 md:p-8 w-full max-w-md shadow-2xl relative">
                        <button onClick={() => setShowWithdrawModal(false)} className="absolute top-6 right-6 text-gray-400 hover:text-gray-800">
                          <X className="w-6 h-6" />
                        </button>
                        <h2 className="text-2xl font-bold text-gray-800 mb-6 font-serif">Withdraw Funds</h2>
                        
                        <div className="mb-6 p-4 bg-green-50 text-green-800 rounded-xl flex justify-between items-center border border-green-200">
                          <span className="text-sm">Withdrawable Balance</span>
                          <span className="font-bold text-xl">₹{wallet.withdrawableBalance}</span>
                        </div>

                        <form onSubmit={handleWithdrawRequest} className="space-y-4">
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Amount to Withdraw (₹)</label>
                            <input 
                              type="number" 
                              required 
                              min="1"
                              max={wallet.withdrawableBalance}
                              value={withdrawData.amount}
                              onChange={(e) => setWithdrawData({...withdrawData, amount: e.target.value})}
                              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-milquu-blue outline-none"
                              placeholder="Enter amount"
                            />
                          </div>

                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Refund Method</label>
                            <select 
                              value={withdrawData.method}
                              onChange={(e) => setWithdrawData({...withdrawData, method: e.target.value})}
                              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-milquu-blue outline-none bg-white"
                            >
                              <option value="UPI">UPI</option>
                              <option value="Bank Account">Bank Transfer</option>
                            </select>
                          </div>

                          {withdrawData.method === 'UPI' && (
                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-1">UPI ID</label>
                              <input 
                                type="text" 
                                required 
                                value={withdrawData.upiId}
                                onChange={(e) => setWithdrawData({...withdrawData, upiId: e.target.value})}
                                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-milquu-blue outline-none"
                                placeholder="example@upi"
                              />
                            </div>
                          )}

                          {withdrawData.method === 'Bank Account' && (
                            <div className="space-y-3">
                              <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Account Number</label>
                                <input 
                                  type="text" 
                                  required 
                                  value={withdrawData.accNo}
                                  onChange={(e) => setWithdrawData({...withdrawData, accNo: e.target.value})}
                                  className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-milquu-blue outline-none"
                                  placeholder="00000000000"
                                />
                              </div>
                              <div className="flex gap-3">
                                <div className="w-1/2">
                                  <label className="block text-sm font-medium text-gray-700 mb-1">IFSC Code</label>
                                  <input 
                                    type="text" 
                                    required 
                                    value={withdrawData.ifsc}
                                    onChange={(e) => setWithdrawData({...withdrawData, ifsc: e.target.value})}
                                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-milquu-blue outline-none"
                                    placeholder="HDFC0001234"
                                  />
                                </div>
                                <div className="w-1/2">
                                  <label className="block text-sm font-medium text-gray-700 mb-1">Account Name</label>
                                  <input 
                                    type="text" 
                                    required 
                                    value={withdrawData.name}
                                    onChange={(e) => setWithdrawData({...withdrawData, name: e.target.value})}
                                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-milquu-blue outline-none"
                                    placeholder="John Doe"
                                  />
                                </div>
                              </div>
                            </div>
                          )}

                          <button 
                            type="submit" 
                            disabled={loadingWithdraw}
                            className={`w-full py-3 mt-4 rounded-xl font-bold text-white shadow-md transition-colors ${loadingWithdraw ? 'bg-gray-400 cursor-not-allowed' : 'bg-milquu-blue hover:bg-blue-700'}`}
                          >
                            {loadingWithdraw ? 'Processing...' : `Withdraw ₹${withdrawData.amount || '0'}`}
                          </button>
                          <p className="text-xs text-center text-gray-500 mt-2">Refunds take 3-5 business days to process. <a href="/refund-policy" className="text-milquu-blue hover:underline">Read Policy</a></p>
                        </form>
                      </div>
                    </div>
                  )}

                </div>
              )}
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </div>}<SEOHead title="Your Account | MilQuuFresh" description="Manage your MilQuuFresh orders, subscription and wallet." robots="noindex, follow" /></>);
};

export default MyAccount;
