import { scheduleRequest } from '../../utils/scheduleRequest';
import { useState, useEffect, useCallback } from 'react';
import {
  Wallet,
  Search,
  RefreshCw,
  ArrowUpRight,
  ArrowDownLeft,
  Users,
  X,
  FileText,
  MapPin
} from 'lucide-react';
import api from '../../utils/api';

const PaymentsAndWallets = () => {
  const [activeTab, setActiveTab] = useState('activity'); // 'activity' | 'ledger' | 'wallets'
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState({
    totalWalletLiability: 0,
    walletHoldersCount: 0,
    totalCredited: 0,
    creditCount: 0,
    totalDebited: 0,
    debitCount: 0,
    topWallets: []
  });
  const [payments, setPayments] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all'); // 'all' | 'credit' | 'debit'
  const [onlyRazorpay, setOnlyRazorpay] = useState(false);

  // Customer Statement Modal
  const [statementOpen, setStatementOpen] = useState(false);
  const [statementLoading, setStatementLoading] = useState(false);
  const [statementData, setStatementData] = useState(null);

  const fetchAll = useCallback(async () => {
    try {
      setLoading(true);
      const [sumRes, payRes, txRes] = await Promise.all([
        api.get('/api/admin/wallets/summary'),
        api.get('/api/admin/payments/activity', { params: { search: search || undefined, limit: 50 } }),
        api.get('/api/admin/wallets/transactions', {
          params: {
            search: search || undefined,
            type: typeFilter !== 'all' ? typeFilter : undefined,
            onlyRazorpay: onlyRazorpay ? 'true' : undefined,
            limit: 50
          }
        })
      ]);
      setSummary(sumRes.data);
      setPayments(payRes.data?.payments || []);
      setTransactions(txRes.data?.transactions || []);
    } catch (err) {
      console.error('Failed to load payments & wallets:', err);
    } finally {
      setLoading(false);
    }
  }, [search, typeFilter, onlyRazorpay]);

  useEffect(() => scheduleRequest(fetchAll), [fetchAll]);

  const openStatement = async (userId) => {
    if (!userId) return;
    try {
      setStatementOpen(true);
      setStatementLoading(true);
      const res = await api.get(`/api/admin/wallets/${userId}/statement`);
      setStatementData(res.data);
    } catch (err) {
      console.error('Failed to load statement:', err);
    } finally {
      setStatementLoading(false);
    }
  };

  return (
    <div className="w-full pb-10 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">Payments &amp; Wallets</h1>
          <p className="text-slate-500 text-sm mt-0.5">
            Track Razorpay online payments, customer wallet balances, and ledger statements.
          </p>
        </div>
        <button
          type="button"
          onClick={fetchAll}
          disabled={loading}
          className="inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          <span>Refresh</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Wallet Liability',
            value: `₹${(summary.totalWalletLiability || 0).toLocaleString('en-IN')}`,
            sub: 'Owed to customers',
            icon: <Wallet size={16} className="text-indigo-600" />
          },
          {
            label: 'Total Top-Ups',
            value: `₹${(summary.totalCredited || 0).toLocaleString('en-IN')}`,
            sub: `${summary.creditCount || 0} credit entries`,
            icon: <ArrowDownLeft size={16} className="text-emerald-600" />
          },
          {
            label: 'Total Wallet Spend',
            value: `₹${(summary.totalDebited || 0).toLocaleString('en-IN')}`,
            sub: `${summary.debitCount || 0} debit entries`,
            icon: <ArrowUpRight size={16} className="text-amber-600" />
          },
          {
            label: 'Active Wallets',
            value: summary.walletHoldersCount || 0,
            sub: 'Customers with balance > ₹0',
            icon: <Users size={16} className="text-slate-600" />
          }
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white border border-slate-200/90 rounded-xl p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs font-medium text-slate-500">{kpi.label}</span>
              <span className="p-1.5 rounded-lg bg-slate-50 border border-slate-100">{kpi.icon}</span>
            </div>
            <div>
              <div className="text-2xl font-semibold text-slate-900 tabular-nums tracking-tight">{kpi.value}</div>
              <p className="text-[11px] text-slate-400 mt-0.5">{kpi.sub}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Tabs & Filters */}
      <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg w-fit">
            {[
              { id: 'activity', label: 'Payment Activity' },
              { id: 'ledger', label: 'Wallet Ledger' },
              { id: 'wallets', label: 'Customer Wallets' }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search customer, Razorpay ID..."
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-slate-400 w-56"
              />
            </div>

            {activeTab === 'ledger' && (
              <>
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-700"
                >
                  <option value="all">All Types</option>
                  <option value="credit">Credits Only</option>
                  <option value="debit">Debits Only</option>
                </select>
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 cursor-pointer px-2">
                  <input
                    type="checkbox"
                    checked={onlyRazorpay}
                    onChange={(e) => setOnlyRazorpay(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Razorpay Only
                </label>
              </>
            )}
          </div>
        </div>

        {/* Tab 1: Payment Activity */}
        {activeTab === 'activity' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Source</th>
                  <th className="px-5 py-3">Razorpay IDs</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="px-5 py-10 text-center text-slate-400 text-xs">
                      No online Razorpay payments found.
                    </td>
                  </tr>
                ) : (
                  payments.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 text-xs text-slate-500 whitespace-nowrap">
                        {new Date(p.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                      </td>
                      <td className="px-5 py-3">
                        <div className="font-medium text-slate-900 text-xs">{p.customerName}</div>
                        {p.customerPhone && <div className="text-[11px] text-slate-500">{p.customerPhone}</div>}
                        {p.customerAddress && (
                          <div className="text-[11px] text-slate-400 flex items-start gap-1 mt-0.5 max-w-[260px]">
                            <MapPin size={11} className="shrink-0 mt-0.5 text-slate-400" />
                            <span>{p.customerAddress}</span>
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3 text-xs font-medium text-slate-700">{p.source}</td>
                      <td className="px-5 py-3 text-[11px] font-mono text-slate-600">
                        <div>{p.razorpayPaymentId}</div>
                        {p.razorpayOrderId && <div className="text-slate-400">{p.razorpayOrderId}</div>}
                      </td>
                      <td className="px-5 py-3 text-right font-semibold text-slate-900 tabular-nums">
                        ₹{(p.amount || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="px-5 py-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          p.status === 'Verified'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}>
                          {p.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Tab 2: Wallet Ledger */}
        {activeTab === 'ledger' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Description / Reference</th>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                  <th className="px-5 py-3 text-right">Balance After</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="px-5 py-10 text-center text-slate-400 text-xs">
                      No wallet transactions found.
                    </td>
                  </tr>
                ) : (
                  transactions.map((tx) => (
                    <tr key={tx._id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 text-xs text-slate-500 whitespace-nowrap">
                        {new Date(tx.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                      </td>
                      <td className="px-5 py-3">
                        <button
                          type="button"
                          onClick={() => openStatement(tx.user?._id)}
                          className="text-left hover:underline cursor-pointer"
                        >
                          <div className="font-medium text-slate-900 text-xs">{tx.user?.name || 'Customer'}</div>
                          <div className="text-[11px] text-slate-500">{tx.user?.phone || ''}</div>
                          {tx.customerAddress && (
                            <div className="text-[11px] text-slate-400 flex items-start gap-1 mt-0.5 max-w-[240px]">
                              <MapPin size={11} className="shrink-0 mt-0.5 text-slate-400" />
                              <span>{tx.customerAddress}</span>
                            </div>
                          )}
                        </button>
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-700">
                        <div>{tx.description}</div>
                        {tx.razorpayPaymentId && (
                          <div className="text-[11px] font-mono text-slate-400">{tx.razorpayPaymentId}</div>
                        )}
                        {tx.performedBy && (
                          <div className="text-[11px] text-indigo-600">By {tx.performedBy.name}</div>
                        )}
                      </td>
                      <td className="px-5 py-3">
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          tx.type === 'credit' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                        }`}>
                          {tx.type === 'credit' ? 'Credit' : 'Debit'}
                        </span>
                      </td>
                      <td className={`px-5 py-3 text-right font-semibold tabular-nums ${
                        tx.type === 'credit' ? 'text-emerald-700' : 'text-slate-900'
                      }`}>
                        {tx.type === 'credit' ? '+' : '-'}₹{(tx.amount || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="px-5 py-3 text-right text-xs font-medium text-slate-600 tabular-nums">
                        ₹{(tx.balanceAfter || 0).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Tab 3: Customer Wallets */}
        {activeTab === 'wallets' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Phone</th>
                  <th className="px-5 py-3">Address</th>
                  <th className="px-5 py-3 text-right">Current Balance</th>
                  <th className="px-5 py-3 text-right">Statement</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(summary.topWallets || []).length === 0 ? (
                  <tr>
                    <td colSpan="5" className="px-5 py-10 text-center text-slate-400 text-xs">
                      No active customer wallet balances.
                    </td>
                  </tr>
                ) : (
                  (summary.topWallets || []).map((u) => (
                    <tr key={u._id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 font-medium text-slate-900 text-xs">{u.name}</td>
                      <td className="px-5 py-3 text-xs text-slate-500 whitespace-nowrap">{u.phone || '—'}</td>
                      <td className="px-5 py-3 text-xs text-slate-600 max-w-[260px]">
                        {u.formattedAddress ? (
                          <span className="inline-flex items-start gap-1">
                            <MapPin size={12} className="shrink-0 mt-0.5 text-slate-400" />
                            <span>{u.formattedAddress}</span>
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right font-semibold text-slate-900 tabular-nums">
                        ₹{(u.walletBalance || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openStatement(u._id)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                        >
                          <FileText size={13} /> View Statement
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Customer Wallet Statement Modal */}
      {statementOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  {statementData?.customer?.name || 'Customer'} — Wallet Statement
                </h2>
                <p className="text-xs text-slate-500">
                  Current Balance: <span className="font-semibold text-slate-900">₹{(statementData?.currentBalance || 0).toLocaleString('en-IN')}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStatementOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              {statementLoading ? (
                <p className="text-xs text-slate-500 text-center py-8">Loading statement...</p>
              ) : (statementData?.transactions || []).length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-8">No wallet transactions recorded.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {statementData.transactions.map((tx) => (
                    <div key={tx._id} className="py-3 flex items-center justify-between gap-4">
                      <div>
                        <div className="text-xs font-medium text-slate-900">{tx.description}</div>
                        <div className="text-[11px] text-slate-400">
                          {new Date(tx.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                          {tx.performedBy ? ` · By ${tx.performedBy.name}` : ''}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className={`text-xs font-semibold tabular-nums ${
                          tx.type === 'credit' ? 'text-emerald-700' : 'text-slate-900'
                        }`}>
                          {tx.type === 'credit' ? '+' : '-'}₹{(tx.amount || 0).toLocaleString('en-IN')}
                        </div>
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          Bal: ₹{(tx.balanceAfter || 0).toLocaleString('en-IN')}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PaymentsAndWallets;
