'use strict';

/**
 * Date helpers — ISO-8601 UTC on the wire, IST (Asia/Kolkata) for display.
 */

/** Format a Date/ISO string as an ISO-8601 UTC string (ms precision). */
function toIsoUtc(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) throw new Error('invalid date');
  return d.toISOString();
}

/**
 * Render a UTC instant in IST (UTC+05:30) with dayjs.
 * Falls back to manual offset math if dayjs is absent (keeps deps light).
 */
function toIstDisplay(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) throw new Error('invalid date');
  const istOffsetMs = 5.5 * 60 * 60 * 1000; // Asia/Kolkata has no DST
  const shifted = new Date(d.getTime() + istOffsetMs);
  const pad = (n) => String(n).padStart(2, '0');
  return (
    `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())} ` +
    `${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())} IST`
  );
}

/** Milliseconds from now (or a given Date) until expiry; negative when past. */
function msUntil(date, from = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  return d.getTime() - (from instanceof Date ? from.getTime() : new Date(from).getTime());
}

module.exports = { toIsoUtc, toIstDisplay, msUntil };
