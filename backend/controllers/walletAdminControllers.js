import User from '../models/User.js';
import WalletTransaction from '../models/WalletTransaction.js';
import Order from '../models/Order.js';
import { escapeRegex } from '../utils/regex.js';

const formatUserAddress = (u) => {
  if (!u) return '';
  const d = u.deliveryAddress;
  if (d && (d.line1 || d.line2 || d.area)) {
    return [d.line1, d.line2, d.area].filter(Boolean).join(', ');
  }
  return u.address || '';
};

/**
 * GET /api/admin/wallets/summary
 * Returns total customer wallet liability, top-up totals, spend totals, and active wallet users.
 */
export const getWalletSummary = async (req, res) => {
  try {
    const [liabilityAgg, txAgg, activeWalletUsers] = await Promise.all([
      User.aggregate([
        { $match: { walletBalance: { $gt: 0 } } },
        { $group: { _id: null, totalLiability: { $sum: '$walletBalance' }, count: { $sum: 1 } } }
      ]),
      WalletTransaction.aggregate([
        {
          $group: {
            _id: '$type',
            totalAmount: { $sum: '$amount' },
            count: { $sum: 1 }
          }
        }
      ]),
      User.find({ walletBalance: { $gt: 0 } })
        .select('name phone email address deliveryAddress walletBalance updatedAt')
        .sort({ walletBalance: -1 })
        .limit(100)
        .lean()
    ]);

    const credits = txAgg.find((t) => t._id === 'credit') || { totalAmount: 0, count: 0 };
    const debits = txAgg.find((t) => t._id === 'debit') || { totalAmount: 0, count: 0 };

    res.json({
      totalWalletLiability: liabilityAgg[0]?.totalLiability || 0,
      walletHoldersCount: liabilityAgg[0]?.count || 0,
      totalCredited: credits.totalAmount,
      creditCount: credits.count,
      totalDebited: debits.totalAmount,
      debitCount: debits.count,
      topWallets: activeWalletUsers.map((u) => ({
        ...u,
        formattedAddress: formatUserAddress(u)
      }))
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load wallet summary', error: error.message });
  }
};

/**
 * GET /api/admin/wallets/transactions
 * Filterable, paginated wallet transaction ledger.
 */
export const getWalletTransactions = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 50,
      type,
      search,
      startDate,
      endDate,
      onlyRazorpay
    } = req.query;

    const query = {};
    if (type && ['credit', 'debit'].includes(type)) {
      query.type = type;
    }
    if (onlyRazorpay === 'true') {
      query.razorpayPaymentId = { $exists: true, $ne: '' };
    }
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.createdAt.$lte = end;
      }
    }

    if (search && search.trim()) {
      const safe = escapeRegex(search.trim());
      const matchingUsers = await User.find({
        $or: [
          { name: { $regex: safe, $options: 'i' } },
          { phone: { $regex: safe, $options: 'i' } }
        ]
      }).select('_id').lean();

      query.$or = [
        { description: { $regex: safe, $options: 'i' } },
        { razorpayPaymentId: { $regex: safe, $options: 'i' } },
        ...(matchingUsers.length > 0 ? [{ user: { $in: matchingUsers.map((u) => u._id) } }] : [])
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));

    const [transactions, total] = await Promise.all([
      WalletTransaction.find(query)
        .populate('user', 'name phone email address deliveryAddress walletBalance')
        .populate('performedBy', 'name role')
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      WalletTransaction.countDocuments(query)
    ]);

    res.json({
      transactions: transactions.map((tx) => ({
        ...tx,
        customerAddress: formatUserAddress(tx.user)
      })),
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum)
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load wallet transactions', error: error.message });
  }
};

/**
 * GET /api/admin/wallets/:userId/statement
 * Returns a customer's wallet balance and chronological ledger.
 */
export const getCustomerWalletStatement = async (req, res) => {
  try {
    const customer = await User.findById(req.params.userId)
      .select('name phone email address deliveryAddress walletBalance createdAt')
      .lean();
    if (!customer) {
      return res.status(404).json({ message: 'Customer not found' });
    }

    const transactions = await WalletTransaction.find({ user: customer._id })
      .populate('performedBy', 'name role')
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();

    res.json({
      customer: {
        ...customer,
        formattedAddress: formatUserAddress(customer)
      },
      currentBalance: customer.walletBalance || 0,
      transactions
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load customer wallet statement', error: error.message });
  }
};

/**
 * GET /api/admin/payments/activity
 * Unified view of online Razorpay order payments and wallet top-ups.
 */
export const getPaymentActivity = async (req, res) => {
  try {
    const { limit = 50, search } = req.query;
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));

    const orderQuery = { razorpayPaymentId: { $exists: true, $ne: '' } };
    const walletQuery = { razorpayPaymentId: { $exists: true, $ne: '' } };

    if (search && search.trim()) {
      const safe = escapeRegex(search.trim());
      orderQuery.$or = [
        { razorpayPaymentId: { $regex: safe, $options: 'i' } },
        { razorpayOrderId: { $regex: safe, $options: 'i' } }
      ];
      walletQuery.razorpayPaymentId = { $regex: safe, $options: 'i' };
    }

    const [onlineOrders, walletTopups] = await Promise.all([
      Order.find(orderQuery)
        .populate('user', 'name phone address deliveryAddress')
        .select('user name phone shippingAddress totalPrice isPaid paidAt razorpayOrderId razorpayPaymentId paymentMethod createdAt')
        .sort({ createdAt: -1 })
        .limit(limitNum)
        .lean(),
      WalletTransaction.find(walletQuery)
        .populate('user', 'name phone address deliveryAddress')
        .sort({ createdAt: -1 })
        .limit(limitNum)
        .lean()
    ]);

    const unified = [
      ...onlineOrders.map((o) => ({
        id: `ord_${o._id}`,
        source: 'Online Order',
        customerName: o.user?.name || o.name || 'Customer',
        customerPhone: o.user?.phone || o.phone || '',
        customerAddress: o.shippingAddress?.address || formatUserAddress(o.user),
        amount: o.totalPrice || 0,
        razorpayPaymentId: o.razorpayPaymentId,
        razorpayOrderId: o.razorpayOrderId || '',
        status: o.isPaid ? 'Verified' : 'Pending',
        createdAt: o.paidAt || o.createdAt
      })),
      ...walletTopups.map((w) => ({
        id: `wal_${w._id}`,
        source: 'Wallet Top-Up',
        customerName: w.user?.name || 'Customer',
        customerPhone: w.user?.phone || '',
        customerAddress: formatUserAddress(w.user),
        amount: w.amount || 0,
        razorpayPaymentId: w.razorpayPaymentId,
        razorpayOrderId: '',
        status: 'Verified',
        createdAt: w.createdAt
      }))
    ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.json({ payments: unified.slice(0, limitNum) });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load payment activity', error: error.message });
  }
};
