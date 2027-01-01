import { protect, allow, STAFF_ROLES } from './middleware/authMiddleware.js';
import { logout, trackingTicket } from './utils/sessions.js';
import rateLimit from 'express-rate-limit';
import { normalisePhone } from './utils/phone.js';
import './sentry.js'; // Must be imported before express
import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import compression from 'compression';
import helmet from 'helmet';
import morgan from 'morgan';
import { globalLimiter, apiLimiter, authLimiter } from './middleware/rateLimiters.js';
import { sanitizeInput } from './middleware/sanitize.js';
import logger from './utils/logger.js';
import connectDB from './config/db.js';
import swaggerUi from 'swagger-ui-express';
import swaggerSpec from './config/swagger.js';
import productRoutes from './routes/productRoutes.js';
import { SERVICE_AREAS, setLiveServiceAreas, getLiveServiceAreas } from './config/serviceAreas.js';
import BusinessSettings from './models/BusinessSettings.js';
import { isAllowedOrigin } from './config/cors.js';
import subscriptionRoutes from './routes/subscriptionRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import erpRoutes from './routes/erpRoutes.js'; // Added ERP routes
import deliveryRoutes from './routes/deliveryRoutes.js';
import uploadRoutes from './routes/uploadRoutes.js';
import userRoutes from './routes/userRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import freeSampleRoutes from './routes/freeSampleRoutes.js';
import razorpayWebhookRoutes from './routes/razorpayWebhookRoutes.js';
import checkoutRoutes from './routes/checkoutRoutes.js';
import recycleBinRoutes from './routes/recycleBinRoutes.js';
import waitlistRoutes from './routes/waitlistRoutes.js';
import { startScheduler } from './cron/scheduler.js';
import { notFound, errorHandler } from './middleware/errorMiddleware.js';

import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load env vars from root directory
dotenv.config({ path: path.join(__dirname, '../.env') });

// Never fall back to the legacy signing key in production.
if (process.env.NODE_ENV === 'production') {
  process.env.JWT_SECRET = process.env.SESSION_SIGNING_SECRET || '';
  if (Buffer.byteLength(process.env.JWT_SECRET) < 32) throw new Error('Provision a new session signing key');
}
if (!process.env.JWT_SECRET) throw new Error('Missing session signing key');

// Do not accept requests until the configured database is available.
await connectDB();


const app = express();

// Behind Render's proxy — needed so req.ip (and rate limiting) sees the real client IP
app.set('trust proxy', 1);

// Use compression
app.use(compression());

// Security Headers
app.use(helmet());

const hidden = new Set(['password', 'encryptedDestination', 'operationKey', 'withdrawalVersion', 'razorpaySignature', 'googleSubject', 'mfaStep', 'sessionVersion']);
app.set('json replacer', (key, value) => {
  if (hidden.has(key)) return undefined;
  if (key === 'proofOfDelivery') return Boolean(value);
  return value;
});
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  if (process.env.NODE_ENV === 'production') {
    const json = res.json.bind(res);
    res.json = body => {
      if (res.statusCode >= 500) return json({ message: 'Service unavailable. Please try again later.' });
      if (res.statusCode >= 400 && body && typeof body === 'object') {
        const { error, stack, ...safe } = body;
        return json(safe);
      }
      return json(body);
    };
  }
  next();
});


// Before the JSON parser, which would lose the exact bytes Razorpay signed, and
// before the rate limits, which would drop payments on a busy morning.
app.use('/api/payment/webhook', razorpayWebhookRoutes);

// Body parser (capped to prevent oversized-payload abuse)
app.use(express.json({ limit: '100kb' }));

// Sanitize data against NoSQL query injection
app.use(sanitizeInput);

