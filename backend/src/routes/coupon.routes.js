'use strict';

/**
 * Public coupon routes (mounted at /api/coupons in app.js).
 *
 * Endpoints:
 *   GET /api/coupons               — list coupons (public browsing, no code)
 *   GET /api/coupons/:id           — detail a single coupon (public, no code)
 *
 * Projections NEVER include codeCiphertext, codeIv, codeHash, or plaintext code.
 */

const express = require('express');
const router = express.Router();
const {
  listCouponsPublic,
  detailCouponPublic,
} = require('../services/coupon.service');

router.get('/', async (req, res) => {
  await listCouponsPublic(req, res);
});

router.get('/:id', async (req, res) => {
  await detailCouponPublic(req, res);
});

module.exports = router;
