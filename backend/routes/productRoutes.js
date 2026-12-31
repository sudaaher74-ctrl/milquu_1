import express from 'express';
import Product from '../models/Product.js';
import AuditLog from '../models/AuditLog.js';
import RecycleBin from '../models/RecycleBin.js';
import Subscription from '../models/Subscription.js';
import { sellableOnline } from '../services/availability.js';
import { moveStock } from '../services/stock.js';
import { optionalProtect, protect, managerUp } from '../middleware/authMiddleware.js';
import { recordAudit } from '../utils/audit.js';
import { exactCaseInsensitive } from '../utils/regex.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { productSchema, updateProductSchema } from '../validations/productValidations.js';

import { hidePrivateFigures, isOfficeStaff } from '../middleware/hidePrivateFigures.js';

const router = express.Router();
router.use(hidePrivateFigures);

/** Customers see what they can still order as `stock`; `onHand` is the shelf. */
const forShop = async (products) => {
  const sellable = await sellableOnline(products);
  return products.map((p) => ({ ...p, stock: sellable.get(String(p._id)), onHand: p.stock || 0 }));
};

/**
 * The ID a deleted product of this name had, so that adding it again connects
 * the plans and past sales that still point to it. Undefined if there is none
 * or something is using it.
 */
const previousId = async (name) => {
  const deletions = await AuditLog.find({
    action: 'product.delete', summary: exactCaseInsensitive(`Deleted product ${String(name).trim()}`)
  }).sort({ createdAt: -1 }).limit(1).lean();
  const id = deletions[0]?.entityId;
  return /^[0-9a-f]{24}$/i.test(id || '') && !await Product.exists({ _id: id }) ? id : undefined;
};

/** Only moveStock writes these; a form cannot. */
const withoutStock = ({ stock: _s, currentStockQty: _q, currentStockValue: _cv, stockValue: _v, stockBatches: _b,
  stockCountedAt: _c, onHand: _h, ...rest }) => rest;

/**
 * @swagger
 * /api/products:
 *   get:
 *     summary: Retrieve a list of products
 *     description: Retrieve a list of all active products from the database.
 *     responses:
 *       200:
 *         description: A list of products.
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   id:
 *                     type: string
 *                     description: The product ID.
 *                   name:
 *                     type: string
 *                     description: The product name.
 */
// @route   GET /api/products
// @desc    Get what is sold online, or with ?all=1 (admin screens) shop-only products too
// @access  Public; ?all=1 and the business figures are for staff
router.get('/', optionalProtect, async (req, res) => {
  if (req.query.all && !isOfficeStaff(req.user)) {
    return res.status(401).json({ message: 'Please sign in as staff' });
  }
  try {
    res.vary('Authorization');
    res.json(await forShop(await Product.find(req.query.all ? {} : { shopOnly: { $ne: true } }).lean()));
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
});

/**
 * @swagger
 * /api/products:
 *   post:
 *     summary: Create a new product
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Product created successfully.
 *       401:
 *         description: Unauthorized.
 */
// @route   POST /api/products
// @desc    Create a product
// @access  Private/Admin
router.post('/', protect, managerUp, validateRequest(productSchema), async (req, res) => {
  try {
    const oldId = await previousId(req.body.name);
    const saved = await new Product({ ...withoutStock(req.body), ...(oldId && { _id: oldId }) }).save();
    const opening = await moveStock({
      productId: saved._id, qty: req.body.stock || 0, type: 'correction', note: 'Opening stock', by: req.user?.name
    });
    const createdProduct = opening.product;
    await recordAudit(req, {
      action: 'product.create',
      entity: 'Product',
      entityId: createdProduct._id,
      summary: `Added product ${createdProduct.name} at ₹${createdProduct.price}`
    });
    res.status(201).json(createdProduct);
  } catch (error) {
    res.status(400).json({ message: 'Invalid product data', error: error.message });
  }
});

// @route   GET /api/products/:id
// @desc    Get product by ID
// @access  Public
router.get('/:id', optionalProtect, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id).lean();
    if (product && (!product.shopOnly || isOfficeStaff(req.user))) {
      res.json((await forShop([product]))[0]);
    } else {
      res.status(404).json({ message: 'Product not found' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
});

// @route   PUT /api/products/:id
// @desc    Update a product
// @access  Private/Admin
router.put('/:id', protect, managerUp, validateRequest(updateProductSchema), async (req, res) => {
  try {
    const before = await Product.findById(req.params.id).lean();
    let product = await Product.findByIdAndUpdate(req.params.id, withoutStock(req.body), { returnDocument: 'after' });
    if (product && req.body.stock !== undefined && req.body.stock !== product.stock) {
      const moved = await moveStock({
        productId: product._id, qty: req.body.stock - (product.stock || 0), type: 'correction',
        note: 'Stock changed in Products', by: req.user?.name
      });
      product = moved.product;
    }
    if (product) {
      // Price and stock changes are what an owner most needs to trace.
      const tracked = ['price', 'planPrice', 'stock', 'name', 'purchasePrice', 'dailyLimit'];
      const changes = tracked
        .filter((k) => req.body[k] !== undefined && String(before?.[k]) !== String(product[k]))
        .map((k) => `${k} ${before?.[k] ?? '—'} → ${product[k]}`);
      if (changes.length) {
        await recordAudit(req, {
          action: 'product.update',
          entity: 'Product',
          entityId: product._id,
          summary: `Edited ${product.name}: ${changes.join(', ')}`
        });
      }
      res.json(product);
    } else {
      res.status(404).json({ message: 'Product not found' });
    }
  } catch (error) {
    res.status(400).json({ message: 'Invalid data', error: error.message });
  }
});

// @route   DELETE /api/products/:id
// @desc    Delete a product
// @access  Private/Admin
router.delete('/:id', protect, managerUp, async (req, res) => {
  try {
    const onPlans = await Subscription.countDocuments({ status: { $in: ['Active', 'Paused'] }, 'items.product': req.params.id });
    if (onPlans) {
      return res.status(409).json({
        message: `${onPlans} customer plan(s) use this product, so it cannot be deleted. Set its stock or daily limit to 0 to stop selling it.`
      });
    }
    const found = await Product.findById(req.params.id).lean();
    if (found) {
      await RecycleBin.create({
        itemType: 'Product', originalId: found._id, name: `Product: ${found.name}`,
        summary: `₹${found.price} • ${found.unit}`, data: found,
        deletedBy: req.user?._id, deletedByName: req.user?.name || 'Admin'
      });
    }
    const product = await Product.findByIdAndDelete(req.params.id);
    if (product) {
      await recordAudit(req, {
        action: 'product.delete',
        entity: 'Product',
        entityId: product._id,
        summary: `Deleted product ${product.name}`
      });
      res.json({ message: 'Product moved to the Recycle Bin' });
    } else {
      res.status(404).json({ message: 'Product not found' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
});

export default router;
