// One-off orders placed from the customer app — the extras a customer adds to
// tomorrow's crate on top of their plan. The plan itself is charged nightly by
// the subscription engine, not here.

import Order from '../models/Order.js';
import User from '../models/User.js';
import { isServiceableArea, areaName } from '../config/serviceAreas.js';
import { istTomorrow, istDateKey, isLockedForChanges } from '../utils/ist.js';
import { priceBasket, PricingError } from '../services/subscriptionPricing.js';
import { payFromWallet } from '../services/walletCharges.js';
import { cancelOrder, RefundError } from '../services/orderRefunds.js';
import { toPaise, toRupees } from '../utils/money.js';

// @route  POST /api/users/orders
// @desc   Place a one-off order for tomorrow, paid from the wallet
// @access Private
export const createMyOrder = async (req, res) => {
  try {
    const { items } = req.body;

    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const address = user.deliveryAddress;
    if (!address?.line1 || !address?.area) {
      return res.status(400).json({ message: 'Add a delivery address before ordering' });
    }
    if (!isServiceableArea(address.area)) {
      return res.status(400).json({ message: 'We do not deliver to that area yet' });
    }

    const deliveryDate = istTomorrow();
    if (isLockedForChanges(deliveryDate)) {
      return res.status(409).json({
        message: 'Tomorrow’s round is already with the dairy. Please order again after midnight for the morning after.'
      });
    }

    // Priced at the one-off rate, from the Product collection. Nothing the
    // client sent about price or total is read.
    const basket = await priceBasket(items, { inStock: true, deliveryDate });
    if (basket.totalPaise <= 0) {
      return res.status(400).json({ message: 'Add something to your crate first' });
    }

    const balancePaise = toPaise(user.walletBalance || 0);
    if (balancePaise < basket.totalPaise) {
      return res.status(402).json({
        message: 'Your wallet does not cover this order',
        shortfall: toRupees(basket.totalPaise - balancePaise)
      });
    }

    const totalRupees = toRupees(basket.totalPaise);
    const paid = await payFromWallet({
      userId: user._id,
      amount: totalRupees,
      description: `Crate for ${istDateKey(deliveryDate)}`
    }, () => Order.create({
      user: user._id,
      name: user.name,
      phone: user.phone,
      orderItems: basket.items.map((item) => ({
        name: item.name,
        qty: item.quantity,
        image: item.image || '/placeholder.jpg',
        price: item.price,
        unit: item.unit,
        product: item.product
      })),
      shippingAddress: {
        address: [address.line1, address.line2, areaName(address.area)].filter(Boolean).join(', '),
        city: 'Navi Mumbai',
        postalCode: '000000',
        country: 'India'
      },
      paymentMethod: 'Wallet',
      paymentStatus: 'PAID',
      taxPrice: 0,
      totalPrice: toRupees(basket.totalPaise),
      isPaid: true,
      paidAt: new Date(),
      isDelivered: false,
      scheduledDeliveryDate: deliveryDate,
      orderSource: 'App'
    }));
    if (!paid) {
      const latest = await User.findById(user._id).select('walletBalance');
      return res.status(402).json({
        message: 'Your wallet does not cover this order',
        shortfall: toRupees(basket.totalPaise - toPaise(latest?.walletBalance || 0))
      });
    }

    res.status(201).json(paid);
  } catch (error) {
    if (error instanceof PricingError) {
      return res.status(400).json({ message: error.message });
    }
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
};

// @route  POST /api/users/orders/:id/cancel
// @desc   Cancel an order before its cut-off; anything paid is refunded
// @access Private
export const cancelMyOrder = async (req, res) => {
  try {
    // Ownership is part of the query, so another customer's order is a 404.
    const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
    if (!order) return res.status(404).json({ message: 'Order not found' });

    if (!order.scheduledDeliveryDate || isLockedForChanges(order.scheduledDeliveryDate)) {
      return res.status(409).json({
        message: 'This order can no longer be cancelled. Orders close at 9 pm the evening before delivery.'
      });
    }

    const { order: cancelled, refund } = await cancelOrder({ order, reason: 'Cancelled by customer', req });
    const user = await User.findById(req.user._id).select('walletBalance');
    res.json({
      message: !refund
        ? 'Your order is cancelled.'
        : refund.method === 'Razorpay'
          ? `Your order is cancelled. ₹${refund.amount} is on its way back to the account you paid from.`
          : `Your order is cancelled. ₹${refund.amount} is back in your wallet.`,
      order: cancelled,
      walletBalance: user.walletBalance
    });
  } catch (error) {
    if (error instanceof RefundError) return res.status(error.status).json({ message: error.message });
    res.status(500).json({ message: 'We could not cancel this order. Please contact us.' });
  }
};
