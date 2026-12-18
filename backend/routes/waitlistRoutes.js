import express from 'express';
import BusinessSettings from '../models/BusinessSettings.js';
import WaitlistEntry from '../models/WaitlistEntry.js';
import { protect, managerUp } from '../middleware/authMiddleware.js';

const router = express.Router();

/**
 * Public storefront status check — returns whether Batch Sold Out / Waitlist Mode is active.
 */
router.get('/status', async (req, res) => {
  try {
    const settings = await BusinessSettings.current();
    res.json({
      soldOutMode: settings.soldOutMode !== false,
      businessName: settings.businessName || 'MilQuuFresh',
      supportPhone: settings.supportPhone || '+91 87670 67884'
    });
  } catch (error) {
    res.status(500).json({ message: 'Could not load storefront status', error: error.message });
  }
});

/**
 * Public waitlist signup — saves customer's phone number and optional product preference.
 */
router.post('/join', async (req, res) => {
  try {
    const rawPhone = String(req.body.phone || '').replace(/\D/g, '');
    const digits = rawPhone.length === 12 && rawPhone.startsWith('91') ? rawPhone.slice(2) : rawPhone;
    if (!/^[6-9]\d{9}$/.test(digits)) {
      return res.status(400).json({ message: 'Please enter a valid 10-digit Indian mobile number.' });
    }

    const name = String(req.body.name || '').trim().slice(0, 100);
    const productPreference = String(req.body.productPreference || 'All Products').trim().slice(0, 80);
    const leadType = req.body.leadType === 'Corporate' ? 'Corporate' : 'Home';
    const companyName = String(req.body.companyName || '').trim().slice(0, 120);
    const area = String(req.body.area || '').trim().slice(0, 80);
    const dailyLitres = String(req.body.dailyLitres || '').trim().slice(0, 40);

    const existing = await WaitlistEntry.findOne({ phone: digits, status: 'Waiting' });
    if (existing) {
      if (name && !existing.name) existing.name = name;
      if (productPreference) existing.productPreference = productPreference;
      if (leadType === 'Corporate') existing.leadType = 'Corporate';
      if (companyName) existing.companyName = companyName;
      if (area) existing.area = area;
      if (dailyLitres) existing.dailyLitres = dailyLitres;
      await existing.save();
      return res.json({
        alreadyRegistered: true,
        message: 'You are already on our priority waitlist! We will notify you first as soon as fresh milk slots open.',
        entry: { _id: existing._id, phone: existing.phone, leadType: existing.leadType, productPreference: existing.productPreference }
      });
    }

    const entry = await WaitlistEntry.create({
      phone: digits,
      name,
      productPreference,
      leadType,
      companyName,
      area,
      dailyLitres,
      status: 'Waiting'
    });

    res.status(201).json({
      alreadyRegistered: false,
      message:
        leadType === 'Corporate'
          ? 'Your office is on our priority corporate supply waitlist! Our B2B team will contact you as soon as morning bulk capacity opens.'
          : 'You are on the priority waitlist! We will inform you on WhatsApp or call as soon as fresh milk is available.',
      entry: { _id: entry._id, phone: entry.phone, leadType: entry.leadType, productPreference: entry.productPreference }
    });
  } catch (error) {
    res.status(500).json({ message: 'Could not save your waitlist request', error: error.message });
  }
});

/**
 * Admin / Manager: List all waitlist entries.
 */
router.get('/entries', protect, managerUp, async (req, res) => {
  try {
    const entries = await WaitlistEntry.find({}).sort({ createdAt: -1 }).lean();
    res.json({ entries, total: entries.length });
  } catch (error) {
    res.status(500).json({ message: 'Could not load waitlist entries', error: error.message });
  }
});

/**
 * Admin / Manager: Mark a waitlist entry as Notified.
 */
router.put('/entries/:id/notify', protect, managerUp, async (req, res) => {
  try {
    const entry = await WaitlistEntry.findByIdAndUpdate(
      req.params.id,
      { status: 'Notified', notifiedAt: new Date() },
      { new: true }
    );
    if (!entry) return res.status(404).json({ message: 'Waitlist entry not found' });
    res.json(entry);
  } catch (error) {
    res.status(500).json({ message: 'Could not update waitlist entry', error: error.message });
  }
});

export default router;
