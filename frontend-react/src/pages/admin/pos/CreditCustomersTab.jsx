import {
  AlertCircle,
  Banknote,
  BookOpen,
  Calendar,
  Clock,
  Download,
  Edit3,
  FileText,
  MessageCircle,
  Phone,
  Search,
  Trash2,
  User,
  UserPlus,
  ArrowRight
} from 'lucide-react';

const formatINR = (n = 0) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;

const CreditCustomersTab = ({
  creditCycleFilter,
  creditSearch,
  creditSort,
  creditSummary,
  filteredCreditCustomers,
  handleOpenEditCycle,
  handleOpenEditCustomer,
  handleDeleteCustomer,
  handleOpenInvoiceModal,
  handleOpenSettleModal,
  handleSendWhatsAppReminder,
  setCreditCycleFilter,
  setCreditSearch,
  setCreditSort,
  setSelectedCreditCustomerForLedger,
  setShowAddCustomerModal,
  setShowLedgerModal,
  handleOpenCustomerDetail
}) => {
  const cycle10 = creditSummary.cycleBreakdown?.['10 Days'] || 0;
  const cycle15 = creditSummary.cycleBreakdown?.['15 Days'] || 0;
  const cycle30 = creditSummary.cycleBreakdown?.['30 Days'] || 0;

  return (
    <div className="space-y-6">
      {/* ===================================================================== */}
      {/* BORDERLESS 4-STAT INLINE METRIC STRIP (Planex / Overview Style)       */}
      {/* ===================================================================== */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 py-2 px-1">
        <div>
          <div className="flex items-center gap-2.5">
            <Banknote size={18} className="text-stone-400 shrink-0" />
            <span className="text-2xl sm:text-3xl font-semibold text-slate-950 tabular-nums tracking-tight">
              {formatINR(creditSummary.totalCreditOutstanding)}
            </span>
          </div>
          <div className="text-xs font-medium text-stone-500 mt-1">Total Outstanding</div>
          <div className="text-[11px] text-stone-400">
            {creditSummary.customersWithDuesCount || 0} customers with active dues
          </div>
        </div>

        <div>
          <div className="flex items-center gap-2.5">
            <User size={18} className="text-stone-400 shrink-0" />
            <span className="text-2xl sm:text-3xl font-semibold text-slate-950 tabular-nums tracking-tight">
              {creditSummary.totalCreditCustomers || 0}
            </span>
          </div>
          <div className="text-xs font-medium text-stone-500 mt-1">Registered Customers</div>
          <div className="text-[11px] text-stone-400">Shop regular ledger accounts</div>
        </div>

        <div>
          <div className="flex items-center gap-2.5">
            <AlertCircle
              size={18}
              className={creditSummary.overdueCount > 0 ? 'text-rose-500 shrink-0' : 'text-emerald-600 shrink-0'}
            />
            <span
              className={`text-2xl sm:text-3xl font-semibold tabular-nums tracking-tight ${
                creditSummary.overdueCount > 0 ? 'text-rose-600' : 'text-slate-950'
              }`}
            >
              {creditSummary.overdueCount || 0}
            </span>
          </div>
          <div className="text-xs font-medium text-stone-500 mt-1">Overdue Accounts</div>
          <div className="text-[11px] text-stone-400">
            {creditSummary.dueSoonCount || 0} due within 3 days
          </div>
        </div>

        <div>
          <div className="flex items-center gap-2.5">
            <Clock size={18} className="text-stone-400 shrink-0" />
            <span className="text-2xl sm:text-3xl font-semibold text-slate-950 tabular-nums tracking-tight">
              {cycle10 + cycle15 + cycle30}
            </span>
          </div>
          <div className="text-xs font-medium text-stone-500 mt-1">Billing Cycles</div>
          <div className="text-[11px] text-stone-400">
            10D: {cycle10} &middot; 15D: {cycle15} &middot; 30D: {cycle30}
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* CUSTOMERS DIRECTORY CARD (Planex White Rounded-3xl Card)              */}
      {/* ===================================================================== */}
      <section className="bg-white rounded-3xl border border-black/5 p-6 space-y-5">
        {/* Search & Filter Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative w-full lg:w-80">
            <Search size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              placeholder="Search customer name or phone..."
              value={creditSearch}
              onChange={(e) => setCreditSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-xs bg-[#F6F5F3] border border-black/5 rounded-full focus:outline-none focus:bg-white focus:ring-2 focus:ring-slate-900/10 transition-all placeholder:text-stone-400"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1 bg-[#F6F5F3] p-1 rounded-full border border-black/5">
              {[
                { id: 'ALL', label: 'All Cycles' },
                { id: '10 Days', label: '10 Days' },
                { id: '15 Days', label: '15 Days' },
                { id: '30 Days', label: '30 Days' },
                { id: 'OVERDUE', label: 'Overdue' }
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCreditCycleFilter(item.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${
                    creditCycleFilter === item.id
                      ? 'bg-[#111111] text-white shadow-2xs'
                      : 'text-stone-500 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <select
              value={creditSort}
              onChange={(e) => setCreditSort(e.target.value)}
              className="px-3.5 py-2 text-xs font-medium border border-black/5 rounded-full bg-[#F6F5F3] focus:outline-none text-slate-700 cursor-pointer"
            >
              <option value="dues_desc">Highest Dues First</option>
              <option value="due_date_asc">Soonest Due Date</option>
              <option value="name_asc">Name (A–Z)</option>
            </select>
          </div>
        </div>

        {/* Customer Cards Grid */}
        {filteredCreditCustomers.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredCreditCustomers.map((customer) => {
              const hasDues = customer.totalDue > 0;
              const isOverdue = customer.status === 'Overdue';
              const isDueSoon = customer.status === 'Due Soon';

              const statusPillCls = isOverdue
                ? 'bg-rose-50 text-rose-700'
                : isDueSoon
                ? 'bg-amber-50 text-amber-800'
                : hasDues
                ? 'bg-blue-50 text-blue-700'
                : 'bg-emerald-50 text-emerald-700';

              return (
                <div
                  key={customer.customerId}
                  onClick={() => handleOpenCustomerDetail && handleOpenCustomerDetail(customer)}
                  className="bg-[#FAF9F7] hover:bg-white rounded-2xl border border-black/5 hover:border-slate-300 p-5 transition-all flex flex-col justify-between cursor-pointer group"
                >
                  <div>
                    {/* Top Row: Avatar, Name & Edit/Delete/Cycle */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-[#111111] text-white flex items-center justify-center font-semibold text-sm shrink-0">
                          {customer.name?.charAt(0)?.toUpperCase() || 'C'}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h4 className="font-semibold text-slate-950 text-sm truncate group-hover:underline">
                              {customer.name}
                            </h4>
                            {handleOpenEditCustomer && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenEditCustomer(customer);
                                }}
                                className="p-1 text-stone-400 hover:text-slate-900 rounded-full hover:bg-stone-100 cursor-pointer"
                                title="Edit Customer"
                              >
                                <Edit3 size={12} />
                              </button>
                            )}
                            {handleDeleteCustomer && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteCustomer(customer);
                                }}
                                className="p-1 text-stone-400 hover:text-rose-600 rounded-full hover:bg-rose-50 cursor-pointer"
                                title="Delete Customer"
                              >
                                <Trash2 size={12} />
                              </button>
                            )}
                          </div>
                          {customer.phone ? (
                            <p className="text-xs text-stone-500 flex items-center gap-1 mt-0.5 tabular-nums">
                              <Phone size={11} className="text-stone-400" /> {customer.phone}
                            </p>
                          ) : (
                            <p className="text-[11px] text-stone-400 mt-0.5">No phone recorded</p>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (handleOpenEditCustomer) handleOpenEditCustomer(customer);
                          else handleOpenEditCycle(customer);
                        }}
                        className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-white border border-black/5 text-stone-600 hover:text-slate-950 flex items-center gap-1 shrink-0 cursor-pointer"
                        title="Edit Billing Cycle"
                      >
                        <Clock size={11} className="text-stone-400" />
                        <span>{customer.billingCycle || '15 Days'}</span>
                      </button>
                    </div>

                    {/* Middle Balance Box */}
                    <div className="my-4 p-3.5 rounded-2xl bg-white border border-black/5 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] font-medium text-stone-400 uppercase tracking-wider block">
                          Outstanding
                        </span>
                        <span
                          className={`text-xl font-semibold tabular-nums ${
                            hasDues ? 'text-slate-950' : 'text-emerald-700'
                          }`}
                        >
                          ₹{(customer.totalDue || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] font-medium text-stone-400 uppercase tracking-wider block">
                          Unpaid Bills
                        </span>
                        <span className="text-sm font-semibold text-slate-800 tabular-nums">
                          {customer.unpaidCount || 0} Bills
                        </span>
                      </div>
                    </div>

                    {/* Meta Info */}
                    <div className="flex items-center justify-between text-xs mb-4">
                      <span className="text-stone-500 flex items-center gap-1.5">
                        <Calendar size={13} className="text-stone-400" />
                        <span>
                          {customer.nextDueDate
                            ? `Due ${new Date(customer.nextDueDate).toLocaleDateString('en-IN', {
                                day: '2-digit',
                                month: 'short'
                              })}`
                            : 'No pending dues'}
                        </span>
                      </span>
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${statusPillCls}`}>
                        {customer.status}
                      </span>
                    </div>
                  </div>

                  {/* Action Footer */}
                  <div className="pt-3 border-t border-black/5 flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (handleOpenCustomerDetail) handleOpenCustomerDetail(customer);
                      }}
                      className="flex-1 py-2 px-3 rounded-full bg-[#111111] hover:bg-slate-800 text-white text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <span>Open Details</span>
                      <ArrowRight size={12} />
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedCreditCustomerForLedger(customer);
                        setShowLedgerModal(true);
                      }}
                      className="py-2 px-2.5 rounded-full bg-white border border-black/5 hover:bg-stone-100 text-slate-700 text-xs font-medium flex items-center gap-1 cursor-pointer"
                      title="View Ledger"
                    >
                      <FileText size={13} />
                    </button>

                    {handleOpenInvoiceModal && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenInvoiceModal(customer);
                        }}
                        className="py-2 px-2.5 rounded-full bg-white border border-black/5 hover:bg-stone-100 text-slate-700 text-xs font-medium flex items-center gap-1 cursor-pointer"
                        title="Download Milk Bill PDF"
                      >
                        <Download size={13} />
                      </button>
                    )}

                    {hasDues && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenSettleModal(customer);
                        }}
                        className="py-2 px-3 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium flex items-center gap-1 cursor-pointer"
                        title="Settle Dues"
                      >
                        <Banknote size={13} />
                        <span>Settle</span>
                      </button>
                    )}

                    {hasDues && customer.phone && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSendWhatsAppReminder(customer);
                        }}
                        className="py-2 px-2.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-medium cursor-pointer"
                        title="Send WhatsApp Reminder"
                      >
                        <MessageCircle size={13} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-16 flex flex-col items-center justify-center text-stone-400">
            <BookOpen size={40} className="mb-3 opacity-30" />
            <p className="font-semibold text-slate-700 text-sm">No shop customers match your filter</p>
            <p className="text-xs text-stone-400 mt-1">
              Add a regular customer to manage daily milk entries, calendar, and bills.
            </p>
            <button
              type="button"
              onClick={() => setShowAddCustomerModal(true)}
              className="mt-4 px-4 py-2 bg-[#111111] text-white rounded-full text-xs font-semibold hover:bg-slate-800 cursor-pointer flex items-center gap-1.5"
            >
              <UserPlus size={14} /> Add Customer
            </button>
          </div>
        )}
      </section>
    </div>
  );
};

export default CreditCustomersTab;
