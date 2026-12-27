/**
 * Phase-1 mock data. There is intentionally NO backend in this phase —
 * these arrays stand in for the API so pages can render realistically.
 *
 * SECURITY NOTE (PRD §4.5 / TEST_PLAN T8.1 / gate G5):
 * `coupon.code` and `order.code` are NEVER rendered in any pre-purchase
 * surface. They exist only so the buyer-owned, paid-order path
 * (OrderDetailPage / MyOrdersPage) can *simulate* the authorized fetch of
 * `GET /orders/:id/code`. Until that simulated fetch resolves, CodeDisplay
 * shows a masked placeholder.
 */

export const CATEGORIES = [
  'All',
  'Payments',
  'Food',
  'Transportation',
  'Shopping',
  'Travel',
  'Movies',
  'Entertainment',
  'Other',
] as const;

export type Category = (typeof CATEGORIES)[number];

export interface MockCoupon {
  id: string;
  merchant: string;
  category: Exclude<Category, 'All'>;
  title: string;
  description: string;
  /** Discount face value shown publicly, e.g. "70% OFF". */
  discount: string;
  /** What the discount applies to. */
  appliesTo: string;
  /** What the buyer pays for the code (INR). */
  sellPrice: number;
  /** Verified badge — honest status: "verified", never "guaranteed valid". */
  verified: boolean;
  /** Expiry, ISO string. */
  expiresAt: string;
  /**
   * The real coupon code. Mock of the server-side encrypted value.
   * MUST ONLY be surfaced through the authorized post-purchase order path.
   */
  code: string;
  /** Whether this seller code is currently active/available. */
  active: boolean;
}

