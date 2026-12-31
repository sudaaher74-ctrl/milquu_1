import { STAFF_ROLES } from './authMiddleware.js';

// What the business pays, earns and holds. Only office staff may see these.
const PRIVATE = new Set([
  'purchasePrice', 'marginPercentage', 'dailyLimit', 'onHand', 'stockValue', 'stockBatches', 'stockCountedAt',
  'openingStockQty', 'openingStockValue', 'currentStockQty', 'currentStockValue',
  'cogs', 'totalCogs', 'grossProfit', 'stockQty'
]);

export const isOfficeStaff = (user) => Boolean(user && user.isActive !== false && STAFF_ROLES.includes(user.role));

/**
 * Drops the private figures from every reply on a customer route, however deep
 * they sit (a plan's product, an order's items), unless office staff asked.
 */
export const hidePrivateFigures = (req, res, next) => {
  const send = res.json.bind(res);
  res.json = (body) => send(body === undefined || isOfficeStaff(req.user)
    ? body
    : JSON.parse(JSON.stringify(body, (key, value) => (PRIVATE.has(key) ? undefined : value))));
  next();
};
