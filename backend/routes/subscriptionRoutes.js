import express from 'express';
import Subscription from '../models/Subscription.js';
import DeliveryStaff from '../models/DeliveryStaff.js';
import Order from '../models/Order.js';
import { protect, optionalProtect, managerUp, staffUp, MANAGER_ROLES } from '../middleware/authMiddleware.js';
import { escapeRegex } from '../utils/regex.js';
import { recordAudit } from '../utils/audit.js';
import User from '../models/User.js';
import { normalisePhone, isValidPhone } from '../utils/phone.js';
import { priceCrate, normaliseRhythm, legacyFrequency, PricingError } from '../services/subscriptionPricing.js';
import { istStartOfDay, istTomorrow, istDayOfWeek, istDateKey } from '../utils/ist.js';
import { isDeliveryDay } from '../utils/rhythm.js';
import { apiLimiter } from '../middleware/rateLimiters.js';

import { hidePrivateFigures } from '../middleware/hidePrivateFigures.js';

const router = express.Router();
router.use(hidePrivateFigures);

// @route   POST /api/subscriptions
// @desc    Create a new subscription/order
// @access  Public (Guest Checkout); an admin can also create plans here
router.post('/', apiLimiter, optionalProtect, async (req, res) => {
  try {
    const { name, phone, items, deliveryAddress, frequency } = req.body;
    // Managers and admins create plans from the admin panel; guests from the site.
    const isAdmin = MANAGER_ROLES.includes(req.user?.role);

    if (!Array.isArray(items) || !items.length) {
      return res.status(400).json({ message: 'A subscription needs at least one item' });
    }
    if (!deliveryAddress || !String(deliveryAddress).trim()) {
      return res.status(400).json({ message: 'A delivery address is required' });
    }

    // Every price and total is recomputed from the Product collection. The
    // client's totalAmount and monthlyTotal are read but never trusted — an
    // unvalidated monthlyTotal used to be stored verbatim and then divided by
    // 30 to decide what to charge the wallet each day.
    const rhythm = normaliseRhythm(frequency);
    const priced = await priceCrate(items, { rhythm, weekdays: [], milkOnly: true });

    // Who the plan belongs to comes from the token, never the body — a guest
    // could otherwise attach a plan to any customer's account. An admin may
    // name the customer, or it is linked by phone number when one matches.
    let owner;
    if (isAdmin) {
      if (/^[0-9a-fA-F]{24}$/.test(String(req.body.user || ''))) {
        owner = req.body.user;
      } else if (isValidPhone(phone)) {
        owner = (await User.findOne({ phone: normalisePhone(phone) }).select('_id'))?._id;
      }
    } else if (req.user) {
      owner = req.user._id;
    }

    const subscription = new Subscription({
      user: owner,
      name,
      phone,
      items: priced.items,
      totalAmount: priced.dailyTotal,
      dailyTotal: priced.dailyTotal,
      monthlyTotal: priced.monthlyTotal,
      deliveryAddress,
      frequency: legacyFrequency(rhythm),
      // Guests' plans wait for the admin; an admin creating one may start it.
      status: isAdmin && req.body.status === 'Active' ? 'Active' : 'Pending'
    });

    const createdSubscription = await subscription.save();
    if (isAdmin) {
      await recordAudit(req, {
        action: 'subscription.create',
        entity: 'Subscription',
        entityId: createdSubscription._id,
        summary: `Created a ${createdSubscription.frequency} plan for ${name || 'a customer'} (${createdSubscription.status})`
      });
    }
    res.status(201).json(createdSubscription);
  } catch (error) {
    if (error instanceof PricingError) {
      return res.status(400).json({ message: error.message });
    }
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
});

// @route   GET /api/subscriptions
// @desc    Get all subscriptions
// @access  Private/Admin
router.get('/', protect, staffUp, async (req, res) => {
  try {
    // Without ?page: the full list, as before. With it: one page, searched and
    // filtered in the database, for the Subscriptions screen.
    if (req.query.page === undefined) {
      const subscriptions = await Subscription.find({}).populate('items.product', 'name').sort({ createdAt: -1 });
      return res.json(subscriptions);
    }

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 25));
    const query = {};
    const statuses = ['Active', 'Pending', 'Paused', 'Cancelled', 'Completed'];
    if (statuses.includes(req.query.status)) query.status = req.query.status;
    if (req.query.area) query.deliveryArea = String(req.query.area);
    if (req.query.unassigned === 'true') {
      query.$or = [{ assignedStaff: null }, { assignedStaff: { $exists: false } }];
    }
    const search = String(req.query.search || '').trim();
    if (search) {
      const pattern = new RegExp(escapeRegex(search), 'i');
      const digits = search.replace(/\D/g, '');
      query.$and = [{
        $or: [
          { name: pattern },
          { subscriptionId: pattern },
          { deliveryAddress: pattern },
          ...(digits.length >= 4 ? [{ phone: new RegExp(digits) }] : [])
        ]
      }];
    }

    const [subscriptions, total, counts] = await Promise.all([
      Subscription.find(query)
        .populate('items.product', 'name')
        .populate('assignedStaff', 'name')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Subscription.countDocuments(query),
      Subscription.aggregate([
        { $group: { _id: '$status', n: { $sum: 1 }, monthly: { $sum: { $ifNull: ['$monthlyTotal', 0] } } } }
      ])
    ]);

    res.json({
      subscriptions,
      total,
      page,
      pages: Math.max(1, Math.ceil(total / limit)),
      counts: Object.fromEntries(counts.map((c) => [c._id, c.n])),
      // What active plans bring in over a typical month, priced by the server
      activeMonthly: Math.round(counts.find((c) => c._id === 'Active')?.monthly || 0)
    });
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
});

