import { scheduleRequest } from '../../utils/scheduleRequest';
import { useEffect, useState } from 'react';
import api from '../../utils/api.js';
import { RefreshCw, CheckCircle2, AlertTriangle, ShieldCheck } from 'lucide-react';

const formatINR = (n = 0) => `₹${Math.round((Number(n) || 0) * 100) / 100}`.replace(/(\d)(?=(\d\d)+\d(\.|$))/g, '$1,');

const StatusPill = ({ status }) => {
  const ok = status === 'Matched' || status === 'Healthy' || status === 'Current';
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
        ok ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'
      }`}
    >
      {ok ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />}
      {status}
    </span>
  );
};

const ReconciliationPanel = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.get('/api/erp/reconciliation');
      setData(res.data);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load reconciliation snapshot.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => scheduleRequest(load), []);

  if (loading) {
    return (
      <div className="bg-white rounded-3xl border border-black/5 p-8 text-center text-xs text-stone-400">
        Computing cross-ledger reconciliation…
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-3xl border border-rose-200 p-6 flex items-center justify-between gap-4">
        <span className="text-xs text-rose-700 font-medium">{error}</span>
        <button
          onClick={load}
          className="px-4 py-2 bg-[#111111] text-white rounded-full text-xs font-semibold cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!data) return null;

  const { purchases, financier, wallet, inventory, receivables } = data;

  return (
    <div className="space-y-6 mt-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-950 tracking-tight flex items-center gap-2">
            <ShieldCheck size={18} className="text-stone-400" />
            Read-Only Cross-Ledger Reconciliation
          </h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Live audit comparing Purchases, Financier Khata, Wallets, Inventory, and Customer Receivables. No records are modified.
          </p>
        </div>
        <button
          onClick={load}
          className="px-3.5 py-2 bg-white border border-black/5 hover:bg-stone-100 text-slate-700 rounded-full text-xs font-medium flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
        >
          <RefreshCw size={13} /> Refresh Audit
        </button>
      </div>

      {/* Summary Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Purchases */}
        <div className="bg-white rounded-3xl border border-black/5 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-950">Purchases Ledger</span>
            <StatusPill status={purchases.status} />
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <div className="text-stone-400">Total Billed</div>
              <div className="font-semibold text-slate-950 tabular-nums">{formatINR(purchases.expectedAmount)}</div>
            </div>
            <div>
              <div className="text-stone-400">Total Paid</div>
              <div className="font-semibold text-slate-950 tabular-nums">{formatINR(purchases.actualAmount)}</div>
            </div>
          </div>
          <div className="text-[11px] text-stone-500 pt-2 border-t border-black/5">
            {purchases.recordCount} active POs &middot; {purchases.rowMismatches.length} qty×rate mismatches
          </div>
        </div>

        {/* Financier */}
        <div className="bg-white rounded-3xl border border-black/5 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-950">Purchases vs Financier</span>
            <StatusPill status={financier.status} />
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <div className="text-stone-400">Purchases Total</div>
              <div className="font-semibold text-slate-950 tabular-nums">{formatINR(financier.purchaseTotalCost)}</div>
            </div>
            <div>
              <div className="text-stone-400">Financier Funded</div>
              <div className="font-semibold text-slate-950 tabular-nums">{formatINR(financier.financierFundedTotal)}</div>
            </div>
          </div>
          <div className="text-[11px] text-stone-500 pt-2 border-t border-black/5">
            Difference: <strong className="text-slate-900 tabular-nums">{formatINR(financier.purchaseVsFinancierDiff)}</strong> &middot; {financier.discrepancies.length} unmatched/partial dates
          </div>
        </div>

        {/* Wallet */}
        <div className="bg-white rounded-3xl border border-black/5 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-950">Wallet Liability</span>
            <StatusPill status={wallet.status} />
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <div className="text-stone-400">Ledger Net (Cr − Dr)</div>
              <div className="font-semibold text-slate-950 tabular-nums">{formatINR(wallet.expectedAmount)}</div>
            </div>
            <div>
              <div className="text-stone-400">User Balances Sum</div>
              <div className="font-semibold text-slate-950 tabular-nums">{formatINR(wallet.actualAmount)}</div>
            </div>
          </div>
          <div className="text-[11px] text-stone-500 pt-2 border-t border-black/5">
            Credits: {formatINR(wallet.totalCredits)} &middot; Debits: {formatINR(wallet.totalDebits)} &middot; {wallet.activeWallets} active
          </div>
        </div>

        {/* Inventory */}
        <div className="bg-white rounded-3xl border border-black/5 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-950">Inventory Integrity</span>
            <StatusPill status={inventory.status} />
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <div className="text-stone-400">Total Valuation</div>
              <div className="font-semibold text-slate-950 tabular-nums">{formatINR(inventory.totalValuation)}</div>
            </div>
            <div>
              <div className="text-stone-400">Negative Stock</div>
              <div className={`font-semibold tabular-nums ${inventory.negativeStockItems.length > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                {inventory.negativeStockItems.length} item(s)
              </div>
            </div>
          </div>
          {inventory.negativeStockItems.length > 0 && (
            <div className="text-[11px] text-rose-600 pt-2 border-t border-black/5">
              Flagged: {inventory.negativeStockItems.map((i) => `${i.name} (${i.stock})`).join(', ')}
            </div>
          )}
        </div>

        {/* Receivables & Aging */}
        <div className="bg-white rounded-3xl border border-black/5 p-5 space-y-3 md:col-span-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-950">Customer Credit Receivables &amp; Aging</span>
            <StatusPill status={receivables.status} />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            {[
              { label: 'Not Yet Due', b: receivables.aging.notYetDue },
              { label: '1–7 Days', b: receivables.aging.days1to7 },
              { label: '8–30 Days', b: receivables.aging.days8to30 },
              { label: '31–60 Days', b: receivables.aging.days31to60 },
              { label: '61+ Days', b: receivables.aging.days61Plus }
            ].map((item) => (
              <div key={item.label} className="bg-[#F6F5F3] rounded-2xl p-3">
                <div className="text-[10px] font-medium text-stone-500">{item.label}</div>
                <div className="font-semibold text-slate-950 tabular-nums mt-0.5">{formatINR(item.b.amount)}</div>
                <div className="text-[10px] text-stone-400">{item.b.count} bills</div>
              </div>
            ))}
          </div>
          <div className="text-[11px] text-stone-500 pt-1">
            Total Receivables: <strong className="text-slate-900">{formatINR(receivables.totalReceivables)}</strong> &middot; Overdue: <strong className="text-amber-700">{formatINR(receivables.overdueReceivables)}</strong> ({receivables.unpaidBillCount} unpaid bills)
          </div>
        </div>
      </div>

      {/* Financier Discrepancies Table (if any) */}
      {financier.discrepancies.length > 0 && (
        <div className="bg-white rounded-3xl border border-black/5 p-6">
          <h3 className="text-sm font-semibold text-slate-950 mb-1">Financier Cross-Ledger Review Items</h3>
          <p className="text-xs text-stone-400 mb-4">
            Purchases whose cost differs from financier entries on the same date or purchase link. Review manually before posting any adjustment.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-[11px] text-stone-400 border-b border-black/5">
                  <th className="pb-2 font-medium">Reference</th>
                  <th className="pb-2 font-medium">Date</th>
                  <th className="pb-2 font-medium text-right">Purchase</th>
                  <th className="pb-2 font-medium text-right">Financed</th>
                  <th className="pb-2 font-medium text-right">Diff</th>
                  <th className="pb-2 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5">
                {financier.discrepancies.slice(0, 15).map((d) => (
                  <tr key={`${d.reference}-${d.date}`}>
                    <td className="py-2.5 font-medium text-slate-900">{d.reference}</td>
                    <td className="py-2.5 text-stone-500">{d.date}</td>
                    <td className="py-2.5 text-right tabular-nums">{formatINR(d.purchaseAmount)}</td>
                    <td className="py-2.5 text-right tabular-nums">{formatINR(d.financedAmount)}</td>
                    <td className="py-2.5 text-right tabular-nums font-semibold text-amber-700">{formatINR(d.difference)}</td>
                    <td className="py-2.5 text-right">
                      <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[10px] font-semibold">
                        {d.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default ReconciliationPanel;
