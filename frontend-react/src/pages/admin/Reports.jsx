import { useState } from 'react';
import api from '../../utils/api.js';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { 
  FileText, FileSpreadsheet, Calendar,
  TrendingUp, Package, DollarSign, PieChart
} from 'lucide-react';
import toast from '../../utils/toast';
import ReconciliationPanel from './ReconciliationPanel';

const reportsList = [
  { 
    id: 'financial', 
    category: 'Financial', 
    title: 'Profit & Loss (P&L) Statement', 
    description: 'Comprehensive breakdown of revenue, expenses, and net profit.',
    icon: DollarSign,
    color: 'text-green-600',
    bg: 'bg-green-50'
  },
  { 
    id: 'sales', 
    category: 'Sales', 
    title: 'Daily Sales & Revenue Report', 
    description: 'Detailed sales data across Website, Shop POS, and Subscriptions.',
    icon: TrendingUp,
    color: 'text-blue-600',
    bg: 'bg-blue-50'
  },
  { 
    id: 'inventory', 
    category: 'Inventory', 
    title: 'Stock Valuation & Movement', 
    description: 'Current stock levels, reorder alerts, and total inventory value.',
    icon: Package,
    color: 'text-purple-600',
    bg: 'bg-purple-50'
  },
  { 
    id: 'procurement', 
    category: 'Operations', 
    title: 'Milk Procurement & Wastage', 
    description: 'Farmer collection volumes, FAT/SNF quality, and production loss.',
    icon: PieChart,
    color: 'text-indigo-600',
    bg: 'bg-indigo-50'
  },
];

