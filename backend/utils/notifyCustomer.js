import { sendEmail } from './email.js';

/**
 * Tell a customer about their money. Email is the only channel this project
 * has; a customer without an address is simply not notified. Not awaited by
 * callers: a slow mail server must never hold up, or undo, a refund.
 */
export const notifyCustomer = (user, subject, message) => {
  if (!user?.email) return;
  const text = `Hi ${user.name || 'there'}, ${message}`;
  sendEmail({ to: user.email, subject, text }).catch(() => {});
};
