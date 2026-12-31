import { useState, useEffect } from 'react';
import { NavLink, Outlet, useLocation, Link, useNavigate } from 'react-router-dom';
import api from '../../utils/api.js';
import {
  LayoutGrid,
  ShoppingBag,
  Wallet,
  CalendarDays,
  Truck,
  Bike,
  CheckCircle2, ClipboardCheck,
  Store,
  Landmark,
  ShoppingCart,
  Package,
  BarChart3,
  Receipt,
  FileBarChart,
  Bell,
  Settings,
  Search,
  Menu,
  X,
  LogOut,
  ArrowUpRight,
  RefreshCw,
  Trash2,
  Sparkles,
  Clock,
  RotateCcw
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { canAccess, getAdminSession, ROLE_LABELS } from '../../utils/adminAccess.js';
import { ToastHost } from '../../components/admin/Toast.jsx';
import { useToday } from '../../utils/useToday.js';
import { buildAlerts, getReadAlerts } from '../../utils/adminAlerts.js';
import { eventBus } from '../../utils/eventBus.js';
import { useInstallPrompt, useNetworkStatus, useSyncQueue } from '../../utils/usePWA.js';

const AdminLayout = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [, setReadTick] = useState(0);

  useInstallPrompt();
  const { isOnline } = useNetworkStatus();
  const { pendingCount, isSyncing, triggerSync } = useSyncQueue(api, isOnline);

  const location = useLocation();
  const navigate = useNavigate();

  const [workspace, setWorkspace] = useState(() => {
    try {
      return localStorage.getItem('milquu_admin_workspace') || 'web';
    } catch {
      return 'web';
    }
  });

  const handleWorkspaceChange = (next) => {
    setWorkspace(next);
    try {
      localStorage.setItem('milquu_admin_workspace', next);
    } catch {
      // ignore storage errors
    }
  };

  const session = getAdminSession();
  const role = session?.role || 'staff';
  const adminInfo = {
    name: session?.name || 'Sudarshan Aher',
    role: ROLE_LABELS[role] || role
  };

  const { today } = useToday();
  useEffect(() => eventBus.on('ALERTS_READ', () => setReadTick((t) => t + 1)), []);
  const readAlerts = getReadAlerts();
  const unreadCount = buildAlerts(today, role).filter((a) => !readAlerts.has(a.id)).length;

  // Clean navigation items — Milk Procurement & Customer Credit (Khata) removed
  const allNavItems = [
    { name: 'Overview', path: '/admin', icon: LayoutGrid, wing: 'all', end: true },
    { name: 'Daily Check', path: '/admin/daily-check', icon: ClipboardCheck, wing: 'all' },
    // Website & Delivery
    { name: 'Online Orders & COD', path: '/admin/orders', icon: ShoppingBag, wing: 'web' },
    { name: 'Payments & Wallets', path: '/admin/payments', icon: Wallet, wing: 'web' },
    { name: 'Subscriptions', path: '/admin/subscriptions', icon: CalendarDays, wing: 'web' },
    { name: "Today's Dispatch", path: '/admin/today-orders', icon: CheckCircle2, wing: 'web' },
    { name: 'Live Route Tracking', path: '/admin/deliveries', icon: Truck, wing: 'web' },
    { name: 'Delivery Fleet', path: '/admin/delivery-boys', icon: Bike, wing: 'web' },
    // Shop Business
    { name: 'Shop POS Counter', path: '/admin/pos', icon: Store, wing: 'shop' },
    { name: 'Purchases & Vendors', path: '/admin/purchases', icon: ShoppingCart, wing: 'shop' },
    { name: 'Financier Khata', path: '/admin/financiers', icon: Landmark, wing: 'shop' },
    // Finance & Catalog (shared)
    { name: 'Revenue & Profit (P&L)', path: '/admin/revenue', icon: BarChart3, wing: 'all' },
    { name: 'Products & Catalog', path: '/admin/products', icon: Package, wing: 'all' },
    { name: 'Expenses', path: '/admin/expenses', icon: Receipt, wing: 'all' },
    { name: 'Reports', path: '/admin/reports', icon: FileBarChart, wing: 'all' },
    { name: 'Refunds', path: '/admin/refunds', icon: RotateCcw, wing: 'all' },
    { name: 'Priority Waitlist', path: '/admin/settings', icon: Clock, wing: 'all' },
    { name: 'AI Assistant', path: '/chatbot', icon: Sparkles, wing: 'all' }
  ];

  const visibleNavItems = allNavItems.filter(
    (item) =>
      (workspace === 'all' || item.wing === 'all' || item.wing === workspace) &&
      canAccess(item.path, role)
  );

  const handleSearch = (e) => {
    e.preventDefault();
    const term = searchTerm.trim();
    if (!term) return;
    navigate(`/admin/orders?search=${encodeURIComponent(term)}`);
    setSearchTerm('');
  };

  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    navigate('/admin/login');
  };

  const initials = adminInfo.name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen h-screen flex flex-col bg-[#F4F3F1] text-slate-900 font-sans overflow-hidden">
      <ToastHost />

      {/* ===================================================================== */}
      {/* TOP BAR (Planex Style: Brand Left, Search Center, Profile Right)      */}
      {/* ===================================================================== */}
      <header className="h-16 px-4 lg:px-6 flex items-center justify-between gap-4 shrink-0 z-30">
        {/* Left: Mobile Menu + Brand Mark */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="lg:hidden w-10 h-10 rounded-full bg-white border border-black/5 flex items-center justify-center text-slate-700 hover:bg-stone-100 cursor-pointer"
            aria-label="Open menu"
          >
            <Menu size={18} />
          </button>

          <Link to="/admin" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-2xl bg-[#111111] text-white flex items-center justify-center font-bold text-sm tracking-tight shadow-xs">
              M
            </div>
            <div className="hidden sm:block leading-tight">
              <span className="font-semibold text-[15px] tracking-tight text-slate-950">
                MilQuuFresh
              </span>
            </div>
          </Link>
        </div>

        {/* Center: Floating Pill Search + Workspace Switcher */}
        <div className="flex-1 max-w-2xl flex items-center justify-center gap-3">
          {canAccess('/admin/orders', role) && (
            <form onSubmit={handleSearch} className="relative flex-1 max-w-md hidden md:block">
              <Search size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search orders, phone, bill ID..."
                className="w-full pl-10 pr-4 py-2.5 text-xs bg-white/85 hover:bg-white focus:bg-white border border-black/5 rounded-full focus:outline-none focus:ring-2 focus:ring-slate-900/10 transition-all placeholder:text-stone-400"
              />
            </form>
          )}

          {/* Workspace Switcher Pill */}
          <div className="flex items-center bg-white/80 p-1 rounded-full border border-black/5">
            {[
              { id: 'web', label: 'Website' },
              { id: 'shop', label: 'Shop POS' },
              { id: 'all', label: 'All' }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleWorkspaceChange(tab.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                  workspace === tab.id
                    ? 'bg-[#111111] text-white shadow-2xs'
                    : 'text-stone-500 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Right: Sync Badge, Profile, Bell, Settings */}
        <div className="flex items-center gap-2">
          {pendingCount > 0 && (
            <button
              type="button"
              onClick={triggerSync}
              disabled={isSyncing || !isOnline}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-100 text-amber-900 text-xs font-medium cursor-pointer"
            >
              <RefreshCw size={12} className={isSyncing ? 'animate-spin' : ''} />
              <span>Sync ({pendingCount})</span>
            </button>
          )}

          <div className="hidden sm:flex items-center gap-2.5 bg-white/85 border border-black/5 rounded-full pl-1.5 pr-4 py-1">
            <div className="w-8 h-8 rounded-full bg-[#111111] text-white flex items-center justify-center text-xs font-semibold">
              {initials}
            </div>
            <div className="leading-tight">
              <div className="text-xs font-semibold text-slate-900">{adminInfo.name}</div>
              <div className="text-[10px] text-stone-500">{adminInfo.role}</div>
            </div>
          </div>

          {canAccess('/admin/notifications', role) && (
            <Link
              to="/admin/notifications"
              className="relative w-10 h-10 rounded-full bg-white/85 hover:bg-white border border-black/5 flex items-center justify-center text-slate-700 transition-colors"
              title="Alerts & Notifications"
            >
              <Bell size={16} />
              {unreadCount > 0 && (
                <span className="absolute top-2 right-2.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white" />
              )}
            </Link>
          )}

          {canAccess('/admin/settings', role) && (
            <Link
              to="/admin/settings"
              className="w-10 h-10 rounded-full bg-white/85 hover:bg-white border border-black/5 flex items-center justify-center text-slate-700 transition-colors"
              title="Settings & Bank Details"
            >
              <Settings size={16} />
            </Link>
          )}
        </div>
      </header>

      {/* ===================================================================== */}
      {/* BODY: Floating Slim Icon Rail (Left) + Full-Width Content Canvas      */}
      {/* ===================================================================== */}
      <div className="flex-1 flex min-h-0 px-3 lg:px-5 pb-16 lg:pb-4 gap-4 overflow-hidden">
        {/* Desktop Floating Icon Rail */}
        <aside className="hidden lg:flex flex-col items-center justify-between py-2 w-14 shrink-0">
          <nav className="flex flex-col items-center gap-1.5 bg-white/60 border border-black/5 rounded-full p-1.5 overflow-y-auto hide-scrollbar">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = item.end
                ? location.pathname === item.path
                : location.pathname.startsWith(item.path);
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.end}
                  title={item.name}
                  className={`relative group w-10 h-10 rounded-full flex items-center justify-center transition-all ${
                    isActive
                      ? 'bg-[#111111] text-white shadow-sm'
                      : 'text-stone-500 hover:bg-white hover:text-slate-900'
                  }`}
                >
                  <Icon size={17} strokeWidth={isActive ? 2.2 : 1.8} />
                </NavLink>
              );
            })}
          </nav>

          <div className="flex flex-col items-center gap-1.5 bg-white/60 border border-black/5 rounded-full p-1.5 mt-2">
            {canAccess('/admin/recycle-bin', role) && (
              <NavLink
                to="/admin/recycle-bin"
                title="Recycle Bin"
                className={({ isActive }) =>
                  `w-10 h-10 rounded-full flex items-center justify-center transition-all ${
                    isActive ? 'bg-[#111111] text-white' : 'text-stone-500 hover:bg-white hover:text-slate-900'
                  }`
                }
              >
                <Trash2 size={16} />
              </NavLink>
            )}
            <Link
              to="/"
              title="Open Storefront"
              className="w-10 h-10 rounded-full flex items-center justify-center text-stone-500 hover:bg-white hover:text-slate-900 transition-all"
            >
              <ArrowUpRight size={16} />
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              title="Logout"
              className="w-10 h-10 rounded-full flex items-center justify-center text-stone-500 hover:bg-rose-50 hover:text-rose-600 transition-all cursor-pointer"
            >
              <LogOut size={16} />
            </button>
          </div>
        </aside>

        {/* Main Scrollable Content Area */}
        <main className="flex-1 min-w-0 overflow-y-auto pr-1 hide-scrollbar">
          <Outlet context={{ workspace, setWorkspace: handleWorkspaceChange }} />
        </main>
      </div>

      {/* ===================================================================== */}
      {/* MOBILE DRAWER                                                         */}
      {/* ===================================================================== */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-black/40 backdrop-blur-xs z-40 lg:hidden"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="fixed inset-y-0 left-0 w-72 bg-[#FAF9F7] z-50 lg:hidden flex flex-col border-r border-black/5 shadow-2xl"
            >
              <div className="h-16 px-5 flex items-center justify-between border-b border-black/5">
                <span className="font-semibold text-base text-slate-950">MilQuuFresh</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 rounded-full hover:bg-stone-200/70 text-slate-600 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
              <nav className="flex-1 overflow-y-auto p-3 space-y-1">
                {visibleNavItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = item.end
                    ? location.pathname === item.path
                    : location.pathname.startsWith(item.path);
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      end={item.end}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center gap-3 px-4 py-2.5 rounded-2xl text-sm font-medium transition-all ${
                        isActive
                          ? 'bg-[#111111] text-white'
                          : 'text-stone-600 hover:bg-white hover:text-slate-950'
                      }`}
                    >
                      <Icon size={17} />
                      <span>{item.name}</span>
                    </NavLink>
                  );
                })}
              </nav>
              <div className="p-4 border-t border-black/5 flex items-center justify-between">
                <Link
                  to="/"
                  className="text-xs font-medium text-stone-600 hover:text-slate-950 flex items-center gap-1"
                >
                  Storefront <ArrowUpRight size={13} />
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="text-xs font-medium text-rose-600 hover:underline cursor-pointer"
                >
                  Logout
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* ===================================================================== */}
      {/* MOBILE BOTTOM NAVIGATION                                              */}
      {/* ===================================================================== */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 h-14 bg-white/95 backdrop-blur-md border-t border-black/5 flex items-center justify-around z-30 px-2">
        {[
          { to: '/admin', label: 'Overview', icon: LayoutGrid, end: true },
          { to: '/admin/orders', label: 'Orders', icon: ShoppingBag },
          { to: '/admin/pos', label: 'Shop POS', icon: Store },
          { to: '/admin/payments', label: 'Wallets', icon: Wallet },
          { to: '/admin/revenue', label: 'P&L', icon: BarChart3 }
        ].map((nav) => {
          const Icon = nav.icon;
          return (
            <NavLink
              key={nav.to}
              to={nav.to}
              end={nav.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                  isActive ? 'text-slate-950 font-semibold' : 'text-stone-400'
                }`
              }
            >
              <Icon size={18} />
              <span>{nav.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
};

export default AdminLayout;
