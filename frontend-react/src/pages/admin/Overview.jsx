import { scheduleRequest } from '../../utils/scheduleRequest';
import { useState, useEffect, useMemo, useCallback } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import api from '../../utils/api.js';
import {
  ShoppingBag,
  Store,
  ShoppingCart,
  TrendingUp,
  ChevronLeft,
  ChevronRight,
  Plus,
  Check,
  ArrowRight,
  Clock,
  Truck,
  CheckCircle2,
  RefreshCw,
  Wallet
} from 'lucide-react';
import NightlyRunCard from '../../components/admin/NightlyRunCard';
import { getAdminSession, isManagerRole } from '../../utils/adminAccess';

const RANGE_OPTIONS = [
  { label: 'Today', value: 'Today' },
  { label: '7 Days', value: 'Last 7 Days' },
  { label: 'Month', value: 'This Month' },
  { label: 'Year', value: 'This Year' }
];

const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

const DEFAULT_TODOS = [
  { id: 't1', text: 'Verify morning milk dispatch & riders', done: false, tag: 'DAILY' },
  { id: 't2', text: 'Check Razorpay wallet top-ups & settlements', done: false, tag: 'FINANCE' },
  { id: 't3', text: 'Update vendor milk purchase entry', done: false, tag: 'SHOP' }
];

const formatINR = (n = 0) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;

