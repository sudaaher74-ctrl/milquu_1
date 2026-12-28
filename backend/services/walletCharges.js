// Paying for an order out of the wallet. The website cart and the customer app
// both go through here, so neither can take money without an order and a line
// in the wallet history to show for it.

import User from '../models/User.js';
import WalletTransaction from '../models/WalletTransaction.js';

/**
 * Debit the wallet, then place the order. The debit is atomic and only applies
 * while the balance covers it, so two quick taps cannot both spend the same
 * money. If the order cannot be written, the money and the history line are
 * both put back.
 *
 * @returns {Promise<{order, walletBalance}|null>} null when the balance is short
 */
export const payFromWallet = async ({ userId, amount, description }, placeOrder) => {
  const debited = await User.findOneAndUpdate(
    { _id: userId, walletBalance: { $gte: amount } },
    { $inc: { walletBalance: -amount } },
    { returnDocument: 'after' }
  );
  if (!debited) return null;

  let entry;
  try {
    entry = await WalletTransaction.create({
      user: userId, amount, type: 'debit', description, balanceAfter: debited.walletBalance
    });
    const order = await placeOrder();
    return { order, walletBalance: debited.walletBalance };
  } catch (error) {
    await User.updateOne({ _id: userId }, { $inc: { walletBalance: amount } });
    if (entry) await WalletTransaction.deleteOne({ _id: entry._id });
    throw error;
  }
};