const Reports = () => {
  const [loadingReport, setLoadingReport] = useState(null);
  const [startDate, setStartDate] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-01-01`;
  });
  const [endDate, setEndDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [branch, setBranch] = useState('All Branches (Consolidated)');

  const validateDates = () => {
    if (startDate && endDate && startDate > endDate) {
      toast.error('Start date must be on or before end date.');
      return false;
    }
    return true;
  };

  const fetchReportData = async (reportId) => {
    const dateParams = {};
    if (startDate) dateParams.startDate = startDate;
    if (endDate) dateParams.endDate = endDate;

    switch (reportId) {
      case 'financial': {
        const res = await api.get('/api/erp/financial-summary', { params: dateParams });
        const s = res.data;
        return [
          { Category: 'Sales', LineItem: 'Shop POS Sales (Credit + Counter)', Amount: `Rs ${s.sales.shopRevenue.toLocaleString('en-IN')}` },
          { Category: 'Sales', LineItem: 'Website & COD Sales', Amount: `Rs ${s.sales.webRevenue.toLocaleString('en-IN')}` },
          { Category: 'Sales', LineItem: 'Subscription Sales', Amount: `Rs ${s.sales.subscriptionRevenue.toLocaleString('en-IN')}` },
          { Category: 'Sales', LineItem: 'Total Net Sales (Excl. Cancelled)', Amount: `Rs ${s.sales.netSales.toLocaleString('en-IN')}` },
          { Category: 'COGS', LineItem: 'Vendor Procurement Purchases', Amount: `Rs ${s.costs.totalPurchases.toLocaleString('en-IN')}` },
          { Category: 'Profit', LineItem: 'Gross Profit', Amount: `Rs ${s.profitability.grossProfit.toLocaleString('en-IN')}` },
          { Category: 'Expenses', LineItem: 'Operating Expenses', Amount: `Rs ${s.costs.operatingExpenses.toLocaleString('en-IN')}` },
          { Category: 'Profit', LineItem: 'Net Profit', Amount: `Rs ${s.profitability.netProfit.toLocaleString('en-IN')}` },
          { Category: 'Margin', LineItem: 'Net Profit Margin (%)', Amount: s.profitability.netMarginPct !== null ? `${s.profitability.netMarginPct}%` : 'N/A' },
          { Category: 'Cashflow', LineItem: 'Cash Collected (Period)', Amount: `Rs ${s.collections.cashCollected.toLocaleString('en-IN')}` },
          { Category: 'Receivables', LineItem: 'Unpaid Credit Receivables (Period)', Amount: `Rs ${s.collections.creditReceivablesInPeriod.toLocaleString('en-IN')}` }
        ];
      }
      case 'sales': {
        const res = await api.get('/api/erp/orders', { params: { page: 1, limit: 500, ...dateParams } });
        const list = Array.isArray(res.data) ? res.data : (res.data?.orders || []);
        return list.map(o => ({
          OrderId: String(o._id || '').slice(-8),
          Customer: o.name || o.customerName || o.user?.name || 'Walk-in',
          Channel: o.orderSource || 'Website',
          Payment: `${o.paymentMethod || 'COD'} (${o.isPaid ? 'PAID' : 'UNPAID'})`,
          Delivery: o.isDelivered ? 'Delivered' : (o.deliveryStatus || 'Pending'),
          Amount: o.totalPrice || 0,
          Date: new Date(o.scheduledDeliveryDate || o.createdAt).toLocaleDateString('en-IN')
        }));
      }
      case 'inventory': {
        const res = await api.get('/api/products?all=1');
        const list = Array.isArray(res.data) ? res.data : (res.data?.products || []);
        return list.map(p => ({
          Product: p.name,
          SKU: p.sku || `MIL-${String(p._id || '').slice(-6).toUpperCase()}`,
          Category: p.category || 'General',
          SellingPrice: p.price || 0,
          PurchasePrice: p.purchasePrice || 0,
          Stock: p.onHand ?? p.stock ?? 0,
          Valuation: Math.round(((p.onHand ?? p.stock ?? 0) * (p.purchasePrice || 0)) * 100) / 100
        }));
      }
      case 'procurement': {
        const res = await api.get('/api/erp/purchases', { params: dateParams });
        const list = Array.isArray(res.data) ? res.data : (res.data?.purchases || []);
        return list.map(p => ({
          Date: new Date(p.date || p.createdAt).toLocaleDateString('en-IN'),
          PO: p.poNumber || String(p._id || '').slice(-8),
          Supplier: p.supplierName || 'Vendor',
          Product: p.productName || 'Milk',
          Quantity: `${p.quantity || 0} ${p.unit || 'Litre'}`,
          Rate: p.pricePerUnit || 0,
          TotalCost: p.totalCost || 0,
          Paid: p.paidAmount || 0,
          Source: p.financierName || p.paymentMode || 'Direct'
        }));
      }
      default:
        return [];
    }
  };

  const handleExportCSV = async (reportId, title) => {
    if (!validateDates()) return;
    try {
      setLoadingReport(`${reportId}-csv`);
      const data = await fetchReportData(reportId);
      if (!data || data.length === 0) {
        toast.info('No records found for the selected date range.');
        return;
      }

      const headers = Object.keys(data[0]);
      const csvContent = [
        headers.join(','),
        ...data.map(row => headers.map(h => `"${String(row[h] ?? '').replace(/"/g, '""')}"`).join(','))
      ].join('\n');

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `${title.replace(/[^a-zA-Z0-9]+/g, '_')}_${startDate}_to_${endDate}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.success('CSV exported successfully.');
    } catch (error) {
      console.error('Export Error:', error);
      toast.error('Failed to export report.');
    } finally {
      setLoadingReport(null);
    }
  };

  const handleExportPDF = async (reportId, title) => {
    if (!validateDates()) return;
    try {
      setLoadingReport(`${reportId}-pdf`);
      const data = await fetchReportData(reportId);
      if (!data || data.length === 0) {
        toast.info('No records found for the selected date range.');
        return;
      }

      const doc = new jsPDF();
      doc.setFontSize(16);
      doc.text(`MilQuuFresh - ${title}`, 14, 18);
      doc.setFontSize(9);
      doc.setTextColor(100);
      doc.text(`Period: ${startDate} to ${endDate}  |  Branch: ${branch}`, 14, 25);
      doc.text(`Generated: ${new Date().toLocaleString('en-IN')} (Asia/Kolkata)`, 14, 30);

      const headers = Object.keys(data[0]);
      const rows = data.map(row => headers.map(h => String(row[h] ?? '')));

      autoTable(doc, {
        startY: 36,
        head: [headers],
        body: rows,
        theme: 'grid',
        styles: { fontSize: 8 },
        headStyles: { fillColor: [17, 17, 17] }
      });

      doc.save(`${title.replace(/[^a-zA-Z0-9]+/g, '_')}_${startDate}_to_${endDate}.pdf`);
      toast.success('PDF exported successfully.');
    } catch (error) {
      console.error('Export Error:', error);
      toast.error('Failed to export report.');
    } finally {
      setLoadingReport(null);
    }
  };

  return (
    <div className="w-full pb-10 font-sans">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-semibold text-slate-950 tracking-tight">Reports & Analytics</h1>
          <p className="text-stone-500 text-xs sm:text-sm mt-0.5">Generate and export comprehensive business intelligence reports.</p>
        </div>
      </div>

      {/* Report Generation Controls */}
      <div className="bg-white p-6 rounded-3xl border border-black/5 mb-6 flex flex-col md:flex-row gap-6 items-end">
        <div className="flex-1 w-full">
          <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-2">Report Date Range</label>
          <div className="flex flex-col sm:flex-row items-center gap-3">
            <div className="relative flex-1 w-full">
              <Calendar size={15} className="absolute left-3.5 top-1/2 transform -translate-y-1/2 text-stone-400" />
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full pl-10 pr-4 py-2 text-xs bg-[#F6F5F3] border border-transparent rounded-full focus:outline-none focus:border-black/15 text-slate-700"
              />
            </div>
            <span className="text-stone-400 text-xs font-medium">to</span>
            <div className="relative flex-1 w-full">
              <Calendar size={15} className="absolute left-3.5 top-1/2 transform -translate-y-1/2 text-stone-400" />
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full pl-10 pr-4 py-2 text-xs bg-[#F6F5F3] border border-transparent rounded-full focus:outline-none focus:border-black/15 text-slate-700"
              />
            </div>
          </div>
        </div>
        <div className="w-full md:w-64">
          <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-2">Branch / Location</label>
          <select
            value={branch}
            onChange={(e) => setBranch(e.target.value)}
            className="w-full px-4 py-2 text-xs bg-[#F6F5F3] border border-transparent rounded-full focus:outline-none focus:border-black/15 text-slate-700 cursor-pointer"
          >
            <option>All Branches (Consolidated)</option>
            <option>Panvel HQ</option>
            <option>Kharghar Store</option>
          </select>
        </div>
      </div>

      {/* Reports Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {reportsList.map((report) => {
          const Icon = report.icon;
          return (
            <div key={report.id} className="bg-white p-6 rounded-3xl border border-black/5 flex flex-col hover:border-black/15 transition-colors group">
              <div className="flex justify-between items-start mb-4">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${report.bg} ${report.color}`}>
                  <Icon size={24} />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 bg-gray-50 px-2 py-1 rounded">
                  {report.category}
                </span>
              </div>
              
              <h3 className="text-lg font-bold text-milquu-dark mb-2 leading-tight">{report.title}</h3>
              <p className="text-sm text-gray-500 mb-6 flex-1">{report.description}</p>
              
              <div className="flex space-x-3 pt-4 border-t border-gray-50">
                <button 
                  onClick={() => handleExportPDF(report.id, report.title)}
                  disabled={loadingReport === `${report.id}-pdf`}
                  className={`flex-1 flex items-center justify-center py-2 ${loadingReport === `${report.id}-pdf` ? 'opacity-50 cursor-not-allowed' : ''} bg-gray-50 text-gray-600 rounded-lg text-sm font-bold hover:bg-gray-100 transition-colors border border-gray-200`}
                >
                  {loadingReport === `${report.id}-pdf` ? (
                    <span className="w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin"></span>
                  ) : (
                    <><FileText size={16} className="mr-2" /> PDF</>
                  )}
                </button>
                <button 
                  onClick={() => handleExportCSV(report.id, report.title)}
                  disabled={loadingReport === `${report.id}-csv`}
                  className={`flex-1 flex items-center justify-center py-2 ${loadingReport === `${report.id}-csv` ? 'opacity-50 cursor-not-allowed' : ''} bg-green-50 text-green-700 rounded-lg text-sm font-bold hover:bg-green-100 transition-colors border border-green-200`}
                >
                  {loadingReport === `${report.id}-csv` ? (
                    <span className="w-4 h-4 border-2 border-green-700 border-t-transparent rounded-full animate-spin"></span>
                  ) : (
                    <><FileSpreadsheet size={16} className="mr-2" /> Excel</>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <ReconciliationPanel />
    </div>
  );
};

export default Reports;
