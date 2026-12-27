'use strict';

/**
 * Error middleware (roadmap §9: RFC-7807 error responses).
 *
 * Emits: { title, status, code, detail } — RFC 7807 problem+json shape,
 * kept minimal for now; `extensions` (e.g. failed fields) land with the
 * feature phases.
 *
 * PII rule (SECURITY.md D): never log request bodies, emails, passwords
 * or OTP codes. Log only status, route and error class/message.
 */

const env = require('../config/env');

class HttpError extends Error {
  constructor(status, code, detail, extra) {
    super(detail);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.extra = extra || {};
  }
}

function badRequest(detail, code = 'invalid_input') {
  return new HttpError(400, code, detail);
}

function unauthorized(detail = 'authentication required', code = 'unauthorized') {
  return new HttpError(401, code, detail);
}

function forbidden(detail = 'access denied', code = 'forbidden') {
  return new HttpError(403, code, detail);
}

function notFound(detail = 'resource not found', code = 'not_found') {
  return new HttpError(404, code, detail);
}

function conflict(detail, code = 'conflict') {
  return new HttpError(409, code, detail);
}

function rateLimited(detail = 'too many requests', code = 'rate_limited') {
  return new HttpError(429, code, detail);
}

function serviceUnavailable(detail, code = 'dependency_unavailable') {
  return new HttpError(503, code, detail);
}

function notImplemented(detail = 'not implemented in this phase', code = 'not_implemented') {
  return new HttpError(501, code, detail);
}

function internalError(detail = 'internal server error', code = 'internal_error') {
  return new HttpError(500, code, detail);
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const status = err.status || 500;
  const code = err.code || 'internal_error';

  // PII-free log line: method, route, status, error name.
  console.error(
    `[error] ${req.method} ${req.originalUrl} -> ${status} (${err.name || 'Error'}: ${err.message})`
  );

  res.status(status).type('application/problem+json').json({
    title: err.message || 'Internal server error',
    status,
    code,
    ...err.extra,
    ...(status === 500 && !env.isProduction
      ? { detail: err.stack || String(err.message) }
      : {}),
  });
}

module.exports = {
  errorHandler,
  HttpError,
  badRequest,
  unauthorized,
  forbidden,
  notFound,
  conflict,
  rateLimited,
  serviceUnavailable,
  notImplemented,
  internalError,
};