const Overview = () => {
  const outletContext = useOutletContext() || {};
  const workspace = outletContext.workspace || 'web';

  const adminSession = getAdminSession();
  const showBusiness = isManagerRole(adminSession?.role);
  const firstName = (adminSession?.name || 'Sudarshan').split(' ')[0];

  const [dateRange, setDateRange] = useState('This Month');
  const [loading, setLoading] = useState(true);
  const [metrics, setMetrics] = useState({
    revenue: 0,
    cogs: 0,
    expenses: 0,
    netProfit: 0,
    shopRevenue: 0,
    webRevenue: 0,
    shopStats: { revenue: 0, orderCount: 0, financierDue: 0 },
    webStats: { revenue: 0, orderCount: 0, activeSubscribers: 0, pendingDeliveries: 0 }
  });
  const [walletLiability, setWalletLiability] = useState(0);
  const [orders, setOrders] = useState([]);

  // Monthly Calendar state (exact 2nd reference)
  const now = useMemo(() => new Date(), []);
  const [calMonth, setCalMonth] = useState(now.getMonth());
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [selectedDay, setSelectedDay] = useState(now.getDate());

  // Daily Checklist state
  const [todos, setTodos] = useState(() => {
    try {
      const saved = localStorage.getItem('milquu_admin_todos');
      return saved ? JSON.parse(saved) : DEFAULT_TODOS;
    } catch {
      return DEFAULT_TODOS;
    }
  });
  const [newTodo, setNewTodo] = useState('');
  const [addingTodo, setAddingTodo] = useState(false);

  const saveTodos = (next) => {
    setTodos(next);
    try {
      localStorage.setItem('milquu_admin_todos', JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const fetchDashboard = useCallback(async () => {
    try {
      setLoading(true);
      const sourceParam = workspace === 'shop' ? 'POS' : workspace === 'web' ? 'Website' : '';
      const rangeQuery = dateRange === 'All Time' ? '' : `?dateRange=${encodeURIComponent(dateRange)}`;
      const [erpRes, ordersRes, walletRes] = await Promise.all([
        showBusiness ? api.get(`/api/erp/analytics${rangeQuery}`).catch(() => ({ data: null })) : Promise.resolve({ data: null }),
        api.get('/api/erp/orders', { params: { page: 1, limit: 50, source: sourceParam || undefined } }).catch(() => ({ data: null })),
        showBusiness ? api.get('/api/admin/wallets/summary').catch(() => ({ data: null })) : Promise.resolve({ data: null })
      ]);

      if (erpRes?.data) {
        setMetrics((prev) => ({ ...prev, ...erpRes.data }));
      }
      setOrders(ordersRes?.data?.orders || []);
      if (walletRes?.data) {
        setWalletLiability(walletRes.data.totalWalletLiability || 0);
      }
    } catch (err) {
      console.error('Failed to load dashboard:', err);
    } finally {
      setLoading(false);
    }
  }, [dateRange, workspace, showBusiness]);

  useEffect(() => scheduleRequest(fetchDashboard), [fetchDashboard]);

  // Calendar Grid Calculations
  const calendarDays = useMemo(() => {
    const firstDayOfMonth = new Date(calYear, calMonth, 1).getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const daysInPrev = new Date(calYear, calMonth, 0).getDate();
    const cells = [];

    for (let i = firstDayOfMonth - 1; i >= 0; i--) {
      cells.push({ day: daysInPrev - i, currentMonth: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ day: d, currentMonth: true });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ day: cells.length - (firstDayOfMonth + daysInMonth) + 1, currentMonth: false });
    }
    return cells;
  }, [calYear, calMonth]);

  // Map order dates in current calendar month to dot indicators
  const ordersByDay = useMemo(() => {
    const map = {};
    orders.forEach((o) => {
      const dt = new Date(o.createdAt || o.deliveryDate);
      if (!isNaN(dt.getTime()) && dt.getFullYear() === calYear && dt.getMonth() === calMonth) {
        const d = dt.getDate();
        if (!map[d]) map[d] = [];
        map[d].push(o);
      }
    });
    return map;
  }, [orders, calYear, calMonth]);

  const selectedDayOrders = ordersByDay[selectedDay] || [];
  const selectedWeekday = new Date(calYear, calMonth, selectedDay).getDay();
  const monthLabel = new Date(calYear, calMonth, 1).toLocaleString('en-IN', { month: 'long' });

  // Board columns
  const pendingOrders = orders.filter((o) => !o.isDelivered && !['Out For Delivery', 'Cancelled'].includes(o.deliveryStatus)).slice(0, 3);
  const transitOrders = orders.filter((o) => !o.isDelivered && o.deliveryStatus === 'Out For Delivery').slice(0, 3);
  const deliveredOrders = orders.filter((o) => o.isDelivered || o.deliveryStatus === 'Delivered').slice(0, 3);

  const totalSales = (metrics.webRevenue || 0) + (metrics.shopRevenue || 0);
  const marginPct = totalSales > 0 ? Math.round(((metrics.netProfit || 0) / totalSales) * 10000) / 100 : 0;

  const statusBadge = (o) => {
    if (o.isDelivered || o.deliveryStatus === 'Delivered') {
      return { text: 'Delivered', cls: 'bg-emerald-50 text-emerald-700' };
    }
    if (o.deliveryStatus === 'Out For Delivery') {
      return { text: 'In Transit', cls: 'bg-blue-50 text-blue-700' };
    }
    if (o.deliveryStatus === 'Cancelled') {
      return { text: 'Cancelled', cls: 'bg-rose-50 text-rose-700' };
    }
    return { text: 'Pending', cls: 'bg-amber-50 text-amber-700' };
  };

  return (
    <div className="w-full space-y-6 pb-8">
      {/* ===================================================================== */}
      {/* 1. GREETING + TIMEFRAME PILLS + PRIMARY CTA (Exact Planex Style)      */}
      {/* ===================================================================== */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-1">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-semibold text-slate-950 tracking-tight">
            Welcome back, {firstName}
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
            {workspace === 'web'
              ? "Here's your Website & Delivery operations overview."
              : workspace === 'shop'
              ? "Here's your Shop POS & Vendor overview."
              : "Here's a complete overview of your dairy operations."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-white/80 p-1 rounded-full border border-black/5">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setDateRange(opt.value)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${
                  dateRange === opt.value
                    ? 'bg-[#111111] text-white shadow-2xs'
                    : 'text-stone-500 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={fetchDashboard}
            disabled={loading}
            className="w-9 h-9 rounded-full bg-white border border-black/5 flex items-center justify-center text-stone-600 hover:text-slate-950 cursor-pointer"
            title="Refresh data"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>

          <Link
            to={workspace === 'shop' ? '/admin/pos' : '/admin/orders'}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#111111] hover:bg-slate-800 text-white text-xs font-semibold transition-colors shadow-xs"
          >
            <Plus size={14} />
            <span>{workspace === 'shop' ? 'New POS Bill' : 'View Orders'}</span>
          </Link>
        </div>
      </div>

      <NightlyRunCard role={adminSession?.role} />

      {/* ===================================================================== */}
      {/* 2. BORDERLESS 4-STAT INLINE METRIC STRIP (Exact Planex Style)         */}
      {/* ===================================================================== */}
      {showBusiness && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 py-2 px-1">
          {[
            {
              label: 'Website & COD Sales',
              value: formatINR(metrics.webRevenue),
              sub: `${metrics.webStats?.orderCount || 0} orders`,
              icon: ShoppingBag,
              to: '/admin/orders'
            },
            {
              label: 'Shop POS Sales',
              value: formatINR(metrics.shopRevenue),
              sub: `${metrics.shopStats?.orderCount || 0} bills`,
              icon: Store,
              to: '/admin/pos'
            },
            {
              label: 'Vendor Purchases',
              value: formatINR(metrics.cogs),
              sub: `Expenses: ${formatINR(metrics.expenses)}`,
              icon: ShoppingCart,
              to: '/admin/purchases'
            },
            {
              label: 'Net Profit',
              value: formatINR(metrics.netProfit),
              sub: `${marginPct}% net margin`,
              icon: TrendingUp,
              to: '/admin/revenue'
            }
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <Link key={stat.label} to={stat.to} className="group block">
                <div className="flex items-center gap-2.5">
                  <Icon size={18} className="text-stone-400 group-hover:text-slate-900 transition-colors shrink-0" />
                  <span className="text-2xl sm:text-3xl font-semibold text-slate-950 tabular-nums tracking-tight">
                    {stat.value}
                  </span>
                </div>
                <div className="text-xs font-medium text-stone-500 mt-1 group-hover:text-slate-800 transition-colors">
                  {stat.label}
                </div>
                <div className="text-[11px] text-stone-400">{stat.sub}</div>
              </Link>
            );
          })}
        </div>
      )}

      {/* ===================================================================== */}
      {/* 3. MAIN 2-COLUMN ASYMMETRIC GRID (65% Left / 35% Right)               */}
      {/* ===================================================================== */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (8 cols): Active Orders Table + 3-Col Operations Board */}
        <div className="xl:col-span-8 space-y-6">
          {/* Active Orders / Bills Table Card */}
          <section className="bg-white rounded-3xl border border-black/5 p-6">
            <div className="flex items-center justify-between gap-4 mb-5">
              <div>
                <h2 className="text-lg font-semibold text-slate-950 tracking-tight">
                  {workspace === 'shop'
                    ? 'Recent Shop POS Bills'
                    : workspace === 'web'
                    ? 'Recent Website & COD Orders'
                    : 'Recent Orders (All Channels)'}
                </h2>
                <p className="text-xs text-stone-400 mt-0.5">
                  Live feed filtered to your selected workspace
                </p>
              </div>
              <Link
                to={workspace === 'shop' ? '/admin/pos' : '/admin/orders'}
                className="px-4 py-2 rounded-full bg-[#111111] text-white text-xs font-medium hover:bg-slate-800 transition-colors"
              >
                View All
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="text-[11px] font-medium text-stone-400 border-b border-stone-100">
                    <th className="pb-3 font-medium">Customer</th>
                    <th className="pb-3 font-medium">Status</th>
                    <th className="pb-3 font-medium">Payment</th>
                    <th className="pb-3 font-medium text-right">Amount</th>
                    <th className="pb-3 font-medium text-right">Date</th>
                    <th className="pb-3 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 text-sm">
                  {orders.slice(0, 6).length === 0 ? (
                    <tr>
                      <td colSpan="6" className="py-10 text-center text-xs text-stone-400">
                        No orders found in this view yet.
                      </td>
                    </tr>
                  ) : (
                    orders.slice(0, 6).map((o) => {
                      const st = statusBadge(o);
                      const customerName = o.user?.name || o.shippingAddress?.name || o.customerName || 'Walk-in Customer';
                      const itemTitle = o.orderItems?.[0]?.name || 'Dairy Order';
                      return (
                        <tr key={o._id} className="hover:bg-stone-50/70 transition-colors">
                          <td className="py-3.5 pr-3">
                            <div className="font-medium text-slate-900 text-xs sm:text-sm">{customerName}</div>
                            <div className="text-[11px] text-stone-400 truncate max-w-[200px]">{itemTitle}</div>
                          </td>
                          <td className="py-3.5 pr-3">
                            <span className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-medium ${st.cls}`}>
                              {st.text}
                            </span>
                          </td>
                          <td className="py-3.5 pr-3">
                            <span className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-medium ${
                              o.isPaid ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-100 text-stone-600'
                            }`}>
                              {o.isPaid ? 'Paid' : o.paymentMethod || 'Pending'}
                            </span>
                          </td>
                          <td className="py-3.5 pr-3 text-right font-semibold text-slate-900 tabular-nums text-xs sm:text-sm">
                            {formatINR(o.totalPrice)}
                          </td>
                          <td className="py-3.5 pr-3 text-right text-xs text-stone-400 whitespace-nowrap">
                            {new Date(o.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                          </td>
                          <td className="py-3.5 text-right">
                            <Link
                              to={o.orderSource === 'POS' ? '/admin/pos' : '/admin/orders'}
                              className="text-xs font-medium text-stone-500 hover:text-slate-950"
                            >
                              View &rsaquo;
                            </Link>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* 3-Column Operations Board (Planex Task Board Style) */}
          <section className="bg-white/60 rounded-3xl border border-black/5 p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-lg font-semibold text-slate-950 tracking-tight">Operations Board</h2>
                <p className="text-xs text-stone-400 mt-0.5">Live dispatch stages across recent orders</p>
              </div>
              <Link
                to="/admin/today-orders"
                className="px-4 py-2 rounded-full bg-[#111111] text-white text-xs font-medium hover:bg-slate-800 transition-colors"
              >
                Open Dispatch
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                { title: 'Pending', items: pendingOrders, icon: Clock, badge: 'bg-amber-50 text-amber-700' },
                { title: 'Out for Delivery', items: transitOrders, icon: Truck, badge: 'bg-blue-50 text-blue-700' },
                { title: 'Delivered', items: deliveredOrders, icon: CheckCircle2, badge: 'bg-emerald-50 text-emerald-700' }
              ].map((col) => {
                const ColIcon = col.icon;
                return (
                  <div key={col.title} className="space-y-3">
                    <div className="flex items-center justify-between px-3 py-2 bg-white rounded-2xl border border-black/5">
                      <div className="flex items-center gap-2">
                        <ColIcon size={14} className="text-stone-400" />
                        <span className="text-xs font-semibold text-slate-900">{col.title}</span>
                        <span className="px-2 py-0.5 rounded-full bg-stone-100 text-[11px] font-semibold text-stone-600 tabular-nums">
                          {col.items.length}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      {col.items.length === 0 ? (
                        <div className="bg-white/70 rounded-2xl border border-dashed border-stone-200 p-4 text-center text-[11px] text-stone-400">
                          Nothing in {col.title.toLowerCase()}
                        </div>
                      ) : (
                        col.items.map((o) => (
                          <div key={o._id} className="bg-white rounded-2xl border border-black/5 p-4 space-y-2">
                            <div className="font-medium text-xs text-slate-900 truncate">
                              {o.user?.name || o.shippingAddress?.name || 'Customer'}
                            </div>
                            <p className="text-[11px] text-stone-400 truncate">
                              {o.orderItems?.map((i) => `${i.name} ×${i.qty}`).join(', ') || 'Dairy order'}
                            </p>
                            <div className="flex items-center justify-between pt-1">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${col.badge}`}>
                                {o.paymentMethod || 'COD'}
                              </span>
                              <span className="text-xs font-semibold text-slate-900 tabular-nums">
                                {formatINR(o.totalPrice)}
                              </span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN (4 cols): Monthly Calendar + Financial Snapshot + Checklist */}
        <div className="xl:col-span-4 space-y-6">
          {/* Premium Monthly Calendar Card (Exact 2nd Reference Image!) */}
          <section className="bg-white rounded-3xl border border-black/5 p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="text-lg font-semibold text-slate-950 tracking-tight">
                {monthLabel} <span className="text-stone-400 font-normal">{calYear}</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    if (calMonth === 0) {
                      setCalMonth(11);
                      setCalYear((y) => y - 1);
                    } else {
                      setCalMonth((m) => m - 1);
                    }
                  }}
                  className="w-8 h-8 rounded-full border border-stone-200 flex items-center justify-center text-stone-600 hover:bg-stone-100 cursor-pointer"
                  aria-label="Previous month"
                >
                  <ChevronLeft size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (calMonth === 11) {
                      setCalMonth(0);
                      setCalYear((y) => y + 1);
                    } else {
                      setCalMonth((m) => m + 1);
                    }
                  }}
                  className="w-8 h-8 rounded-full border border-stone-200 flex items-center justify-center text-stone-600 hover:bg-stone-100 cursor-pointer"
                  aria-label="Next month"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>

            {/* Weekday Pill Row */}
            <div className="grid grid-cols-7 gap-1.5 mb-2">
              {WEEKDAYS.map((wd, idx) => (
                <div
                  key={wd}
                  className={`text-center py-1 rounded-full text-[10px] font-semibold tracking-wider ${
                    idx === selectedWeekday
                      ? 'bg-stone-200/90 text-slate-900'
                      : 'bg-stone-100/70 text-stone-400'
                  }`}
                >
                  {wd}
                </div>
              ))}
            </div>

            {/* Rounded Day Tiles with Dot Indicators + Solid Black Active Day */}
            <div className="grid grid-cols-7 gap-1.5">
              {calendarDays.map((cell, idx) => {
                const isSelected = cell.currentMonth && cell.day === selectedDay;
                const hasActivity = cell.currentMonth && (ordersByDay[cell.day]?.length || 0) > 0;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!cell.currentMonth}
                    onClick={() => cell.currentMonth && setSelectedDay(cell.day)}
                    className={`h-11 rounded-2xl flex flex-col items-center justify-center relative transition-all text-xs font-medium tabular-nums ${
                      !cell.currentMonth
                        ? 'text-stone-300 bg-transparent cursor-default'
                        : isSelected
                        ? 'bg-[#111111] text-white shadow-sm cursor-pointer'
                        : 'bg-[#F6F5F3] text-slate-800 hover:bg-stone-200/70 cursor-pointer'
                    }`}
                  >
                    {hasActivity && (
                      <span
                        className={`w-1 h-1 rounded-full mb-0.5 ${
                          isSelected ? 'bg-white' : 'bg-slate-900'
                        }`}
                      />
                    )}
                    <span>{cell.day}</span>
                  </button>
                );
              })}
            </div>

            {/* Selected Day Events List */}
            <div className="mt-5 pt-4 border-t border-stone-100 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-900">
                  {monthLabel.slice(0, 3)} {selectedDay} Activity
                </span>
                <span className="text-[11px] text-stone-400">
                  {selectedDayOrders.length} {selectedDayOrders.length === 1 ? 'record' : 'records'}
                </span>
              </div>

              {selectedDayOrders.length === 0 ? (
                <p className="text-xs text-stone-400 py-2">No orders recorded on this date.</p>
              ) : (
                selectedDayOrders.slice(0, 3).map((o) => {
                  const st = statusBadge(o);
                  return (
                    <div
                      key={o._id}
                      className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#FAF9F7] border border-black/5"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {o.user?.name || o.shippingAddress?.name || 'Customer'}
                        </div>
                        <span className={`inline-flex mt-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${st.cls}`}>
                          {st.text}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-slate-900 tabular-nums shrink-0">
                        {formatINR(o.totalPrice)}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* Financial & Wallet Snapshot Card (Planex Bottom-Right Card) */}
          {showBusiness && (
            <section className="bg-white rounded-3xl border border-black/5 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-slate-950">Financial &amp; Wallet Health</h3>
                  <p className="text-[11px] text-stone-400">Net margin &amp; balances snapshot</p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-medium">
                  {marginPct}% Margin
                </span>
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-stone-500 mb-1.5">
                  <span>Profit Margin Progress</span>
                  <span className="font-semibold text-slate-900 tabular-nums">{marginPct}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-stone-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#111111] transition-all"
                    style={{ width: `${marginPct}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-stone-100">
                <div>
                  <div className="text-base font-semibold text-slate-950 tabular-nums">
                    {formatINR(walletLiability)}
                  </div>
                  <div className="text-[10px] text-stone-400">Wallet Liability</div>
                </div>
                <div>
                  <div className="text-base font-semibold text-slate-950 tabular-nums">
                    {formatINR(metrics.shopStats?.financierDue || 0)}
                  </div>
                  <div className="text-[10px] text-stone-400">Financier Due</div>
                </div>
                <div>
                  <div className="text-base font-semibold text-slate-950 tabular-nums">
                    {metrics.webStats?.activeSubscribers || 0}
                  </div>
                  <div className="text-[10px] text-stone-400">Active Plans</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <Link
                  to="/admin/payments"
                  className="py-2 px-3 rounded-2xl bg-[#F5F4F2] hover:bg-stone-200/70 text-xs font-medium text-slate-900 flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Wallet size={13} /> Wallets
                </Link>
                <Link
                  to="/admin/revenue"
                  className="py-2 px-3 rounded-2xl bg-[#F5F4F2] hover:bg-stone-200/70 text-xs font-medium text-slate-900 flex items-center justify-center gap-1.5 transition-colors"
                >
                  P&amp;L Details <ArrowRight size={13} />
                </Link>
              </div>
            </section>
          )}

          {/* Daily Checklist Card (Exact 2nd Reference Image Bottom-Right) */}
          <section className="bg-white rounded-3xl border border-black/5 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-950">Daily Checklist</h3>
              <button
                type="button"
                onClick={() => setAddingTodo((v) => !v)}
                className="px-3 py-1 rounded-full bg-[#111111] text-white text-[11px] font-medium hover:bg-slate-800 cursor-pointer"
              >
                Add new
              </button>
            </div>

            {addingTodo && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newTodo.trim()) return;
                  saveTodos([
                    ...todos,
                    { id: `t_${Date.now()}`, text: newTodo.trim(), done: false, tag: 'TODAY' }
                  ]);
                  setNewTodo('');
                  setAddingTodo(false);
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={newTodo}
                  onChange={(e) => setNewTodo(e.target.value)}
                  placeholder="Add task..."
                  className="flex-1 px-3 py-1.5 text-xs bg-[#F5F4F2] rounded-xl focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-xl bg-[#111111] text-white text-xs font-medium cursor-pointer"
                >
                  Save
                </button>
              </form>
            )}

            <div className="space-y-2">
              {todos.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    saveTodos(todos.map((t) => (t.id === item.id ? { ...t, done: !t.done } : t)))
                  }
                  className="w-full flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#FAF9F7] hover:bg-stone-100/80 text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-4 h-4 rounded-md flex items-center justify-center shrink-0 border transition-colors ${
                        item.done
                          ? 'bg-[#111111] border-[#111111] text-white'
                          : 'bg-white border-stone-300'
                      }`}
                    >
                      {item.done && <Check size={11} strokeWidth={3} />}
                    </span>
                    <span
                      className={`text-xs truncate ${
                        item.done ? 'line-through text-stone-400' : 'text-slate-800 font-medium'
                      }`}
                    >
                      {item.text}
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[10px] font-semibold shrink-0">
                    {item.tag}
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

export default Overview;