export const MOCK_COUPONS: MockCoupon[] = [
  { id: 'c01', merchant: 'Amazon', category: 'Shopping', title: '70% off on electronics', description: 'Flat 70% off on select headphones, speakers and wearables from Amazon.', discount: '70% OFF', appliesTo: 'Electronics', sellPrice: 49, verified: true, expiresAt: '2026-12-31T23:59:00', code: 'AMZ70ELC', active: true },
  { id: 'c02', merchant: 'Myntra', category: 'Shopping', title: 'Flat 50% off on fashion', description: '50% off across top fashion brands on Myntra, plus an extra 10% with this code.', discount: '50% OFF', appliesTo: 'Fashion', sellPrice: 39, verified: true, expiresAt: '2026-12-30T18:00:00', code: 'MYNTRAF50', active: true },
  { id: 'c03', merchant: 'Flipkart', category: 'Shopping', title: 'Up to 75% off on mobiles', description: 'Deep discounts on flagship and mid-range smartphones on Flipkart.', discount: '75% OFF', appliesTo: 'Mobiles', sellPrice: 59, verified: true, expiresAt: '2026-12-28T23:59:00', code: 'FLKMOB75', active: true },
  { id: 'c04', merchant: 'Swiggy', category: 'Food', title: 'Free delivery on all orders', description: 'Zero-delivery fee across all Swiggy restaurants, no minimum order.', discount: 'FREE DELIVERY', appliesTo: 'All restaurants', sellPrice: 19, verified: true, expiresAt: '2026-12-27T23:59:00', code: 'SWGDFREE', active: true },
  { id: 'c05', merchant: 'Zomato', category: 'Food', title: '50% off up to ₹120', description: 'Up to 50% off your first two orders on Zomato food and marts.', discount: '50% OFF', appliesTo: 'Food & Marts', sellPrice: 15, verified: false, expiresAt: '2026-12-31T23:59:00', code: 'ZOM50MAX', active: true },
  { id: 'c06', merchant: 'Uber', category: 'Transportation', title: '₹100 off your next 3 rides', description: '₹100 off on each of your first 3 Uber rides this month.', discount: '₹100 OFF', appliesTo: 'Rides', sellPrice: 29, verified: true, expiresAt: '2026-12-29T23:59:00', code: 'UBER3X', active: true },
  { id: 'c07', merchant: 'Ola', category: 'Transportation', title: '40% off on Ola cabs', description: '40% off (max ₹100) on any Ola ride, city or airport transfer.', discount: '40% OFF', appliesTo: 'Cabs', sellPrice: 24, verified: false, expiresAt: '2026-12-26T23:59:00', code: 'OLAFOR40', active: true },
  { id: 'c08', merchant: 'Netflix', category: 'Entertainment', title: 'First month 50% off', description: '50% off your first month on Netflix mobile or standard plans.', discount: '50% OFF', appliesTo: 'First month', sellPrice: 99, verified: true, expiresAt: '2026-12-31T23:59:00', code: 'NFLX1MO50', active: true },
  { id: 'c09', merchant: 'Prime Video', category: 'Entertainment', title: '4K for ₹1', description: 'Subscribe to Prime Video 4K at just ₹1 for your first month.', discount: '₹1', appliesTo: '4K plan', sellPrice: 14, verified: true, expiresAt: '2026-12-28T23:59:00', code: 'PV4KONE', active: true },
  { id: 'c10', merchant: 'PVR', category: 'Movies', title: 'Buy 1 Get 1 on all shows', description: 'Buy one PVR movie ticket, get a second free on any showtime.', discount: 'BOGO', appliesTo: 'All shows', sellPrice: 35, verified: true, expiresAt: '2026-12-30T21:00:00', code: 'PVRBOGO1', active: true },
  { id: 'c11', merchant: 'INXI', category: 'Movies', title: 'Flat ₹200 off tickets', description: 'Flat ₹200 off on movie tickets above ₹500 on INXI.', discount: '₹200 OFF', appliesTo: 'Tickets > ₹500', sellPrice: 29, verified: false, expiresAt: '2026-12-29T21:00:00', code: 'INXI200', active: true },
  { id: 'c12', merchant: 'Goibibo', category: 'Travel', title: '₹500 off on flights', description: 'Extra ₹500 off on domestic and international flights with this code.', discount: '₹500 OFF', appliesTo: 'Flights', sellPrice: 89, verified: true, expiresAt: '2026-12-31T12:00:00', code: 'GBFLY500', active: true },
  { id: 'c13', merchant: 'MakeMyTrip', category: 'Travel', title: '20% off on hotels', description: '20% off up to ₹1,000 on hotel bookings, all cities.', discount: '20% OFF', appliesTo: 'Hotels', sellPrice: 79, verified: true, expiresAt: '2026-12-27T23:59:00', code: 'MMTHTL20', active: false },
  { id: 'c14', merchant: 'Cleartrip', category: 'Travel', title: '₹300 off on buses & trains', description: 'Flat ₹300 off on bus and train bookings with Cleartrip.', discount: '₹300 OFF', appliesTo: 'Buses & Trains', sellPrice: 39, verified: false, expiresAt: '2026-12-25T23:59:00', code: 'CLT300', active: true },
  { id: 'c15', merchant: 'PhonePe', category: 'Payments', title: 'Extra 10% cashback', description: 'Stack up to 10% extra cashback on UPI transactions with PhonePe.', discount: '10% CASHBACK', appliesTo: 'UPI', sellPrice: 11, verified: true, expiresAt: '2026-12-31T23:59:00', code: 'PP10CB', active: true },
  { id: 'c16', merchant: 'Paytm', category: 'Payments', title: '₹120 cashback on recharges', description: '₹120 cashback on mobile and DTH recharges of ₹1,000+.', discount: '₹120 CB', appliesTo: 'Recharges', sellPrice: 19, verified: false, expiresAt: '2026-12-26T23:59:00', code: 'PTMRC120', active: true },
  { id: 'c17', merchant: 'Nykaa', category: 'Shopping', title: '30% off on beauty', description: '30% off up to ₹600 on makeup and skincare on Nykaa.', discount: '30% OFF', appliesTo: 'Beauty', sellPrice: 31, verified: true, expiresAt: '2026-12-29T23:59:00', code: 'NYK30BT', active: true },
  { id: 'c18', merchant: 'Ajio', category: 'Shopping', title: '60% off on winter wear', description: 'Up to 60% off on selected winter collections from Ajio brands.', discount: '60% OFF', appliesTo: 'Winter wear', sellPrice: 41, verified: true, expiresAt: '2026-12-28T23:59:00', code: 'AJIOW60', active: true },
  { id: 'c19', merchant: 'Zepto', category: 'Food', title: 'Buy 1 Get 1 free snacks', description: 'Buy any snack pouch, get a second free on Zepto.', discount: 'BOGO', appliesTo: 'Snacks', sellPrice: 9, verified: false, expiresAt: '2026-12-26T23:59:00', code: 'ZPTB1G1', active: true },
  { id: 'c20', merchant: 'Hungama', category: 'Entertainment', title: '50% off on dining', description: '50% off on tables of 4+ at 400+ Hungama partner restaurants.', discount: '50% OFF', appliesTo: 'Dining out', sellPrice: 25, verified: true, expiresAt: '2026-12-30T22:00:00', code: 'HGM50DT', active: true },
];

