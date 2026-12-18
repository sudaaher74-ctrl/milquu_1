import { scheduleRequest } from '../../utils/scheduleRequest';
import { useEffect, useState } from 'react';
import {
  Clock,
  CheckCircle2,
  FileText,
  Search,
  RefreshCw,
  RotateCcw,
  Wallet,
  CreditCard,
  Plus,
  X
} from 'lucide-react';
import api from '../../utils/api.js';
import toast from '../../utils/toast';

const formatINR = (n = 0) => `₹${Math.round((Number(n) || 0) * 100) / 100}`.replace(/(\d)(?=(\d\d)+\d(\.|$))/g, '$1,');

const AdminWithdrawals = () => {
  const [activeTab, setActiveTab] = useState('orders'); // 'orders' | 'withdrawals'
  const [requests, setRequests] = useState([]);
  const [orderRefunds, setOrderRefunds] = useState([]);
  const [refundableOrders, setRefundableOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [processingId, setProcessingId] = useState(null);

  // Issue Refund Modal State
  const [showRefundModal, setShowRefundModal] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [refundAmount, setRefundAmount] = useState('');
  const [refundMethod, setRefundMethod] = useState('Wallet Credit');
  const [refundReason, setRefundReason] = useState('');
  const [submittingRefund, setSubmittingRefund] = useState(false);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [wRes, oRes] = await Promise.all([
        api.get('/api/admin/withdrawals').catch(() => ({ data: [] })),
        api.get('/api/admin/refunds/orders').catch(() => ({ data: { refunds: [], refundableOrders: [] } }))
      ]);
      setRequests(Array.isArray(wRes.data) ? wRes.data : []);
      setOrderRefunds(oRes.data?.refunds || []);
      setRefundableOrders(oRes.data?.refundableOrders || []);
    } catch (err) {
      console.error(err);
      toast.error('Error loading refund data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => scheduleRequest(fetchAll), []);

  const selectedOrder = refundableOrders.find((o) => o._id === selectedOrderId) || null;
  const selectedMaxRefundable = selectedOrder
    ? Math.max(
        0,
        (selectedOrder.isPaid ? selectedOrder.totalPrice : selectedOrder.creditPaidAmount || 0) -
          (selectedOrder.refundedAmount || 0)
      )
    : 0;

  const handleSelectOrder = (orderId) => {
    setSelectedOrderId(orderId);
    const ord = refundableOrders.find((o) => o._id === orderId);
    if (ord) {
      const max = Math.max(
        0,
        (ord.isPaid ? ord.totalPrice : ord.creditPaidAmount || 0) - (ord.refundedAmount || 0)
      );
      setRefundAmount(String(max));
      setRefundMethod(ord.user ? 'Wallet Credit' : 'Cash/UPI Adjustment');
    } else {
      setRefundAmount('');
    }
  };

  const handleIssueRefund = async (e) => {
    e.preventDefault();
    if (!selectedOrderId) return toast.error('Select a paid order to refund');
    if (!refundReason.trim()) return toast.error('Enter a refund reason');

    setSubmittingRefund(true);
    try {
      const { data } = await api.post('/api/admin/refunds/orders', {
        orderId: selectedOrderId,
        amount: Number(refundAmount),
        method: refundMethod,
        reason: refundReason.trim()
      });
      toast.success(data.message || 'Refund processed');
      setShowRefundModal(false);
      setSelectedOrderId('');
      setRefundAmount('');
      setRefundReason('');
      fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to issue refund');
    } finally {
      setSubmittingRefund(false);
    }
  };

  const handleUpdateStatus = async (id, status) => {
    let remarks = '';
    if (status === 'Rejected') {
      remarks = prompt('Enter reason for rejection:');
      if (remarks === null) return;
    } else {
      if (!window.confirm(`Are you sure you want to mark this withdrawal request as ${status}?`)) return;
    }

    setProcessingId(id);
    try {
      await api.put(`/api/admin/withdrawals/${id}/status`, { status, adminRemarks: remarks });
      toast.success(`Status updated to ${status}`);
      fetchAll();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Error updating status');
    } finally {
      setProcessingId(null);
    }
  };

  const filteredRequests = requests.filter(
    (req) =>
      (req.user?.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (req.user?.phone || '').includes(searchTerm) ||
      (req.status || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (req.refundMethod || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredOrderRefunds = orderRefunds.filter(
    (r) =>
      (r.customerName || r.user?.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (r.reason || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (r.method || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      String(r.order || '').includes(searchTerm)
  );

  const totalPendingWithdrawals = requests
    .filter((r) => ['Pending', 'Under Review'].includes(r.status))
    .reduce((sum, r) => sum + (r.amount || 0), 0);
  const totalProcessedWithdrawals = requests
    .filter((r) => ['Approved', 'Completed'].includes(r.status))
    .reduce((sum, r) => sum + (r.amount || 0), 0);
  const totalOrderRefunds = orderRefunds.reduce((sum, r) => sum + (r.amount || 0), 0);

  return (
    <div className="w-full pb-10 space-y-6 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-semibold text-slate-950 tracking-tight">
            Refunds &amp; Withdrawals
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
            Issue instant Wallet Credit or Razorpay refunds for orders, and approve customer UPI/bank withdrawals.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchAll}
            className="px-3.5 py-2 bg-white border border-black/5 hover:bg-stone-100 text-slate-700 rounded-full text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
          <button
            onClick={() => setShowRefundModal(true)}
            className="px-4 py-2 bg-[#111111] text-white rounded-full text-xs font-semibold hover:bg-slate-800 transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} /> Issue Order Refund
          </button>
        </div>
      </div>

      {/* Borderless KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 py-2 px-1">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 text-stone-400">
            <RotateCcw size={16} />
            <span className="text-xs font-medium text-stone-500">Order Refunds Issued</span>
          </div>
          <span className="text-2xl sm:text-3xl font-semibold text-slate-950 tabular-nums tracking-tight">
            {formatINR(totalOrderRefunds)}
          </span>
          <span className="text-[11px] text-stone-400">{orderRefunds.length} refund records</span>
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 text-stone-400">
            <Clock size={16} />
            <span className="text-xs font-medium text-stone-500">Pending Withdrawals</span>
          </div>
          <span className="text-2xl sm:text-3xl font-semibold text-amber-700 tabular-nums tracking-tight">
            {formatINR(totalPendingWithdrawals)}
          </span>
          <span className="text-[11px] text-stone-400">Awaiting UPI / Bank payout</span>
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 text-stone-400">
            <CheckCircle2 size={16} />
            <span className="text-xs font-medium text-stone-500">Processed Withdrawals</span>
          </div>
          <span className="text-2xl sm:text-3xl font-semibold text-emerald-700 tabular-nums tracking-tight">
            {formatINR(totalProcessedWithdrawals)}
          </span>
          <span className="text-[11px] text-stone-400">Approved &amp; completed</span>
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 text-stone-400">
            <FileText size={16} />
            <span className="text-xs font-medium text-stone-500">Refundable Paid Orders</span>
          </div>
          <span className="text-2xl sm:text-3xl font-semibold text-slate-950 tabular-nums tracking-tight">
            {refundableOrders.length}
          </span>
          <span className="text-[11px] text-stone-400">Eligible for instant credit</span>
        </div>
      </div>

      {/* Main Card */}
      <div className="bg-white rounded-3xl border border-black/5 overflow-hidden">
        {/* Toolbar + Tabs */}
        <div className="p-5 border-b border-black/5 flex flex-col md:flex-row justify-between items-stretch md:items-center gap-4">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('orders')}
              className={`px-4 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeTab === 'orders'
                  ? 'bg-[#111111] text-white'
                  : 'bg-[#F6F5F3] text-slate-600 hover:bg-stone-200/70'
              }`}
            >
              <Wallet size={14} /> Order Refunds ({orderRefunds.length})
            </button>
            <button
              onClick={() => setActiveTab('withdrawals')}
              className={`px-4 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeTab === 'withdrawals'
                  ? 'bg-[#111111] text-white'
                  : 'bg-[#F6F5F3] text-slate-600 hover:bg-stone-200/70'
              }`}
            >
              <CreditCard size={14} /> Wallet Withdrawals ({requests.length})
            </button>
          </div>

          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search customer, order, or reason..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-[#F6F5F3] rounded-full text-xs outline-none border border-transparent focus:border-black/15"
            />
          </div>
        </div>

        {/* Tab 1: Order Refunds */}
        {activeTab === 'orders' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="text-[11px] font-medium text-stone-400 border-b border-black/5">
                  <th className="py-3.5 px-6">Date</th>
                  <th className="py-3.5 px-6">Customer</th>
                  <th className="py-3.5 px-6">Order</th>
                  <th className="py-3.5 px-6">Method</th>
                  <th className="py-3.5 px-6">Reason</th>
                  <th className="py-3.5 px-6 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5">
                {loading ? (
                  <tr>
                    <td colSpan="6" className="py-10 text-center text-stone-400">Loading refunds...</td>
                  </tr>
                ) : filteredOrderRefunds.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-12 text-center text-stone-400">
                      No order refunds issued yet. Click &ldquo;Issue Order Refund&rdquo; to credit a customer&apos;s wallet or refund via Razorpay.
                    </td>
                  </tr>
                ) : (
                  filteredOrderRefunds.map((r) => (
                    <tr key={r._id} className="hover:bg-stone-50/60">
                      <td className="py-3.5 px-6 text-stone-500 whitespace-nowrap">
                        {new Date(r.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </td>
                      <td className="py-3.5 px-6 font-medium text-slate-900">
                        {r.user?.name || r.customerName || 'Customer'}
                      </td>
                      <td className="py-3.5 px-6 font-mono text-stone-600">
                        #{String(r.order || '').slice(-6)}
                      </td>
                      <td className="py-3.5 px-6">
                        <span className="px-2.5 py-0.5 rounded-full bg-stone-100 text-slate-700 text-[11px] font-medium">
                          {r.method}
                        </span>
                        {r.razorpayRefundId && (
                          <div className="text-[10px] font-mono text-stone-400 mt-0.5">{r.razorpayRefundId}</div>
                        )}
                      </td>
                      <td className="py-3.5 px-6 text-stone-600 max-w-xs truncate">{r.reason}</td>
                      <td className="py-3.5 px-6 text-right font-semibold text-emerald-700 tabular-nums">
                        {formatINR(r.amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          /* Tab 2: Wallet Withdrawals */
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="text-[11px] font-medium text-stone-400 border-b border-black/5">
                  <th className="py-3.5 px-6">Date</th>
                  <th className="py-3.5 px-6">Customer</th>
                  <th className="py-3.5 px-6">Amount</th>
                  <th className="py-3.5 px-6">Payout Details</th>
                  <th className="py-3.5 px-6">Status</th>
                  <th className="py-3.5 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5">
                {loading ? (
                  <tr>
                    <td colSpan="6" className="py-10 text-center text-stone-400">Loading withdrawal requests...</td>
                  </tr>
                ) : filteredRequests.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-12 text-center text-stone-400">No withdrawal requests found.</td>
                  </tr>
                ) : (
                  filteredRequests.map((req) => (
                    <tr key={req._id} className="hover:bg-stone-50/60">
                      <td className="py-3.5 px-6 text-stone-500 whitespace-nowrap">
                        {new Date(req.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </td>
                      <td className="py-3.5 px-6">
                        <p className="font-semibold text-slate-900">{req.user?.name || 'Unknown'}</p>
                        <p className="text-[11px] text-stone-400">{req.user?.phone || ''}</p>
                        <p className="text-[11px] text-emerald-700 font-medium">Wallet: {formatINR(req.user?.walletBalance || 0)}</p>
                      </td>
                      <td className="py-3.5 px-6 font-semibold text-slate-950 tabular-nums">
                        {formatINR(req.amount)}
                      </td>
                      <td className="py-3.5 px-6">
                        <span className="inline-block px-2 py-0.5 bg-stone-100 rounded-full text-[11px] font-medium mb-1">
                          {req.refundMethod}
                        </span>
                        {req.refundMethod === 'UPI' ? (
                          <p className="font-mono text-[11px] text-stone-600">{req.upiId}</p>
                        ) : (
                          <div className="text-[11px] text-stone-600">
                            <p>{req.bankDetails?.accountName}</p>
                            <p className="font-mono">A/C: {req.bankDetails?.accountNumber}</p>
                            <p className="font-mono">IFSC: {req.bankDetails?.ifscCode}</p>
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-6">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                            req.status === 'Pending' || req.status === 'Under Review'
                              ? 'bg-amber-50 text-amber-800'
                              : req.status === 'Approved' || req.status === 'Completed'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {req.status}
                        </span>
                        {req.adminRemarks && (
                          <p className="text-[11px] text-stone-400 mt-1 max-w-[160px] truncate">{req.adminRemarks}</p>
                        )}
                      </td>
                      <td className="py-3.5 px-6 text-right space-x-2">
                        {(req.status === 'Pending' || req.status === 'Under Review') && (
                          <>
                            <button
                              disabled={processingId === req._id}
                              onClick={() => handleUpdateStatus(req._id, 'Approved')}
                              className="px-3 py-1 bg-[#111111] hover:bg-slate-800 text-white text-[11px] font-semibold rounded-full cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              disabled={processingId === req._id}
                              onClick={() => handleUpdateStatus(req._id, 'Rejected')}
                              className="px-3 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold rounded-full cursor-pointer"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {req.status === 'Approved' && (
                          <button
                            disabled={processingId === req._id}
                            onClick={() => handleUpdateStatus(req._id, 'Completed')}
                            className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold rounded-full cursor-pointer"
                          >
                            Mark Completed
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Issue Order Refund Modal */}
      {showRefundModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-black/5 max-w-lg w-full overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-black/5 flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-950">Issue Order Refund</h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  Instant Wallet Credit (recommended) or Razorpay gateway refund.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRefundModal(false)}
                className="p-2 rounded-full hover:bg-stone-100 text-stone-500 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleIssueRefund} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">Select Paid Order</label>
                <select
                  value={selectedOrderId}
                  onChange={(e) => handleSelectOrder(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 bg-[#F6F5F3] rounded-2xl border border-transparent focus:border-black/15 outline-none text-slate-900"
                >
                  <option value="">-- Choose a paid order --</option>
                  {refundableOrders.map((o) => {
                    const paid = o.isPaid ? o.totalPrice : o.creditPaidAmount || 0;
                    const rem = Math.max(0, paid - (o.refundedAmount || 0));
                    const cname = o.user?.name || o.name || o.customerName || 'Walk-in';
                    return (
                      <option key={o._id} value={o._id}>
                        #{String(o._id).slice(-6)} · {cname} · Paid ₹{paid} (Refundable: ₹{rem})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">
                    Refund Amount (Max ₹{selectedMaxRefundable})
                  </label>
                  <input
                    type="number"
                    min="1"
                    max={selectedMaxRefundable || undefined}
                    step="0.01"
                    required
                    value={refundAmount}
                    onChange={(e) => setRefundAmount(e.target.value)}
                    placeholder="e.g. 66"
                    className="w-full px-3.5 py-2.5 bg-[#F6F5F3] rounded-2xl border border-transparent focus:border-black/15 outline-none text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">Refund Method</label>
                  <select
                    value={refundMethod}
                    onChange={(e) => setRefundMethod(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#F6F5F3] rounded-2xl border border-transparent focus:border-black/15 outline-none text-slate-900"
                  >
                    <option value="Wallet Credit" disabled={!selectedOrder?.user}>
                      Wallet Credit (Instant, 0 fee)
                    </option>
                    <option value="Razorpay" disabled={!selectedOrder?.razorpayPaymentId}>
                      Razorpay Gateway Refund
                    </option>
                    <option value="Cash/UPI Adjustment">Cash / UPI Manual Refund</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">Reason (recorded in Audit Log)</label>
                <input
                  type="text"
                  required
                  maxLength={250}
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  placeholder="e.g. Damaged bottle / Missed morning delivery"
                  className="w-full px-3.5 py-2.5 bg-[#F6F5F3] rounded-2xl border border-transparent focus:border-black/15 outline-none text-slate-900"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowRefundModal(false)}
                  className="px-4 py-2 rounded-full bg-white border border-black/10 text-slate-700 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingRefund}
                  className="px-5 py-2 rounded-full bg-[#111111] text-white font-semibold hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                >
                  {submittingRefund ? 'Processing...' : 'Confirm Refund'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminWithdrawals;