// @route   PUT /api/subscriptions/:id
// @desc    Update subscription (status, assigned staff, etc.)
// @access  Private/Admin
router.put('/:id', protect, managerUp, async (req, res) => {
  try {
    const before = await Subscription.findById(req.params.id).lean();
    if (!before) return res.status(404).json({ message: 'Subscription not found' });
    const updated = await Subscription.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    const changed = Object.keys(req.body || {}).filter((k) => String(before[k]) !== String(req.body[k]));
    await recordAudit(req, {
      action: 'subscription.update',
      entity: 'Subscription',
      entityId: updated._id,
      summary: `Edited ${updated.name || 'a'} plan${changed.length ? `: ${changed.join(', ')}` : ''}${req.body.status && req.body.status !== before.status ? ` (${before.status} → ${req.body.status})` : ''}`,
      meta: { changed }
    });
    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
});

// @route   GET /api/subscriptions/today-orders
// @desc    Generate today's delivery list from all active subscriptions
// @access  Private/Admin
router.get('/today-orders', protect, staffUp, async (req, res) => {
  try {
    // The day being delivered, as an Indian calendar date. This used to be
    // computed by adding 5h30m to a Date and then calling getDay(), which reads
    // the *host's* local day — wrong on any server not already in IST, which
    // includes Render.
    const requestedDate = req.query.date ? new Date(req.query.date) : new Date();
    if (Number.isNaN(requestedDate.getTime())) {
      return res.status(400).json({ message: 'That date is not valid' });
    }

    const startOfToday = istStartOfDay(requestedDate);
    const endOfToday = new Date(istTomorrow(requestedDate).getTime() - 1);
    const dayOfWeek = istDayOfWeek(requestedDate);
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const todayName = dayNames[dayOfWeek];

    // Paginated. Loading every active subscription into an array does not
    // survive thousands of customers, and the delivery round is read on a
    // phone. `limit=0` is not accepted — an unbounded page is the thing being
    // removed.
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(500, Math.max(1, parseInt(req.query.limit, 10) || 200));

    // Narrow in the database as far as the schema allows: active, started, and
    // not skipped today. The rhythm itself (alternate days, chosen weekdays)
    // depends on each subscription's own start date, so isDeliveryDay makes the
    // final call per row — but only over one page, not the whole collection.
    const query = {
      status: { $in: ['Active', 'active'] },
      $and: [
        { $or: [{ startDate: { $lte: endOfToday } }, { startDate: { $exists: false } }] },
        { $or: [{ skipDates: { $ne: startOfToday } }, { skipDates: { $exists: false } }] }
      ]
    };
    if (req.query.area) query.deliveryArea = req.query.area;

    const totalCandidates = await Subscription.countDocuments(query);
    const candidates = await Subscription.find(query)
      .sort({ _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('items.product', 'name image')
      .lean();

    const todayDeliveries = candidates.filter((sub) => isDeliveryDay(sub, startOfToday));

    const cutoff = new Date(startOfToday.getTime() - 2 * 60 * 60 * 1000);

    const todayOrders = await Order.find({
      isDelivered: false,
      deliveryStatus: { $ne: 'Cancelled' },
      $or: [
        { scheduledDeliveryDate: { $gte: startOfToday, $lte: endOfToday } },
        { scheduledDeliveryDate: null, createdAt: { $gte: cutoff, $lte: endOfToday } },
        { scheduledDeliveryDate: { $exists: false }, createdAt: { $gte: cutoff, $lte: endOfToday } }
      ]
    }).populate('user', 'name').lean();

    const staffList = await DeliveryStaff.find({ status: 'Active' }).lean();

    // The engine now generates a real, wallet-paid Order for each subscription
    // delivery. Listing both the subscription and its order would show the same
    // bottle of milk twice on the round, so the order is folded into the
    // subscription row it came from and only genuinely standalone orders (the
    // storefront, the ERP, guest checkout) are listed separately.
    const ordersBySubscription = new Map();
    const standaloneOrders = [];
    for (const order of todayOrders) {
      if (order.subscription) ordersBySubscription.set(String(order.subscription), order);
      else standaloneOrders.push(order);
    }

    const subResults = todayDeliveries.map(sub => {
      const generated = ordersBySubscription.get(String(sub._id));
      return {
        ...sub,
        assignedStaffInfo: staffList.find(s => s._id.toString() === (sub.assignedStaff || '').toString()) || null,
        // Present when tonight's engine run has already produced the order.
        orderId: generated?._id || null,
        isPaid: generated?.isPaid ?? false,
        deliveryStatus: generated?.deliveryStatus || null
      };
    });

    const orderResults = standaloneOrders.map(order => ({
      _id: order._id,
      name: order.name || order.user?.name || 'Guest',
      phone: order.phone,
      deliveryAddress: order.shippingAddress ? `${order.shippingAddress.address || ''}, ${order.shippingAddress.city || ''}, ${order.shippingAddress.postalCode || ''}` : 'No Address',
      frequency: 'One-time',
      status: order.status || 'Active',
      items: (order.orderItems || []).map(oi => ({
        name: oi.name,
        quantity: oi.qty,
        price: oi.price,
        product: oi.product
      })),
      assignedStaff: order.deliveryStaff,
      assignedStaffInfo: staffList.find(s => s._id.toString() === (order.deliveryStaff || '').toString()) || null,
      deliverySlot: order.deliverySlot || 'Morning'
    }));

    const result = [...subResults, ...orderResults];

    res.json({
      date: istDateKey(startOfToday),
      dayName: todayName,
      totalDeliveries: result.length,
      subscriptions: result,
      staffList,
      page,
      limit,
      totalCandidates,
      hasMore: page * limit < totalCandidates
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
});

// @route   PUT /api/subscriptions/:id/assign-staff
// @desc    Assign a delivery boy to a subscription or an order
// @access  Private/Admin
router.put('/:id/assign-staff', protect, staffUp, async (req, res) => {
  try {
    const { staffId } = req.body;
    let updated = await Subscription.findByIdAndUpdate(
      req.params.id,
      { assignedStaff: staffId },
      { new: true }
    );
    if (updated) {
      // Orders the engine already generated for this plan and not yet
      // delivered move to the new delivery person too, or they would never
      // appear in anyone's delivery app.
      await Order.updateMany(
        { subscription: updated._id, isDelivered: false, scheduledDeliveryDate: { $gte: istStartOfDay() } },
        { deliveryStaff: staffId || undefined }
      );
    } else {
      updated = await Order.findOneAndUpdate(
        { _id: req.params.id, deliveryStatus: { $ne: 'Cancelled' } },
        { deliveryStaff: staffId, deliveryStatus: 'Out For Delivery' },
        { new: true }
      );
    }
    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
});

export default router;
