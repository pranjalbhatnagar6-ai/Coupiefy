'use strict';

/**
 * Express app factory — no listen(). Kept separate from index.js so
 * tests and the migration verifier can import the routes without
 * binding a port.
 */

const express = require('express');
const env = require('./config/env');
const { requestLogger } = require('./middleware/requestLogger');
const { errorHandler } = require('./middleware/errorHandler');
const { wrap } = require('./middleware/asyncHandler');
const authRoutes = require('./routes/auth.routes');

function createApp() {
  const app = express();
  app.disable('x-powered-by');

  // PII-free request logging: method, route, status, duration.
  app.use(requestLogger);

  // CORS: explicit origin list only (default: the Vite dev server)
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && env.CORS_ORIGIN.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Max-Age', '86400');
    next();
  });

  // Preflight
  app.options('/api/*', (req, res) => res.status(204).end());

  // Razorpay webhook verification signs the EXACT raw request bytes
  // (HMAC-SHA512 of the raw body). Capture raw body for that path before the
  // JSON parser consumes the stream, or the signature check in N5-live would
  // run over a re-serialised object and never match. (Offline N3–N6 never
  // forge a signature, so this only matters once test keys are present.)
  app.use('/api/payments/webhook', express.raw({ type: 'application/json' }));

  app.use(express.json({ limit: '100kb' }));

  // ---- Health (G1) ----------------------------------------------------
  app.get('/api/health', (req, res) => {
    res.json({
      ok: true,
      env: env.NODE_ENV,
      authAdapter: env.AUTH_ADAPTER,
      time: new Date().toISOString(),
    });
  });

  // ---- Auth (Phase 1) -------------------------------------------------
  app.use('/api/auth', authRoutes);

  // ---- Feature routes ----------------------------------------------------
  const couponRouter = require('./routes/coupon.routes');
  const sellerRouter = require('./routes/seller.routes');
  const adminRouter = require('./routes/admin.routes');
  const paymentRouter = require('./routes/payment.routes');
  const orderRouter = require('./routes/order.routes');
  const buyerRouter = require('./routes/buyer.routes');

  app.use('/api/coupons', couponRouter);
  app.use('/api/buyer', require('./routes/buyer.routes'));
  app.use('/api/seller', sellerRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/orders', orderRouter);
  // Payment router: POST /:couponId (checkout) + POST /webhook (Razorpay).
  // Both are exposed so the frontend's checkout() (→ /api/checkout/:couponId)
  // and the Razorpay webhook target (→ /api/payments/webhook) work.
  //
  // NOTE: a param in the mount path (`/api/checkout/:couponId`) is stripped
  // before the router runs, which broke the router's own `/:couponId` route
  // (the frontend's checkout 404'd). Mount at the static `/api/checkout`
  // instead so the router receives `/5` and can match `/:couponId`.
  app.use('/api/payments', paymentRouter);
  app.use('/api/checkout', paymentRouter);

  // ---- 404 -------------------------------------------------------------
  app.use((req, res) => {
    res.status(404).type('application/problem+json').json({
      title: 'route not found',
      status: 404,
      code: 'not_found',
    });
  });

  // ---- Errors (RFC-7807) -----------------------------------------------
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
