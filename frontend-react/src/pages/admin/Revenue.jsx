import { scheduleRequest } from '../../utils/scheduleRequest';
import React, { useEffectEvent, useState } from 'react';
import api from '../../utils/api.js';
import { 
   TrendingUp, TrendingDown, IndianRupee,
  CalendarDays, Calendar, PieChart as PieChartIcon
} from 'lucide-react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Legend, PieChart, Pie, Cell
} from 'recharts';
import { motion } from 'framer-motion';
import ExportButton from '../../components/admin/ExportButton';
import { ChartGradients, GlassTooltip, GlowingDot } from '../../components/admin/charts/PremiumChart.jsx';

// Mock Data




const StatCard = ({ title, value, icon, trend, colorClass, subtitle }) => (
  <motion.div 
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col relative overflow-hidden group"
  >
    <div className={`absolute top-0 right-0 w-32 h-32 bg-gradient-to-br ${colorClass} opacity-5 rounded-bl-[100px] transition-transform duration-500 group-hover:scale-110 pointer-events-none`}></div>
    <div className="flex justify-between items-start mb-4">
      <div className={`p-3 rounded-xl ${colorClass.replace('from-', 'bg-').split(' ')[0]} bg-opacity-10 text-gray-700`}>
        {icon}
      </div>
      {trend > 0 && (
        <div className={`flex items-center text-xs font-bold px-2.5 py-1 rounded-full ${trend > 0 ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-600'}`}>
          {trend > 0 ? <TrendingUp size={14} className="mr-1" /> : <TrendingDown size={14} className="mr-1" />}
          {Math.abs(trend)}%
        </div>
      )}
    </div>
    <h3 className="text-gray-500 text-sm font-medium mb-1">{title}</h3>
    <div className="flex items-baseline space-x-2">
      <p className="text-3xl font-bold text-milquu-dark">{value}</p>
      {subtitle && <span className="text-xs text-gray-400 font-medium">{subtitle}</span>}
    </div>
  </motion.div>
);

// Initial state variables and components stay the same up to Revenue component

