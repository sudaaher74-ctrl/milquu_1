import CashCount from '../models/CashCount.js';
import Product from '../models/Product.js';
import { drawerFor, getDailyCheck, shelfNow } from '../services/dailyCheck.js';
import { moveStock, roundQty } from '../services/stock.js';
import { istStartOfDay, istTomorrow } from '../utils/ist.js';
import { recordAudit } from '../utils/audit.js';

// @route GET /api/erp/daily-check?date=YYYY-MM-DD
export const dailyCheck = async (req, res) => {
  try {
    const { date } = req.query;
    const day = /^\d{4}-\d{2}-\d{2}$/.test(date || '') ? new Date(`${date}T12:00:00+05:30`) : new Date();
    res.json(await getDailyCheck(day));
  } catch (error) {
    res.status(500).json({ message: 'Could not work out the daily check', error: error.message });
  }
};

const amountFrom = (value) => (value === '' || value === null || value === undefined ? NaN : Number(value));

// @route POST /api/erp/stock/count   { product, counted }
export const countStock = async (req, res) => {
  try {
    const counted = amountFrom(req.body.counted);
    if (!Number.isFinite(counted) || counted < 0) return res.status(400).json({ message: 'Enter what you counted' });
    const product = /^[0-9a-f]{24}$/i.test(req.body.product || '') && await Product.findById(req.body.product).lean();
    if (!product) return res.status(404).json({ message: 'Product not found' });
    const difference = roundQty(counted - await shelfNow(product));
    await moveStock({
      productId: product._id, qty: difference, type: 'count', counted, note: 'Shelf count', by: req.user?.name
    });
    await recordAudit(req, {
      action: 'stock.count', entity: 'Product', entityId: product._id,
      summary: `Counted ${counted} of ${product.name} (${difference > 0 ? '+' : ''}${difference})`
    });
    res.json({ difference });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route POST /api/erp/cash/count   { counted }
export const countCash = async (req, res) => {
  try {
    const counted = amountFrom(req.body.counted);
    if (!Number.isFinite(counted) || counted < 0) return res.status(400).json({ message: 'Enter the cash you counted' });
    const day = istStartOfDay();
    const { expected } = await drawerFor(day, istTomorrow(day));
    await CashCount.findOneAndUpdate({ day }, { $set: { expected, counted, by: req.user?.name } }, { upsert: true });
    await recordAudit(req, {
      action: 'cash.count', entity: 'CashCount', summary: `Counted ₹${counted} cash (expected ₹${expected})`
    });
    res.json({ expected, difference: Math.round((counted - expected) * 100) / 100 });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
