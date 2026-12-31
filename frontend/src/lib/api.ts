/**
 * Minimal fetch client for the Coupiefy backend (Phase 1/2 auth).
 *
 * - No axios: plain fetch + JSON.
 * - Base URL comes from `VITE_API_BASE_URL` (default http://localhost:4000);
 *   the dev server has no Vite proxy, so the browser talks to the API
 *   cross-origin and the backend's CORS middleware allows it.
 * - Non-2xx responses are RFC-7807 problem+json ({title, status, code,
 *   detail?}); they are rethrown as `ApiError` so callers can branch on
 *   `err.code` (invalid_credentials, rate_limited, otp_mismatch, ...).
 * - The access token lives in localStorage; authenticated calls send
 *   `Authorization: Bearer <token>`.
 */

export const API_BASE: string = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000';

export const STORAGE_KEYS = {
  accessToken: 'coupiefy.accessToken',
  refreshToken: 'coupiefy.refreshToken',
} as const;

export function getAccessToken(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEYS.accessToken);
  } catch {
    return null; // storage unavailable (private mode) — treat as signed out
  }
}

export function storeSessionTokens(accessToken: string, refreshToken: string): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.accessToken, accessToken);
    window.localStorage.setItem(STORAGE_KEYS.refreshToken, refreshToken);
  } catch {
    // storage unavailable — the session simply won't survive a reload
  }
}

export function clearSessionStorage(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEYS.accessToken);
    window.localStorage.removeItem(STORAGE_KEYS.refreshToken);
  } catch {
    // ignore
  }
}

/** Thrown for every non-2xx response (and network failures, code 'network_error'). */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly title: string;
  readonly detail: string | undefined;
  readonly retryAfterSeconds: number | undefined;

  constructor(
    status: number,
    code: string,
    title: string,
    detail?: string,
    retryAfterSeconds?: number,
  ) {
    super(title);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.title = title;
    this.detail = detail;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

interface ProblemBody {
  title?: string;
  status?: number;
  code?: string;
  detail?: string;
  retry_after_seconds?: number;
}

export interface SessionUser {
  id: string;
  email: string;
  fullName: string | null;
  phone: string | null;
  avatarUrl: string | null;
  role: string;
  status: string;
  emailConfirmed: boolean;
  createdAt: string | null;
}

export interface ProfilePatch {
  fullName?: string;
  phone?: string | null;
  avatarUrl?: string | null;
}

export interface LoginResult {
  user: SessionUser;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  expiresAt: number;
}

/** Dev-adapter-only payload: the plain OTP is returned so the local demo flow
 * works without an SMTP server. Absent in production (and supabase adapter). */
interface DevOtpBody {
  otp: string;
  note?: string;
}

async function request<T>(path: string, options: RequestInit = {}, authed = false): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body != null) headers['Content-Type'] = 'application/json';
  if (authed) {
    const token = getAccessToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch {
    throw new ApiError(0, 'network_error', 'Could not reach the Coupiefy server.');
  }

  let body: unknown = null;
  try {
    body = response.status === 204 ? null : await response.json();
  } catch {
    body = null;
  }

  if (!response.ok) {
    const problem = (body != null && typeof body === 'object' ? body : {}) as ProblemBody;
    throw new ApiError(
      response.status,
      typeof problem.code === 'string' ? problem.code : 'unknown',
      typeof problem.title === 'string'
        ? problem.title
        : `Request failed with status ${response.status}.`,
      typeof problem.detail === 'string' ? problem.detail : undefined,
      typeof problem.retry_after_seconds === 'number' ? problem.retry_after_seconds : undefined,
    );
  }

  return body as T;
}

export function signup(input: {
  fullName?: string;
  email: string;
  password: string;
}): Promise<{ user: SessionUser; devOtp?: string }> {
  return request<{ user: SessionUser; dev_only?: DevOtpBody }>('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({
      email: input.email,
      password: input.password,
      fullName: input.fullName ?? '',
    }),
  }).then((body) => ({ user: body.user, devOtp: body.dev_only?.otp }));
}