const Revenue = () => {
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [monthlyRevenueData, setMonthlyRevenueData] = useState([]);
  const [sourceData, setSourceData] = useState([]);
  const [stats, setStats] = useState({
    revenueToday: 0,
    revenueYesterday: 0,
    revenueThisMonth: 0,
    revenueThisYear: 0
  });
  const [pnl, setPnl] = useState({
    shopRevenue: 0,
    webRevenue: 0,
    cogs: 0,
    expenses: 0,
    netProfit: 0
  });

  const fetchRevenueData = async () => {
    try {
      const [revRes, erpRes] = await Promise.all([
        api.get(`/api/admin/revenue-analytics?year=${selectedYear}`),
        api.get('/api/erp/analytics?dateRange=This%20Year').catch(() => ({ data: null }))
      ]);
      const data = revRes.data;
      if (data) {
        setMonthlyRevenueData(data.monthlyRevenueData || []);
        setSourceData(data.sourceData || []);
        setStats(data.stats || {
          revenueToday: 0, revenueYesterday: 0, revenueThisMonth: 0, revenueThisYear: 0
        });
      }
      if (erpRes.data) {
        const m = erpRes.data;
        setPnl({
          shopRevenue: m.shopRevenue || 0,
          webRevenue: m.webRevenue || 0,
          cogs: m.cogs || 0,
          expenses: m.expenses || 0,
          netProfit: m.netProfit || 0
        });
      }
    } catch (error) {
      console.error('Error fetching revenue data:', error);
    }
  };

  const loadRevenueDataForView = useEffectEvent(() => {
    fetchRevenueData();
  });
  React.useEffect(() => scheduleRequest(loadRevenueDataForView), [selectedYear]);

  const [chartRange, setChartRange] = React.useState('active');

  const chartData = React.useMemo(() => {
    if (chartRange === 'all') return monthlyRevenueData;
    const firstNonZero = monthlyRevenueData.findIndex(d => (d.web + d.shop + d.sub) > 0);
    if (firstNonZero <= 0) return monthlyRevenueData;
    return monthlyRevenueData.slice(firstNonZero);
  }, [monthlyRevenueData, chartRange]);

  const exportData = monthlyRevenueData.map(d => ({
    'Month': d.month,
    'Web Sales': d.web,
    'Shop POS': d.shop,
    'Subscriptions': d.sub,
    'Total Revenue': d.web + d.shop + d.sub
  }));

  const trendToday = stats.revenueYesterday > 0 
    ? Math.round(((stats.revenueToday - stats.revenueYesterday) / stats.revenueYesterday) * 10000) / 100
    : null;

  return (
    <div className="w-full pb-10 font-sans">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-semibold text-slate-950 tracking-tight">Business Revenue Analytics</h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-0.5">Deep dive into revenue streams, channel performance, and sales growth.</p>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="relative">
            <select 
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="appearance-none bg-white border border-black/5 text-slate-700 pl-9 pr-8 py-2 rounded-full text-xs font-medium hover:bg-stone-100 transition-colors outline-none cursor-pointer"
            >
              <option value="2026">This Year (2026)</option>
              <option value="2025">Last Year (2025)</option>
              <option value="2024">2024</option>
            </select>
            <Calendar size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
          </div>
          <ExportButton data={exportData} filename={`Revenue_Export_${selectedYear}`} title={`Revenue Report - ${selectedYear}`} className="!bg-[#111111] !text-white hover:!bg-slate-800 !rounded-full !text-xs !font-semibold !px-4 !py-2" />
        </div>
      </div>

      {/* Top Borderless KPI Strip (Planex style) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 py-2 px-1 mb-6">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 text-stone-400">
            <IndianRupee size={16} />
            <span className="text-xs font-medium text-stone-500">Revenue Today</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-semibold text-slate-950 tabular-nums tracking-tight">₹{stats.revenueToday.toLocaleString('en-IN')}</span>
            {trendToday !== null && (
              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${trendToday >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                {trendToday >= 0 ? `+${trendToday}%` : `${trendToday}%`}
              </span>
            )}
          </div>
          <span className="text-[11px] text-stone-400">vs ₹{stats.revenueYesterday.toLocaleString('en-IN')} yesterday</span>
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 text-stone-400">
            <TrendingUp size={16} />
            <span className="text-xs font-medium text-stone-500">Revenue This Month</span>
          </div>
          <span className="text-2xl sm:text-3xl font-semibold text-slate-950 tabular-nums tracking-tight">₹{stats.revenueThisMonth.toLocaleString('en-IN')}</span>
          <span className="text-[11px] text-stone-400">Current Month</span>
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 text-stone-400">
            <CalendarDays size={16} />
            <span className="text-xs font-medium text-stone-500">Revenue This Year</span>
          </div>
          <span className="text-2xl sm:text-3xl font-semibold text-slate-950 tabular-nums tracking-tight">₹{stats.revenueThisYear.toLocaleString('en-IN')}</span>
          <span className="text-[11px] text-stone-400">YTD Gross</span>
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 text-stone-400">
            <TrendingUp size={16} />
            <span className="text-xs font-medium text-stone-500">Net Profit (YTD)</span>
          </div>
          <span className={`text-2xl sm:text-3xl font-semibold tabular-nums tracking-tight ${pnl.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
            ₹{pnl.netProfit.toLocaleString('en-IN')}
          </span>
          <span className="text-[11px] text-stone-400">Revenue - Purchases - Expenses</span>
        </div>
      </div>

      {/* Business P&L & Channel Split (YTD) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        {[
          { label: 'Shop POS Sales (Credit + Counter)', value: `₹${pnl.shopRevenue.toLocaleString('en-IN')}`, sub: 'Offline shop channel' },
          { label: 'Website & COD Sales', value: `₹${pnl.webRevenue.toLocaleString('en-IN')}`, sub: 'Online + Subscriptions' },
          { label: 'Vendor Purchases (COGS)', value: `₹${pnl.cogs.toLocaleString('en-IN')}`, sub: `Expenses: ₹${pnl.expenses.toLocaleString('en-IN')}` }
        ].map((card) => (
          <div key={card.label} className="bg-white border border-black/5 rounded-3xl p-5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">{card.label}</div>
            <div className="text-2xl font-semibold tabular-nums mt-1 text-slate-950">
              {card.value}
            </div>
            <div className="text-[11px] text-stone-400 mt-0.5">{card.sub}</div>
          </div>
        ))}
      </div>

      {/* Main Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        
        {/* Revenue Trend Area Chart */}
        <div className="lg:col-span-2 bg-white p-6 rounded-3xl border border-black/5 flex flex-col">
          <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
            <div>
              <h2 className="text-base font-semibold text-slate-950 tracking-tight">Revenue Trajectory</h2>
              <p className="text-xs text-stone-400 mt-0.5">Gross sales volume across all channels</p>
            </div>
            <div className="bg-[#F6F5F3] p-1 rounded-full flex items-center text-[11px] font-medium">
              <button
                onClick={() => setChartRange('active')}
                className={`px-3 py-1 rounded-full transition-colors cursor-pointer ${chartRange === 'active' ? 'bg-[#111111] text-white' : 'text-stone-500 hover:text-slate-900'}`}
              >
                Active Months
              </button>
              <button
                onClick={() => setChartRange('all')}
                className={`px-3 py-1 rounded-full transition-colors cursor-pointer ${chartRange === 'all' ? 'bg-[#111111] text-white' : 'text-stone-500 hover:text-slate-900'}`}
              >
                Full Year
              </button>
            </div>
          </div>
          <div className="flex-1 min-h-[350px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="planexCharcoalGlow" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#111111" stopOpacity={0.14} />
                    <stop offset="100%" stopColor="#111111" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ECEAE6" />
                <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#78716c' }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#78716c' }} tickFormatter={(val) => `₹${val/1000}k`} />
                <Tooltip content={<GlassTooltip />} cursor={{ stroke: '#d6d3d1', strokeWidth: 1, strokeDasharray: '4 4' }} />
                <Area 
                  type="monotone" 
                  dataKey={(d) => d.web + d.shop + d.sub} 
                  name="Total Revenue" 
                  stroke="#111111" 
                  strokeWidth={2.5} 
                  fillOpacity={1} 
                  fill="url(#planexCharcoalGlow)" 
                  activeDot={{ r: 5, fill: '#111111', stroke: '#ffffff', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Revenue Sources Donut Chart */}
        <div className="bg-white p-6 rounded-3xl border border-black/5 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-950 tracking-tight mb-0.5 flex items-center gap-2">
              <PieChartIcon size={16} className="text-stone-400" /> Revenue Sources
            </h2>
            <p className="text-xs text-stone-400 mb-4">Current Month Channel Share</p>
          </div>

          <div className="flex-1 min-h-[220px] flex items-center justify-center relative">
            {sourceData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={sourceData}
                    cx="50%"
                    cy="50%"
                    innerRadius={70}
                    outerRadius={94}
                    paddingAngle={4}
                    cornerRadius={6}
                    dataKey="value"
                    stroke="none"
                  >
                    {sourceData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<GlassTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-stone-400 text-xs">No data for this month</div>
            )}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-xl font-semibold text-slate-950 tabular-nums tracking-tight">₹{stats.revenueThisMonth.toLocaleString('en-IN')}</span>
              <span className="text-[10px] text-stone-400 uppercase font-semibold tracking-wider mt-0.5">Total</span>
            </div>
          </div>
          
          <div className="mt-4 space-y-2.5 pt-3 border-t border-black/5">
            <div className="flex justify-between items-center text-xs">
              <div className="flex items-center">
                <div className="w-2.5 h-2.5 rounded-full bg-[#059669] mr-2"></div>
                <span className="text-stone-600 font-medium">Subscriptions</span>
              </div>
              <span className="tabular-nums font-semibold text-slate-950">₹{(sourceData.find(s=>s.name==='Subscriptions')?.value || 0).toLocaleString('en-IN')} ({stats.revenueThisMonth ? Math.round((sourceData.find(s=>s.name==='Subscriptions')?.value || 0) / stats.revenueThisMonth * 100) : 0}%)</span>
            </div>
            <div className="flex justify-between items-center text-xs">
              <div className="flex items-center">
                <div className="w-2.5 h-2.5 rounded-full bg-[#2563eb] mr-2"></div>
                <span className="text-stone-600 font-medium">Website Sales</span>
              </div>
              <span className="tabular-nums font-semibold text-slate-950">₹{(sourceData.find(s=>s.name==='Website Sales')?.value || 0).toLocaleString('en-IN')} ({stats.revenueThisMonth ? Math.round((sourceData.find(s=>s.name==='Website Sales')?.value || 0) / stats.revenueThisMonth * 100) : 0}%)</span>
            </div>
            <div className="flex justify-between items-center text-xs">
              <div className="flex items-center">
                <div className="w-2.5 h-2.5 rounded-full bg-[#d97706] mr-2"></div>
                <span className="text-stone-600 font-medium">Shop POS</span>
              </div>
              <span className="tabular-nums font-semibold text-slate-950">₹{(sourceData.find(s=>s.name==='Shop POS')?.value || 0).toLocaleString('en-IN')} ({stats.revenueThisMonth ? Math.round((sourceData.find(s=>s.name==='Shop POS')?.value || 0) / stats.revenueThisMonth * 100) : 0}%)</span>
            </div>
          </div>
        </div>

      </div>

      {/* Revenue Comparison Bar Chart */}
      <div className="bg-white p-6 rounded-3xl border border-black/5 mb-8">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h2 className="text-base font-semibold text-slate-950 tracking-tight">Revenue Channel Comparison</h2>
            <p className="text-xs text-stone-400 mt-0.5">Stack-ranked performance across POS, Website and Daily Subscriptions</p>
          </div>
        </div>
        <div className="h-[340px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ECEAE6" />
              <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#78716c' }} dy={10} />
              <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#78716c' }} tickFormatter={(val) => `₹${val/1000}k`} />
              <Tooltip content={<GlassTooltip />} cursor={{ fill: '#F6F5F3' }} />
              <Legend iconType="circle" wrapperStyle={{ paddingTop: '20px', fontSize: '12px' }} />
              <Bar dataKey="sub" name="Subscriptions" stackId="a" fill="#059669" radius={[0, 0, 0, 0]} barSize={22} />
              <Bar dataKey="web" name="Website" stackId="a" fill="#111111" radius={[0, 0, 0, 0]} barSize={22} />
              <Bar dataKey="shop" name="Shop POS" stackId="a" fill="#d97706" radius={[8, 8, 0, 0]} barSize={22} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

    </div>
  );
};

export default Revenue;