// Enable CORS — restrict to known origins (config/cors.js).
app.use(
  cors({
    origin: (origin, callback) => {
      // No Origin header at all — a mobile app, curl, Postman, or a
      // server-to-server call. There's no browser enforcing same-origin
      // policy for these, so there's nothing to restrict.
      if (!origin || isAllowedOrigin(origin)) {
        return callback(null, true);
      }
      logger.warn(`Blocked CORS request from origin: ${origin}`);
      // Tagged with a status so errorHandler returns a clean 403 instead of
      // the generic 500 it would otherwise fall back to — a rejected origin
      // is working as designed, not a server fault.
      return callback(Object.assign(new Error('Not allowed by CORS'), { status: 403 }));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Milquu-Session', 'Idempotency-Key'],
  })
);

// HTTP Logger
const morganFormat = ':method :status :response-time ms';
app.use(
  morgan(morganFormat, {
    stream: {
      write: (message) => logger.info(message.trim()),
    },
  })
);

// Global rate limit for all API routes. Registered after CORS and the request
// log, so a 429 is logged and still carries CORS headers — before, the browser
// saw a blocked request as a network error and the admin panel showed
// "Could not load…" with no explanation.
app.use('/api', globalLimiter);

// Basic Route
app.get('/', (req, res) => {
  res.send('MILQUU FRESH API is running...');
});

// Strict rate limits on all login/register endpoints (brute-force protection)
app.use('/api/users/login', authLimiter);
app.use('/api/users/link-google', authLimiter);
app.put('/api/users/profile', (req, res, next) => req.body?.code ? authLimiter(req, res, next) : next());
app.use('/api/users/send-code', authLimiter, rateLimit({
  windowMs: 15 * 60 * 1000, limit: 3,
  keyGenerator: req => normalisePhone(req.body?.phone) || 'invalid',
  message: { message: 'Please wait before requesting another code.' }
}));
app.post('/api/session/logout', protect, logout);
app.post('/api/session/tracking', protect, allow([...STAFF_ROLES, 'delivery']), trackingTicket);
app.get('/api/session', protect, (req, res) => {
  const { _id, name, role, email, phone, address, deliveryAddress, walletBalance, staffId, image, area, city } = req.user;
  res.json({ _id, name, role, email, phone, address, deliveryAddress, walletBalance, staffId, image, area, city });
});
app.use('/api/users/register', authLimiter);
app.use('/api/admin/login', authLimiter);
app.use('/api/delivery/login', authLimiter);
app.use('/api/users/google-login', authLimiter);

// Mount routes
// Serviceable localities — read by the customer app's address picker.
app.get('/api/service-areas', async (req, res) => {
  try {
    const settings = await BusinessSettings.current();
    setLiveServiceAreas(settings.serviceAreas);
    const active = getLiveServiceAreas({ includeDisabled: false }).map(({ slug, name, city }) => ({ slug, name, city }));
    res.json(active);
  } catch {
    res.json(SERVICE_AREAS);
  }
});

app.use('/api/products', productRoutes);
app.use('/api/subscriptions', subscriptionRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/erp', erpRoutes); // Mounted ERP routes
app.use('/api/delivery', deliveryRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/recycle-bin', recycleBinRoutes);

// API Documentation Route (development only — don't expose API internals in production)
if (process.env.NODE_ENV !== 'production') {
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, { explorer: true }));
}

// User routes are covered by the global limiter plus strict login limits above;
// free-sample and payment stay on the tighter public-endpoint limit
app.use('/api/users', userRoutes);
app.use('/api/payment', apiLimiter, paymentRoutes);
// Website cart checkout (guests and signed-in customers)
app.use('/api/orders', apiLimiter, checkoutRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/free-sample', apiLimiter, freeSampleRoutes);
app.use('/api/waitlist', apiLimiter, waitlistRoutes);

// Error Handling Middleware
import * as Sentry from '@sentry/node';
if (process.env.SENTRY_DSN) {
  Sentry.setupExpressErrorHandler(app);
}
app.use(notFound);
app.use(errorHandler);

import http from 'http';
import { initSocket } from './socket.js';

const PORT = process.env.PORT || 5001;

// Create HTTP server
const server = http.createServer(app);

// Initialize Socket.io
const io = initSocket(server);
app.set('disconnectUser', id => io.in('session_' + id).disconnectSockets(true));

server.listen(PORT, process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1', () => {
  logger.info(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
  // The nightly subscription run. Previously the engine was imported here and
  // never called, so no order was ever generated automatically.
  startScheduler();
});