export function login(email: string, password: string): Promise<LoginResult> {
  return request<LoginResult>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function resendOtp(email: string): Promise<{ devOtp?: string }> {
  return request<{ dev_only?: DevOtpBody }>('/api/auth/resend-otp', {
    method: 'POST',
    body: JSON.stringify({ email }),
  }).then((body) => ({ devOtp: body.dev_only?.otp }));
}

export function verifyOtp(email: string, code: string): Promise<SessionUser> {
  return request<{ user: SessionUser }>('/api/auth/verify-otp', {
    method: 'POST',
    body: JSON.stringify({ email, code }),
  }).then((body) => body.user);
}

export function forgotPassword(email: string): Promise<{ devOtp?: string }> {
  return request<{ dev_only?: DevOtpBody }>('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  }).then((body) => ({ devOtp: body.dev_only?.otp }));
}

export function resetPassword(email: string, code: string, newPassword: string): Promise<void> {
  return request<{ message: string }>('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ email, code, newPassword }),
  }).then(() => undefined);
}

export function logout(): Promise<void> {
  return request<{ message: string }>('/api/auth/logout', { method: 'POST' }, true).then(
    () => undefined,
  );
}

export function me(): Promise<{ user: SessionUser; adapter: string }> {
  return request<{ user: SessionUser; adapter: string }>('/api/auth/me', undefined, true);
}

/** The user row the backend returns after a profile patch (no token, no email). */
export interface ProfileInfo {
  fullName: string | null;
  phone: string | null;
  avatarUrl: string | null;
  role: string;
  status: string;
  emailConfirmed: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

export function patchProfile(patch: ProfilePatch): Promise<{ user: ProfileInfo }> {
  return request<{ user: ProfileInfo }>('/api/auth/me', {
    method: 'PATCH',
    body: JSON.stringify(patch),
  }, true);
}

export function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  return request<{ message: string }>('/api/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  }, true).then(() => undefined);
}

export function deleteAccount(): Promise<void> {
  return request<{ message: string }>('/api/auth/me', { method: 'DELETE' }, true).then(
    () => undefined,
  );
}

// ---------------------------------------------------------------------------
// Account experience: saved coupons, activity, dashboard summary
// ---------------------------------------------------------------------------

/** A saved-coupon row enriched with its coupon + merchant (backend `GET /api/buyer/saved`). */
export interface SavedCoupon {
  id: string;
  buyerId: string;
  couponId: string | number;
  savedAt: string;
  coupon: CouponPublic | null;
  merchant: { id: number; name: string | null } | null;
}

/** One activity feed entry (backend `GET /api/buyer/activity`). */
export interface ActivityEvent {
  id: string;
  buyerId: string;
  kind: 'viewed' | 'copied' | 'redeemed' | 'saved' | 'purchased';
  couponId: string | number | null;
  merchantId: number | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  coupon: CouponPublic | null;
  merchant: { id: number; name: string | null } | null;
}

/** Aggregates for the user dashboard (backend `GET /api/buyer/dashboard/summary`). */
export interface DashboardSummary {
  orders: number;
  paidOrders: number;
  spendPaise: number;
  savedCoupons: number;
  activityByKind: Record<'viewed' | 'copied' | 'redeemed' | 'saved' | 'purchased', number>;
}

export function listSavedCoupons(): Promise<SavedCoupon[]> {
  return request<SavedCoupon[]>('/api/buyer/saved', undefined, true);
}

export function saveCoupon(couponId: string | number): Promise<SavedCoupon> {
  return request<SavedCoupon>(
    '/api/buyer/saved',
    { method: 'POST', body: JSON.stringify({ couponId }) },
    true,
  );
}

export function unsaveCoupon(couponId: string | number): Promise<void> {
  return request<void>(`/api/buyer/saved/${couponId}`, { method: 'DELETE' }, true).then(
    () => undefined,
  );
}

export function listActivity(params?: {
  kind?: ActivityEvent['kind'] | string;
  limit?: number;
}): Promise<ActivityEvent[]> {
  const qs = new URLSearchParams();
  if (params?.kind) qs.set('kind', params.kind);
  if (params?.limit != null) qs.set('limit', String(params.limit));
  const suffix = qs.size > 0 ? `?${qs.toString()}` : '';
  return request<ActivityEvent[]>(`/api/buyer/activity${suffix}`, undefined, true);
}

export function dashboardSummary(): Promise<DashboardSummary> {
  return request<DashboardSummary>('/api/buyer/dashboard/summary', undefined, true);
}

// ---------------------------------------------------------------------------
// Domain types (wire shapes)
// ---------------------------------------------------------------------------

export interface CouponPublic {
  id: string | number;
  title: string;
  description?: string | null;
  discountType: string;
  discountValue: number;
  originalValue?: number | null;
  sellPrice: number;
  minPurchase?: number;
  restrictions?: string | null;
  applicableTo?: string | null;
  expiryAt: string;
  status: string;
  discountValueType?: string | null;
  cashbackValue?: number | null;
  cashbackType?: string | null;
  cashbackConditions?: string | null;
  cashbackMax?: number | null;
  merchant?: { id: number; name: string | null } | null;
  verificationStatus?: Record<string, unknown>;
  fraudFlags?: Record<string, unknown>;
}

export interface SellerCoupon {
  id: string | number;
  title: string;
  description?: string | null;
  discountType: string;
  discountValue: number;
  originalValue?: number | null;
  sellPrice: number;
  minPurchase?: number;
  restrictions?: string | null;
  applicableTo?: string | null;
  expiryAt: string;
  status: string;
  discountValueType?: string | null;
  cashbackValue?: number | null;
  cashbackType?: string | null;
  cashbackConditions?: string | null;
  cashbackMax?: number | null;
  verificationStatus?: Record<string, unknown>;
}

export interface CreateSellerCouponInput {
  code: string;
  title: string;
  description?: string;
  discountType: string;
  discountValue: number;
  originalValue?: number | null;
  sellPrice: number;
  minPurchase?: number;
  restrictions?: string;
  applicableTo?: string;
  merchantId?: string;
  expiryAt: string;
  eligibility?: string | null;
  maxDiscount?: number | null;
  termsConditions?: string | null;
  evidenceImageUrl?: string | null;
  /** Instant-portion convention for 'combined' coupons: 'percent' (bps) | 'fixed' (paise). */
  discountValueType?: 'percent' | 'fixed' | null;
  /** Cashback value — paise when cashbackType is 'flat', basis points when 'percent'. */
  cashbackValue?: number | null;
  /** 'percent' | 'flat' */
  cashbackType?: 'percent' | 'flat' | null;
  /** Required non-empty for the cashback portion to count as verified. */
  cashbackConditions?: string | null;
  /** Optional paise cap on the cashback benefit. */
  cashbackMax?: number | null;
}

export interface Order {
  id: string | number;
  couponId: string | number;
  buyerId: string;
  sellerId?: string;
  amount: number;
  commission?: number;
  status: string;
  razorpayOrderId?: string | null;
  razorpayPaymentId?: string | null;
  /** ISO timestamps; `updatedAt` moves when payment settles/refunds. */
  createdAt?: string;
  updatedAt?: string;
  code?: string;
}

export interface OrderCodeResponse {
  code: string;
}

export interface CheckoutResponse {
  orderId: string | number;
  razorpayOrderId: string;
  amount: number;
  keyId: string;
}

export interface VerifyPaymentResponse {
  orderId: string | number;
  status: string;
  /** Present when the order was already settled by a concurrent writer. */
  alreadyPaid?: boolean;
  razorpayPaymentId?: string;
}

/** The public Razorpay KEY_ID only. The KEY_SECRET must never reach the
 * frontend — signature verification happens server-side. */
export const RAZORPAY_KEY_ID: string | undefined =
  import.meta.env.VITE_RAZORPAY_KEY_ID || undefined;

export interface AdminQueueItem {
  id: string | number;
  title: string;
  sellerId: string;
  merchantId?: number;
  sellPrice: number;
  expiryAt: string;
  status: string;
  verificationStatus?: Record<string, unknown>;
}

export interface AdminVerifyResponse {
  id: string | number;
  title: string;
  status: string;
  verificationStatus?: Record<string, unknown>;
}

// ---------------------------------------------------------------------------
// Public coupon browsing
// ---------------------------------------------------------------------------

export function publicCoupons(): Promise<CouponPublic[]> {
  return request<CouponPublic[]>('/api/coupons');
}

export function publicCoupon(id: string | number): Promise<CouponPublic> {
  return request<CouponPublic>(`/api/coupons/${id}`);
}

// ---------------------------------------------------------------------------
// Buyer coupon browsing
// ---------------------------------------------------------------------------

export function buyerCoupons(): Promise<CouponPublic[]> {
  return request<CouponPublic[]>('/api/buyer/coupons');
}

export function buyerCoupon(id: string | number): Promise<CouponPublic> {
  return request<CouponPublic>(`/api/buyer/coupons/${id}`);
}

// ---------------------------------------------------------------------------
// Seller coupons
// ---------------------------------------------------------------------------

export function sellerCoupons(): Promise<SellerCoupon[]> {
  return request<SellerCoupon[]>('/api/seller/coupons', undefined, true);
}

export function createSellerCoupon(input: CreateSellerCouponInput): Promise<SellerCoupon> {
  return request<SellerCoupon>('/api/seller/coupons', {
    method: 'POST',
    body: JSON.stringify(input),
  }, true);
}

export function editSellerCoupon(
  id: string | number,
  patch: Partial<CreateSellerCouponInput> & { status?: string },
): Promise<SellerCoupon> {
  return request<SellerCoupon>(`/api/seller/coupons/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  }, true);
}

export function sellerEarnings(): Promise<unknown[]> {
  return request<unknown[]>('/api/seller/earnings', undefined, true);
}

export function sellerEarningsSummary(): Promise<{
  totalEarned: number;
  pendingEarnings: number;
  completedSales: number;
  transactionHistory: {
    id: string;
    type: 'sale_credit' | 'commission_debit' | 'refund';
    amount: number;
    description: string;
    createdAt: string;
  }[];
}> {
  return request<{
    totalEarned: number;
    pendingEarnings: number;
    completedSales: number;
    transactionHistory: {
      id: string;
      type: 'sale_credit' | 'commission_debit' | 'refund';
      amount: number;
      description: string;
      createdAt: string;
    }[];
  }>('/api/seller/earnings/summary', undefined, true);
}

/** Live verification snapshot from POST /api/seller/coupons/verify.
 * `pricing` is null when the coupon is rejected; its number fields are null
 * when the benefit cannot be verified (e.g. percent discount without a
 * minimum purchase). */
export interface SellerCouponVerification {
  status: 'verified' | 'under_review' | 'rejected';
  reasonCode: string | null;
  reasons: string[];
  method: string;
  pricing: {
    verifiable: boolean;
    verifiedUsableBenefitPaise: number | null;
    maxSellPricePaise: number | null;
    commissionPaise: number | null;
    sellerRevenuePaise: number | null;
    instantBenefitPaise: number | null;
    cashbackBenefitPaise: number | null;
    cashbackVerified: boolean;
  } | null;
}

export function verifySellerCoupon(input: {
  code: string;
  expiryAt?: string | null;
  originalValue?: number | null;
  discountType?: string;
  discountValue?: number;
  sellPrice?: number;
  minPurchase?: number;
  restrictions?: string | null;
  maxDiscount?: number | null;
  discountValueType?: 'percent' | 'fixed' | null;
  cashbackValue?: number | null;
  cashbackType?: 'percent' | 'flat' | null;
  cashbackConditions?: string | null;
  cashbackMax?: number | null;
}): Promise<SellerCouponVerification> {
  return request<SellerCouponVerification>('/api/seller/coupons/verify', {
    method: 'POST',
    body: JSON.stringify(input),
  }, true);
}

export function requestWithdrawal(amount: number): Promise<unknown> {
  return request<unknown>('/api/seller/withdrawals', {
    method: 'POST',
    body: JSON.stringify({ amount }),
  }, true);
}

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------

export function buyerOrders(): Promise<Order[]> {
  return request<Order[]>('/api/buyer/orders', undefined, true);
}

export function orderById(id: string | number): Promise<Order> {
  return request<Order>(`/api/orders/${id}`, undefined, true);
}

export function orderCode(id: string | number): Promise<OrderCodeResponse> {
  return request<OrderCodeResponse>(`/api/orders/${id}/code`, undefined, true);
}

// ---------------------------------------------------------------------------
// Checkout
// ---------------------------------------------------------------------------

export function checkout(couponId: string | number): Promise<CheckoutResponse> {
  return request<CheckoutResponse>(`/api/checkout/${couponId}`, {
    method: 'POST',
  }, true);
}

/** Send the three Razorpay values the Standard Checkout returns on success.
 * The backend verifies the signature server-side before marking the order
 * paid. */
export function verifyPayment(input: {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}): Promise<VerifyPaymentResponse> {
  return request<VerifyPaymentResponse>('/api/payments/verify', {
    method: 'POST',
    body: JSON.stringify(input),
  }, true);
}

// ---------------------------------------------------------------------------
// Admin verification
// ---------------------------------------------------------------------------

export function adminQueue(): Promise<AdminQueueItem[]> {
  return request<AdminQueueItem[]>('/api/admin/queue', undefined, true);
}

export function verifyCoupon(id: string | number, note?: string): Promise<AdminVerifyResponse> {
  return request<AdminVerifyResponse>(`/api/admin/coupons/${id}/verify`, {
    method: 'POST',
    body: JSON.stringify({ note }),
  }, true);
}

export function rejectCoupon(id: string | number, reason?: string): Promise<AdminVerifyResponse> {
  return request<AdminVerifyResponse>(`/api/admin/coupons/${id}/reject`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  }, true);
}

export function adminAudit(id: string | number): Promise<unknown> {
  return request<unknown>(`/api/admin/coupons/${id}/audit`, undefined, true);
}

/** Human-readable, user-safe message for a caught value (never leaks PII). */
export function describeApiError(err: unknown): string {
  if (err instanceof ApiError) {
    switch (err.code) {
      case 'invalid_credentials':
        return 'Incorrect email or password.';
      case 'password_not_supported':
        return 'This account signs in with Google, so there is no password to change.';
      case 'internal_error':
        return 'Something went wrong on our side. Please try again.';
      case 'not_found':
        return 'That item could not be found.';
      case 'invalid_input':
        return err.detail ?? 'Please check the details you entered.';
      case 'rate_limited':
        return err.retryAfterSeconds != null
          ? `Too many attempts. Please wait ${err.retryAfterSeconds}s and try again.`
          : 'Too many attempts. Please wait a moment and try again.';
      case 'account_suspended':
        return 'This account is not active. Contact support if you think this is a mistake.';
      case 'otp_mismatch':
        return 'That code is incorrect. Double-check the 6-digit code and try again.';
      case 'otp_not_found':
        return 'No active code for this email. Request a new one.';
      case 'otp_attempts_exceeded':
        return 'Too many wrong attempts. Request a new code and try again.';
      case 'conflict':
        return 'An account with that email already exists. Sign in instead.';
      case 'user_not_found':
        return 'No account found for that email.';
      case 'network_error':
        return 'Could not reach the server. Make sure the Coupiefy backend is running.';
      case 'dependency_unavailable':
        return 'The auth provider is temporarily unavailable. Try again soon.';
      // --- Payment / checkout codes (Razorpay Standard Checkout) ---
      case 'razorpay_not_configured':
        return 'Payments are not set up yet. Please try again later.';
      case 'razorpay_error':
        return 'We could not start the payment. Please try again.';
      case 'coupon_not_found':
        return 'This coupon is no longer available.';
      case 'coupon_not_available':
        return 'This coupon is not available for purchase right now.';
      case 'amount_too_low':
        return 'This coupon is priced below the minimum for online payment.';
      case 'missing_payment_fields':
        return 'Payment confirmation is missing details. Please complete payment again.';
      case 'unknown_razorpay_order':
        return 'We could not match this payment to an order. Please try again.';
      case 'order_not_owned':
        return 'This order does not belong to you.';
      case 'invalid_signature':
        return 'We could not verify this payment. Please try again.';
      case 'sell_price_exceeds_maximum':
        return 'Sell price exceeds the backend-approved maximum. Check the coupon pricing.';
      case 'duplicate_code':
        return 'A coupon with this code already exists.';
      case 'missing_code':
        return 'Coupon code is required.';
      default:
        return err.title;
    }
  }
  return 'Something went wrong. Please try again.';
}
