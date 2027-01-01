import { useState } from 'react';
import { X, Landmark, Plus } from 'lucide-react';
import api from '../../../utils/api';
import toast from '../../../utils/toast';

const SHOP_POUCH_PRESETS = [
  {
    name: 'Cow Milk (Pouch)',
    category: 'milk',
    unit: '1 Litre',
    price: 66,
    purchasePrice: 56,
    stock: 0,
    shopOnly: true,
    image: '/img/products/cow-milk-pouch.webp',
  },
  {
    name: 'Buffalo Milk (Pouch)',
    category: 'milk',
    unit: '1 Litre',
    price: 72,
    purchasePrice: 60,
    stock: 0,
    shopOnly: true,
    image: '/img/products/buffalo-milk-pouch.webp',
  },
];

// Extracted from Purchases.jsx. Receives the page state and
// handlers it uses as props of the same name.
const PurchaseFormModal = ({
  computedBalance,
  computedTotalCost,
  editingId,
  existingSupplierNames,
  formData,
  handleSavePurchase,
  isModalOpen,
  marginPercentage,
  onRefreshProducts,
  products,
  setEditingId,
  setFormData,
  setIsModalOpen,
  financiers = [],
  purchaseSubmitting = false
}) => {
  const [addingPouchName, setAddingPouchName] = useState('');
  const selectedFinancier = financiers?.find(f => f._id === formData.financierId) || financiers?.[0];
  const effectivePaid = Number(formData.paidAmount) || (formData.status === 'Paid' ? computedTotalCost : 0);

  const sortedProducts = [...(products || [])].sort((a, b) => {
    const aPouch = Boolean(a.shopOnly) || (a.name || '').toLowerCase().includes('pouch');
    const bPouch = Boolean(b.shopOnly) || (b.name || '').toLowerCase().includes('pouch');
    return Number(bPouch) - Number(aPouch);
  });

  const missingShopPouches = SHOP_POUCH_PRESETS.filter(
    (preset) => !sortedProducts.some((p) => (p.name || '').trim().toLowerCase() === preset.name.toLowerCase())
  );

  const handleQuickAddPouch = async (preset) => {
    setAddingPouchName(preset.name);
    try {
      await api.post('/api/products', preset);
      toast.success(`Added "${preset.name}" (Shop Only — hidden from website)`);
      if (typeof onRefreshProducts === 'function') {
        await onRefreshProducts();
      }
      setFormData((prev) => ({
        ...prev,
        productName: preset.name,
        rate: String(preset.purchasePrice),
        sellingPrice: String(preset.price),
      }));
    } catch (err) {
      console.error('Error adding shop pouch product:', err);
      toast.error(err?.response?.data?.message || `Could not add ${preset.name}`);
    } finally {
      setAddingPouchName('');
    }
  };

  return (
    <>
      {/* ========================================================================= */}
      {/* MODAL 4: ADD / EDIT PURCHASE ORDER                                       */}
      {/* ========================================================================= */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-gray-900/60 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-xl bg-white rounded-3xl shadow-2xl p-6 my-auto z-10 max-h-[92vh] flex flex-col">
            <div className="flex justify-between items-center mb-4 pb-2 border-b border-gray-100 shrink-0">
              <h2 className="text-xl font-sans font-bold text-milquu-dark">
                {editingId ? 'Edit Purchase Order' : 'Create New Purchase Order'}
              </h2>
              <button
                onClick={() => { setIsModalOpen(false); setEditingId(null); }}
                className="text-gray-400 hover:text-gray-700 p-1 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSavePurchase} className="space-y-4 overflow-y-auto pr-1">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Date</label>
                  <input
                    required
                    type="date"
                    name="date"
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    className="w-full border border-gray-200 rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-milquu-blue"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Supplier / Vendor Name</label>
                  <input
                    required
                    type="text"
                    name="supplierName"
                    list="po-supplier-list"
                    value={formData.supplierName}
                    onChange={(e) => setFormData({ ...formData, supplierName: e.target.value })}
                    placeholder="e.g. Ramesh Patil (Dairy)"
                    className="w-full border border-gray-200 rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-milquu-blue"
                  />
                  <datalist id="po-supplier-list">
                    {existingSupplierNames.map((s, idx) => (
                      <option key={idx} value={s} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Supplier Phone (For Bill & WA)</label>
                  <input
                    type="text"
                    name="supplierPhone"
                    value={formData.supplierPhone}
                    onChange={(e) => setFormData({ ...formData, supplierPhone: e.target.value })}
                    placeholder="e.g. 9876543210"
                    className="w-full border border-gray-200 rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-milquu-blue"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Category</label>
                  <select
                    required
                    name="category"
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full border border-gray-200 rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-milquu-blue"
                  >
                    <option value="Raw Milk">Raw Milk</option>
                    <option value="Packaging">Packaging</option>
                    <option value="Transport">Transport</option>
                    <option value="Feed & Fodder">Feed & Fodder</option>
                    <option value="Veterinary">Veterinary</option>
                    <option value="Equipment">Equipment</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Product / Material Name</label>
                <div className="flex gap-2">
                  <select
                    name="productName"
                    value={formData.productName}
                    onChange={(e) => {
                      const selProd = products.find(p => p.name === e.target.value);
                      setFormData({
                        ...formData,
                        productName: e.target.value,
                        rate: selProd?.purchasePrice ? selProd.purchasePrice.toString() : formData.rate,
                        sellingPrice: selProd?.price ? selProd.price.toString() : formData.sellingPrice
                      });
                    }}
                    className="flex-1 border border-gray-200 rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-milquu-blue"
                  >
                    <option value="" disabled>Select from products catalog</option>
                    {sortedProducts.map((p) => (
                      <option key={p._id} value={p.name}>
                        {p.name}{p.shopOnly ? ' (Shop Only)' : ''}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="Or type custom item..."
                    value={formData.productName}
                    onChange={(e) => setFormData({ ...formData, productName: e.target.value })}
                    className="flex-1 border border-gray-200 rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-milquu-blue"
                  />
                </div>
                {missingShopPouches.length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-medium text-emerald-800">Quick-add Shop Pouch Milk:</span>
                    {missingShopPouches.map((preset) => (
                      <button
                        key={preset.name}
                        type="button"
                        disabled={addingPouchName === preset.name}
                        onClick={() => handleQuickAddPouch(preset)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <Plus size={12} />
                        <span>{addingPouchName === preset.name ? 'Adding...' : preset.name}</span>
                      </button>
                    ))}
                  </div>
                )}
                {formData.productName && (
                  products.some((p) => p.name.toLowerCase() === formData.productName.trim().toLowerCase())
                    ? <p className="text-xs text-emerald-700 mt-1">This will be added to {formData.productName}&apos;s stock.</p>
                    : <p className="text-xs text-amber-700 mt-1">This is not one of your products, so no stock will be added. If you sell it, pick it from the list.</p>
                )}
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Purchase Quantity</label>
                  <input
                    required
                    type="number"
                    min="0.1"
                    step="any"
                    name="quantity"
                    value={formData.quantity}
                    onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                    placeholder="e.g. 100"
                    className="w-full border border-gray-200 rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-milquu-blue"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Unit</label>
                  <select
                    name="unit"
                    value={formData.unit}
                    onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-milquu-blue"
                  >
                    <option value="Litre">Litre</option>
                    <option value="Kg">Kg</option>
                    <option value="Units">Units / Pcs</option>
                    <option value="Bags">Bags</option>
                    <option value="Box">Box</option>
                    <option value="Trips">Trips</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Purchase Rate / Unit (₹)</label>
                  <input
                    required
                    type="number"
                    min="0"
                    step="any"
                    name="rate"
                    value={formData.rate}
                    onChange={(e) => setFormData({ ...formData, rate: e.target.value })}
                    placeholder="e.g. 55"
                    className="w-full border border-gray-200 rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-milquu-blue"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Total Bill Cost (₹)</label>
                  <div className="w-full border border-gray-200 bg-gray-50 rounded-xl px-4 py-2 text-sm font-bold text-milquu-dark">
                    ₹{computedTotalCost.toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Selling Price / Unit (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    name="sellingPrice"
                    value={formData.sellingPrice}
                    onChange={(e) => setFormData({ ...formData, sellingPrice: e.target.value })}
                    placeholder="e.g. 75"
                    className="w-full border border-gray-200 rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-milquu-blue"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Expected Margin (%)</label>
                  <div className="w-full border border-gray-200 bg-gray-50 rounded-xl px-4 py-2 text-sm font-semibold text-emerald-700">
                    {marginPercentage}%
                  </div>
                </div>
              </div>

              {/* Payment Section */}
              <div className="bg-gray-50 p-4 rounded-2xl border border-gray-200 space-y-3">
                <p className="text-xs font-bold text-gray-700 uppercase tracking-wider">Payment & Settlement</p>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Amount Paid (₹)</label>
                    <input
                      type="number"
                      min="0"
                      name="paidAmount"
                      value={formData.paidAmount}
                      onChange={(e) => setFormData({ ...formData, paidAmount: e.target.value })}
                      placeholder="0 if pending"
                      className="w-full border border-gray-200 bg-white rounded-xl px-3 py-1.5 text-xs font-semibold focus:outline-none focus:border-milquu-blue"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Payment Mode</label>
                    <select
                      name="paymentMode"
                      value={formData.paymentMode}
                      onChange={(e) => setFormData({ ...formData, paymentMode: e.target.value })}
                      className="w-full border border-gray-200 bg-white rounded-xl px-2 py-1.5 text-xs focus:outline-none focus:border-milquu-blue"
                    >
                      <option value="Cash">Cash</option>
                      <option value="UPI">UPI / QR</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="Cheque">Cheque</option>
                      <option value="Credit">Credit / Due</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Status</label>
                    <select
                      name="status"
                      value={formData.status}
                      onChange={(e) => {
                        const newStatus = e.target.value;
                        setFormData({
                          ...formData,
                          status: newStatus,
                          paidAmount: newStatus === 'Paid' && (!formData.paidAmount || Number(formData.paidAmount) === 0)
                            ? computedTotalCost.toString()
                            : formData.paidAmount
                        });
                      }}
                      className="w-full border border-gray-200 bg-white rounded-xl px-2 py-1.5 text-xs font-semibold focus:outline-none focus:border-milquu-blue"
                    >
                      <option value="Pending">Pending</option>
                      <option value="Received">Received</option>
                      <option value="Paid">Paid</option>
                      <option value="Partial">Partial</option>
                    </select>
                  </div>
                </div>
                <div className="flex justify-between items-center text-xs font-semibold pt-1">
                  <span className="text-gray-500">Calculated Balance Due:</span>
                  <span className={computedBalance > 0 ? 'text-amber-700 font-bold' : 'text-emerald-700 font-bold'}>
                    ₹{computedBalance.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              {/* Financier Integration Section */}
              {financiers && financiers.length > 0 && (
                <div className="bg-indigo-50/70 border border-indigo-200/80 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="poPaidByFinancier"
                        checked={formData.paidByFinancier ?? true}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setFormData({
                            ...formData,
                            paidByFinancier: checked,
                            financierId: formData.financierId || financiers[0]?._id || '',
                            paidAmount: checked && (!formData.paidAmount || Number(formData.paidAmount) === 0) && computedTotalCost > 0
                              ? computedTotalCost.toString()
                              : formData.paidAmount,
                            status: checked && computedTotalCost > 0 && (!formData.paidAmount || Number(formData.paidAmount) === 0)
                              ? 'Paid'
                              : formData.status
                          });
                        }}
                        className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                      />
                      <label htmlFor="poPaidByFinancier" className="text-xs font-bold text-indigo-950 cursor-pointer flex items-center gap-1.5">
                        <Landmark size={14} className="text-indigo-600" /> Paid by Financier (फाइनेंसर ने भुगतान किया)
                      </label>
                    </div>

                    {formData.paidByFinancier && computedTotalCost > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setFormData({
                            ...formData,
                            paidAmount: computedTotalCost.toString(),
                            status: 'Paid'
                          });
                        }}
                        className="text-[11px] font-semibold text-indigo-700 bg-white border border-indigo-300 hover:bg-indigo-100/70 px-2.5 py-1 rounded-lg shadow-2xs transition-colors cursor-pointer"
                      >
                        Pay Full ₹{computedTotalCost.toLocaleString('en-IN')}
                      </button>
                    )}
                  </div>

                  {formData.paidByFinancier && (
                    <div className="space-y-2 pt-1 border-t border-indigo-100">
                      <div>
                        <label className="block text-[11px] font-semibold text-indigo-900 mb-1">
                          Select Financier (रुपये देने वाले फाइनेंसर)
                        </label>
                        <select
                          value={formData.financierId || financiers[0]?._id || ''}
                          onChange={(e) => setFormData({ ...formData, financierId: e.target.value })}
                          className="w-full border border-indigo-200 bg-white rounded-xl px-3 py-2 text-xs font-semibold text-gray-800 focus:outline-none focus:border-indigo-500 shadow-2xs"
                        >
                          {financiers.map(f => (
                            <option key={f._id} value={f._id}>
                              {f.name} (Balance Due: ₹{f.currentOutstanding?.toLocaleString('en-IN')})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-indigo-800 bg-indigo-100/60 rounded-lg px-2.5 py-1.5 font-medium">
                        <span>Amount to credit in Financier Khata:</span>
                        <span className="font-bold text-indigo-950">
                          ₹{effectivePaid.toLocaleString('en-IN')}
                        </span>
                      </div>

                      <p className="text-[10px] text-indigo-600">
                        ✓ This purchase cost will automatically be credited directly to <strong>{selectedFinancier?.name || 'Financier'}</strong>'s Khata as capital provided.
                      </p>
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Notes / Remarks</label>
                <input
                  type="text"
                  name="notes"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="e.g. Batch #45 morning delivery"
                  className="w-full border border-gray-200 rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-milquu-blue"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => { setIsModalOpen(false); setEditingId(null); }}
                  className="px-5 py-2.5 border border-gray-200 rounded-xl text-sm font-semibold text-gray-600 hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={purchaseSubmitting}
                  className="px-6 py-2.5 bg-milquu-dark text-white rounded-xl text-sm font-bold hover:bg-gray-800 shadow-md cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {purchaseSubmitting ? 'Saving...' : (editingId ? 'Update Purchase Order' : 'Save Purchase Order')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default PurchaseFormModal;
