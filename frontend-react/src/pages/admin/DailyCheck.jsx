import { useEffect, useEffectEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight } from 'lucide-react';
import api from '../../utils/api.js';
import toast from '../../utils/toast';
import { scheduleRequest } from '../../utils/scheduleRequest';

const rupees = (n = 0) => `${n < 0 ? '−' : ''}₹${Math.abs(n).toLocaleString('en-IN')}`;
const todayKey = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const shift = (key, days) => {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
const nice = (key) => new Date(`${key}T12:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
const litres = (unit) => (/^1\s*l/i.test(unit || '') ? 'L' : `× ${unit}`);
const errorText = (err) => err.response?.data?.message || 'Could not save. Please try again.';

const Card = ({ title, note, children }) => (
  <section className="bg-white rounded-2xl border border-black/5 p-5 mb-5">
    <h2 className="text-base font-semibold text-slate-950">{title}</h2>
    {note && <p className="text-xs text-stone-500 mt-0.5">{note}</p>}
    <div className="mt-4">{children}</div>
  </section>
);

/** A number box with its own Save button. Clears once saved. */
const SaveNumber = ({ label, placeholder, onSave, initial = '', button = 'Save' }) => {
  const [value, setValue] = useState(initial);
  const [saving, setSaving] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(value);
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setSaving(false);
    }
  };
  return (
    <form onSubmit={submit} className="flex items-center gap-2">
      <input
        type="number" min="0" step="any" aria-label={label} placeholder={placeholder} value={value}
        onChange={(e) => setValue(e.target.value)}
        className="w-24 border border-gray-200 rounded-lg px-2.5 py-1.5 text-sm"
      />
      <button type="submit" disabled={saving} className="px-3 py-1.5 rounded-lg bg-milquu-dark text-white text-xs font-semibold disabled:opacity-40">
        {saving ? 'Saving…' : button}
      </button>
    </form>
  );
};

const Difference = ({ amount, format }) => {
  if (!amount) return <span className="text-emerald-700 font-semibold">Matches</span>;
  return (
    <span className="text-rose-700 font-semibold">
      {format(Math.abs(amount))} {amount < 0 ? 'missing' : 'extra'}
    </span>
  );
};

const cell = 'px-3 py-2.5 text-right whitespace-nowrap';
const head = 'px-3 py-2 text-[11px] font-semibold text-stone-500 whitespace-nowrap';

const DailyCheck = () => {
  const [date, setDate] = useState(todayKey());
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [showRows, setShowRows] = useState(false);
  const [confirming, setConfirming] = useState('');

  const load = async (day = date) => {
    try {
      setError('');
      const res = await api.get('/api/erp/daily-check', { params: { date: day } });
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load the daily check.');
    }
  };
  const loadDate = useEffectEvent(() => load(date));
  useEffect(() => scheduleRequest(loadDate), [date]);

  const countShelf = async (row, counted) => {
    const res = await api.post('/api/erp/stock/count', { product: row.product, counted });
    toast.success(res.data.difference ? `${row.name}: corrected by ${res.data.difference}` : `${row.name} matches`);
    await load();
  };
  const countDrawer = async (counted) => {
    await api.post('/api/erp/cash/count', { counted });
    toast.success('Cash count saved');
    await load();
  };
  const setLimit = async (row, value) => {
    await api.put(`/api/products/${row.product}`, { dailyLimit: value });
    toast.success(value === '' ? `${row.name} now sells from stock` : `${row.name}: up to ${value} a day online`);
    await load();
  };
  const matchPurchase = async (problem) => {
    try {
      const res = await api.post(`/api/erp/purchases/${problem.matchPurchase}/match-financier`);
      toast.success(res.data.message);
      setConfirming('');
      await load();
    } catch (err) {
      toast.error(errorText(err));
    }
  };

  if (!data) {
    return <p className="p-8 text-sm text-stone-500">{error || 'Working out today…'}</p>;
  }

  const { drawer, channels, rows } = data.money;
  const active = data.stock.filter((r) => r.left || r.opening || r.bought || r.shop || r.online || r.plans || r.wasted || r.category === 'milk');
  const milk = data.stock.filter((r) => r.category === 'milk');

  return (
    <div className="max-w-6xl mx-auto pb-10 font-sans">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-2xl font-bold text-milquu-dark tracking-tight">Daily Check</h1>
          <p className="text-sm text-stone-500 mt-0.5">Shop, website and plans together. Do this once at closing.</p>
        </div>
        <div className="flex items-center gap-1">
          <button aria-label="Day before" onClick={() => setDate(shift(date, -1))} className="p-2 rounded-lg hover:bg-white"><ChevronLeft size={18} /></button>
          <span className="text-sm font-semibold w-32 text-center">{date === todayKey() ? 'Today' : nice(date)}</span>
          <button aria-label="Day after" disabled={date >= todayKey()} onClick={() => setDate(shift(date, 1))} className="p-2 rounded-lg hover:bg-white disabled:opacity-30"><ChevronRight size={18} /></button>
        </div>
      </div>
      {error && <p className="mb-4 text-sm text-rose-700">{error}</p>}

      <Card title={data.problems.length ? data.problems.length === 1 ? '1 thing does not match' : `${data.problems.length} things do not match` : 'Everything matches'}>
        {data.problems.length === 0 ? (
          <p className="text-sm text-emerald-700 flex items-center gap-2"><CheckCircle2 size={16} /> Wallets, purchases, khata, plans and stock agree.</p>
        ) : (
          <ul className="divide-y divide-gray-100 max-h-96 overflow-y-auto">
            {data.problems.map((p) => (
              <li key={p.title} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex gap-2.5 min-w-0">
                  <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{p.title}</p>
                    <p className="text-xs text-stone-500">{p.date ? `${nice(p.date)}. ` : ''}{p.detail}</p>
                  </div>
                </div>
                {!p.matchPurchase && <Link to={p.link} className="text-xs font-semibold text-milquu-blue">Open</Link>}
                {p.matchPurchase && confirming !== p.matchPurchase && (
                  <button onClick={() => setConfirming(p.matchPurchase)} className="text-xs font-semibold text-milquu-blue">
                    {p.difference > 0 ? 'Add to khata' : 'Correct khata'}
                  </button>
                )}
                {p.matchPurchase && confirming === p.matchPurchase && (
                  <span className="flex items-center gap-2 text-xs">
                    {p.difference > 0 ? 'Add' : 'Take off'} {rupees(Math.abs(p.difference))}?
                    <button onClick={() => matchPurchase(p)} className="px-2.5 py-1 rounded-lg bg-milquu-dark text-white font-semibold">Yes</button>
                    <button onClick={() => setConfirming('')} className="px-2 py-1 text-stone-500">No</button>
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Products" note="Opening + bought − shop − online − plans − wasted = left. Enter every sale and purchase first, then count.">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className={`${head} text-left`}>Product</th>
                {['Opening', 'Bought', 'Shop', 'Online', 'Plans', 'Wasted', 'Should be left', data.isToday ? 'You counted' : 'Count'].map((h) => <th key={h} className={`${head} text-right`}>{h}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {active.map((r) => (
                <tr key={r.product}>
                  <td className="px-3 py-2.5 font-medium text-slate-900">{r.name} <span className="text-xs text-stone-400">{r.unit}</span></td>
                  <td className={cell}>{r.opening}</td>
                  <td className={cell}>{r.bought}</td>
                  <td className={cell}>{r.shop}</td>
                  <td className={cell}>{r.online}</td>
                  <td className={cell}>{r.plans}</td>
                  <td className={cell}>{r.wasted}{r.corrected ? <span className="block text-[11px] text-stone-400">changed {r.corrected}</span> : null}</td>
                  <td className={`${cell} font-bold ${r.left < 0 ? 'text-rose-700' : ''}`}>{r.left}</td>
                  <td className={cell}>
                    {(r.counted != null || r.difference !== 0) && (
                      <span className="block text-xs mb-1">{r.counted != null ? `${r.counted}: ` : ''}<Difference amount={r.difference} format={(n) => n} /></span>
                    )}
                    {data.isToday && <SaveNumber key={`${r.product}-${r.left}`} label={`Count of ${r.name}`} placeholder="Count" onSave={(v) => countShelf(r, v)} />}
                    {!data.isToday && r.counted == null && !r.difference && <span className="text-xs text-stone-400">Not counted</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Link to="/admin/wastage" className="inline-block mt-3 text-xs font-semibold text-milquu-blue">Milk spoilt or spilt? Record it in Wastage</Link>
      </Card>

      <Card title="Money" note="Everything received and paid, however it was paid. Paying from a wallet is not counted again.">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr><th className={`${head} text-left`}>Where</th><th className={`${head} text-right`}>Came in</th><th className={`${head} text-right`}>Went out</th><th className={`${head} text-right`}>Net</th></tr></thead>
            <tbody className="divide-y divide-gray-100">
              {Object.entries(channels).map(([name, t]) => (
                <tr key={name}>
                  <td className="px-3 py-2.5 font-medium">{name}</td>
                  <td className={cell}>{rupees(t.in)}</td>
                  <td className={cell}>{rupees(t.out)}</td>
                  <td className={`${cell} font-bold`}>{rupees(t.net)}</td>
                </tr>
              ))}
              {!Object.keys(channels).length && <tr><td colSpan="4" className="px-3 py-3 text-stone-500">No money came in or went out.</td></tr>}
            </tbody>
          </table>
        </div>
        {rows.length > 0 && (
          <button onClick={() => setShowRows(!showRows)} className="mt-2 text-xs font-semibold text-milquu-blue">
            {showRows ? 'Hide the list' : `See all ${rows.length}`}
          </button>
        )}
        {showRows && (
          <ul className="mt-2 max-h-72 overflow-y-auto divide-y divide-gray-50 text-sm">
            {rows.map((r, i) => (
              <li key={i} className="py-2 px-3 flex justify-between gap-3">
                <span>{r.what}{r.who && <span className="text-stone-500"> · {r.who}</span>}</span>
                <span className="whitespace-nowrap">{rupees(r.amount)} <span className="text-xs text-stone-400">{r.channel}</span></span>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-4 p-4 rounded-xl bg-stone-50 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm">
            Cash that should be in the drawer: <strong>{rupees(drawer.expected)}</strong>
            <span className="block text-xs text-stone-500">
              {drawer.openingDate ? `Includes ${rupees(drawer.opening)} counted on ${nice(drawer.openingDate)}` : 'Starts from zero until your first count'}
            </span>
            {drawer.counted != null && (
              <span className="block mt-1">You counted {rupees(drawer.counted)}: <Difference amount={Math.round((drawer.counted - drawer.expected) * 100) / 100} format={rupees} /></span>
            )}
          </div>
          {data.isToday && <SaveNumber key={`cash-${drawer.counted}`} label="Cash counted in the drawer" placeholder="₹ counted" onSave={countDrawer} />}
        </div>

        <dl className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
          {[
            ['Shop customers owe you', data.totals.creditDue, `${rupees(data.totals.creditOverdue)} is overdue`],
            ['You owe your financier', data.totals.financierDue, 'From the Financier Khata'],
            ['Customer wallet money you hold', data.totals.wallets, 'Not your income yet']
          ].map(([label, amount, note]) => (
            <div key={label} className="p-4 rounded-xl border border-gray-100">
              <dt className="text-xs text-stone-500">{label}</dt>
              <dd className="text-lg font-bold text-slate-950">{rupees(amount)}</dd>
              <dd className="text-xs text-stone-500">{note}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card title={`Milk to buy for ${nice(data.buy.date)}`} note="Shop is the average of the last 4 same weekdays. Orders close at 9 pm, so look again after that.">
        {data.buy.rows.length === 0 && <p className="text-sm text-stone-500">Nothing is due yet.</p>}
        {data.buy.rows.map((r) => (
          <div key={r.product} className="flex flex-wrap items-center justify-between gap-2 py-2 border-b border-gray-50 last:border-0 text-sm">
            <span><strong>{r.name}</strong><span className="block text-xs text-stone-500">Plans {r.plans} + online {r.online} + shop about {r.shop} − already here {r.onShelf}</span></span>
            <strong className="text-lg">{r.buy} {litres(r.unit)}</strong>
          </div>
        ))}
        {data.buy.unmatchedShop > 0 && (
          <p className="mt-2 text-sm text-amber-800">Plus about {data.buy.unmatchedShop} L for the shop, sold under a product that has been deleted.</p>
        )}
      </Card>

      <Card title="Most you can sell online per day" note="The website stops taking orders for a day when plans and orders reach this. Leave it empty to sell only what is on the shelf.">
        {milk.length === 0 && <p className="text-sm text-stone-500">Add a milk product first.</p>}
        {milk.map((r) => (
          <div key={r.product} className="flex items-center justify-between gap-3 py-2 text-sm">
            <span className="font-medium">{r.name} <span className="text-xs text-stone-400">{r.unit}</span></span>
            <SaveNumber key={`${r.product}-${r.dailyLimit}`} label={`Daily online limit for ${r.name}`} placeholder="No limit set" initial={r.dailyLimit ?? ''} onSave={(v) => setLimit(r, v)} />
          </div>
        ))}
      </Card>
    </div>
  );
};

export default DailyCheck;