/* ------------------------------------------------------------------ */
/* Mock orders — used only on the buyer-owned paid-order surfaces.     */
/* ------------------------------------------------------------------ */

export type MockOrderStatus = 'pending' | 'paid' | 'refunded';

export interface MockOrder {
  id: string;
  couponId: string;
  /**
   * Mock of the logged-in buyer. In Phase 1 there is no real auth — this
   * mirrors the shape of `session.user.id` so the authorization check
   * `sessionUser.id === order.buyer.id && status === 'paid'` can be
   * demonstrated (TEST_PLAN T7.4 / G5).
   */
  buyer: { id: string; email: string };
  seller: string;
  status: MockOrderStatus;
  /** Amount paid INR, or null if unpaid. */
  paidAmount: number | null;
  placedAt: string;
  /**
   * The decrypted code for THIS buyer only. Simulated server response of
   * `GET /orders/:id/code`. Never shown unless buyer === session user and
   * status === 'paid'.
   */
  code: string;
}

/**
 * Mock logged-in user id (Phase-1 placeholder for `session.user.id`).
 * Kept for reference only — Task 4 moved the order-authorization check to
 * the real session user id (see MyOrdersPage / OrderDetailPage); demo
 * orders carry these ids so a fresh real account sees the empty state.
 */
export const MOCK_SESSION_USER_ID = 'user_42';

export const MOCK_ORDERS: MockOrder[] = [
  { id: 'o01', couponId: 'c01', buyer: { id: 'user_42', email: 'demo@coupiefy.app' }, seller: 'CouponHub Seller A', status: 'paid', paidAmount: 49, placedAt: '2026-12-20T10:14:00', code: 'AMZ70ELC' },
  { id: 'o02', couponId: 'c08', buyer: { id: 'user_42', email: 'demo@coupiefy.app' }, seller: 'StreamDeals', status: 'paid', paidAmount: 99, placedAt: '2026-12-18T16:02:00', code: 'NFLX1MO50' },
  { id: 'o03', couponId: 'c04', buyer: { id: 'user_42', email: 'demo@coupiefy.app' }, seller: 'CouponHub Seller B', status: 'pending', paidAmount: null, placedAt: '2026-12-22T09:41:00', code: 'SWGDFREE' },
  { id: 'o04', couponId: 'c10', buyer: { id: 'user_99', email: 'someone-else@example.com' }, seller: 'CinemaCodes', status: 'paid', paidAmount: 35, placedAt: '2026-12-15T19:30:00', code: 'PVRBOGO1' },
  { id: 'o05', couponId: 'c05', buyer: { id: 'user_42', email: 'demo@coupiefy.app' }, seller: 'CouponHub Seller A', status: 'refunded', paidAmount: null, placedAt: '2026-12-10T11:11:00', code: 'ZOM50MAX' },
];

export function mockCouponById(id: string): MockCoupon | undefined {
  return MOCK_COUPONS.find((c) => c.id === id);
}

export function mockOrderById(id: string): MockOrder | undefined {
  return MOCK_ORDERS.find((o) => o.id === id);
}
