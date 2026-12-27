'use strict';

/**
 * JWT-verification middleware (Task 1 placeholder → now functional).
 *
 * Accepts `Authorization: Bearer <token>`. The token may be either:
 *   - a memory-adapter JWT (signed with JWT_SECRET), or
 *   - a Supabase access token (signed with the project JWT secret).
 *
 * On success attaches `req.auth = { userId, role, email }` (role comes
 * from the token; callers needing the live role should refresh from
 * the users table — admin demotions take effect on the next login).
 * On failure: 401 RFC-7807 problem response, no token material logged.
 */

const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { unauthorized } = require('./errorHandler');

function parseBearer(req) {
  const header = req.get('authorization') || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

function verifyToken(req, res, next) {
  const token = parseBearer(req);
  if (!token) return next(unauthorized('missing bearer token'));
  try {
    let claims;
    if (env.SUPABASE.jwtSecret) {
      try {
        claims = jwt.verify(token, env.SUPABASE.jwtSecret, { algorithms: ['HS256'] });
      } catch {
        // fall through to memory-adapter secret (dev mixed deployments)
        claims = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
      }
    } else {
      claims = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
    }
    req.auth = {
      userId: claims.sub,
      role: claims.role || 'user',
      email: claims.email || null,
      jti: claims.jti,
    };
    // Server-side rate-limit key for account-scoped limits.
    req.rateLimitKey = claims.email || claims.sub;
    next();
  } catch (err) {
    // Never echo the failing token into logs or responses.
    const reason = err.name === 'TokenExpiredError' ? 'token expired' : 'invalid token';
    return next(unauthorized(reason, 'token_invalid'));
  }
}

/** Require a role; 403 otherwise. Use after verifyToken. */
function requireRole(role) {
  return (req, res, next) => {
    if (!req.auth) return next(unauthorized());
    if (role && req.auth.role !== role) return next({ status: 403, code: 'forbidden', message: `requires role: ${role}`, name: 'HttpError' });
    next();
  };
}

module.exports = { verifyToken, requireRole };
