'use strict';

/**
 * Minimal request logger.
 *
 * Logs method, route, status and duration only — never request/response
 * bodies (SECURITY.md D: no PII or secrets in logs; bodies can contain
 * passwords, OTPs and coupon codes).
 */

function requestLogger(req, res, next) {
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    console.log(
      `[req] ${req.method} ${req.originalUrl} ${res.statusCode} ${ms.toFixed(1)}ms`
    );
  });
  next();
}

module.exports = { requestLogger };
