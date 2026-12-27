'use strict';

/**
 * Merchant adapter registry (ARCHITECTURE §5).
 *
 * Maps a merchant slug to its registered adapter. In MVP all adapters are
 * disabled (enabled: false) per the requirement that "adapter-first API
 * stays DISABLED (plug-in pattern only)". A later phase plugs an actual API
 * adapter for a merchant; until then the default path is SKIPPED →
 * under_review.
 *
 * Each adapter entry:
 *   key: merchant.slug
 *   enabled: false in MVP
 *   verify: async (code, metadata) → { ok, reasons }
 *   timeoutMs: default 8s (SKIPPED if exceeded)
 *
 * The registry never returns undefined → the caller checks `.enabled`.
 */

const registry = {
  // Merchant slug → { enabled, verify?, timeoutMs }
  // All deliberately disabled in MVP. To enable: set enabled: true and
  // supply an async verify function that calls the merchant's API.
  gpay: { enabled: false, timeoutMs: 8000 },
  paytm: { enabled: false, timeoutMs: 8000 },
  zomato: { enabled: false, timeoutMs: 8000 },
  swiggy: { enabled: false, timeoutMs: 8000 },
  ola: { enabled: false, timeoutMs: 8000 },
  uber: { enabled: false, timeoutMs: 8000 },
  amazon: { enabled: false, timeoutMs: 8000 },
  flipkart: { enabled: false, timeoutMs: 8000 },
  bookmyshow: { enabled: false, timeoutMs: 8000 },
  cleartrip: { enabled: false, timeoutMs: 8000 },

  // Default: no merchant known → not-enabled
  get(slug) {
    return this[slug] || { enabled: false, timeoutMs: 8000 };
  },

  // Whether ANY merchant adapter is enabled in the current config
  anyEnabled() {
    return Object.values(this).some((a) => a.enabled);
  },

  // Lookup adapter config for a slug; returns { enabled, timeoutMs }
  config(slug) {
    return this[slug] || { enabled: false, timeoutMs: 8000 };
  },
};

module.exports = { registry };
