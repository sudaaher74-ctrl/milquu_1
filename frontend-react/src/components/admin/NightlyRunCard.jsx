import { useState } from 'react';
import { AlertCircle, CheckCircle2, Moon } from 'lucide-react';
import { useToday } from '../../utils/useToday';
import { isAdminRole } from '../../utils/adminAccess';
import api from '../../utils/api';
import toast from '../../utils/toast';

const rupees = (n) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;
const primary = 'px-4 py-2 rounded-full bg-[#111111] text-white text-xs font-semibold disabled:opacity-60';

/** Makes the orders a nightly run missed. Asks on the page before charging. */
const RunOrders = ({ day, label, question, onDone }) => {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    try {
      const { data } = await api.post('/api/admin/subscription-engine/run', { day });
      const { ordered, autoPaused, errors } = data.summary;
      const result = `${ordered} order(s) made, ${autoPaused} paused for low balance`;
      if (errors) toast.error(`${result}, ${errors} failed. Try again.`);
      else toast.success(result);
      setAsking(false);
      onDone();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not make the orders');
    } finally {
      setBusy(false);
    }
  };

  if (!asking) return <button type="button" onClick={() => setAsking(true)} className={primary}>{label}</button>;
  return (
    <div className="space-y-2">
      <p className="text-sm text-slate-900">{question}</p>
      <div className="flex gap-2">
        <button type="button" onClick={run} disabled={busy} className={primary}>{busy ? 'Making orders…' : 'Yes, make orders'}</button>
        <button type="button" onClick={() => setAsking(false)} disabled={busy} className="px-4 py-2 rounded-full bg-white border border-black/10 text-xs font-medium text-slate-700">Not now</button>
      </div>
    </div>
  );
};

/** Whether tomorrow's subscription orders are made, and any that were missed. */
const NightlyRunCard = ({ role }) => {
  const { today, reload } = useToday();
  if (!today?.tomorrowRun) return null;

  const { tomorrowRun, missedToday } = today;
  const isAdmin = isAdminRole(role);

  return (
    <div className="space-y-3">
      {missedToday?.count > 0 && (
        <section className="rounded-3xl border border-red-200 bg-red-50 p-5 space-y-3">
          <div>
            <h2 className="text-base font-semibold text-red-700 flex items-center gap-2"><AlertCircle size={18} /> Milk orders missed for today</h2>
            <p className="text-sm text-slate-700 mt-1">
              Last night’s run did not make an order for {missedToday.names.join(', ')}. They have not been charged.
            </p>
          </div>
          {isAdmin && (
            <RunOrders
              day="today"
              label="Make these orders"
              question={`Charge ${missedToday.count} customer(s) ${rupees(missedToday.amount)} in total? Only do this if their milk will still be delivered today.`}
              onDone={reload}
            />
          )}
        </section>
      )}

      <section className="rounded-3xl border border-black/5 bg-white px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          {tomorrowRun.ran && !tomorrowRun.startsOn
            ? <CheckCircle2 size={18} className="text-emerald-600 mt-0.5 shrink-0" />
            : <Moon size={18} className="text-stone-500 mt-0.5 shrink-0" />}
          <div>
            <h2 className="text-sm font-semibold text-slate-950">Tomorrow’s subscription orders</h2>
            <p className={`text-xs mt-0.5 ${tomorrowRun.error ? 'text-red-700' : 'text-stone-600'}`}>
              {tomorrowRun.startsOn
                ? `On hold. No plan is charged before the first delivery on ${new Date(`${tomorrowRun.startsOn}T00:00:00+05:30`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' })}.`
                : tomorrowRun.ran
                ? `Done: ${tomorrowRun.ordered} order(s) made, ${tomorrowRun.refused} paused for low balance.`
                : tomorrowRun.error
                  ? `Not finished: ${tomorrowRun.error}`
                  : 'Made automatically from 9:30 pm tonight.'}
            </p>
          </div>
        </div>
        {isAdmin && !tomorrowRun.ran && tomorrowRun.canRun && (
          <RunOrders
            day="tomorrow"
            label="Make them now"
            question="This charges every customer due tomorrow. Nobody is charged twice."
            onDone={reload}
          />
        )}
      </section>
    </div>
  );
};

export default NightlyRunCard;
