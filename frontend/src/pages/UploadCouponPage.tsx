import { useState, type ChangeEvent, type FormEvent } from 'react';
import AccountSidebar from '../components/AccountSidebar';
import Input from '../components/Input';
import Button from '../components/Button';
import {
  createSellerCoupon,
  verifySellerCoupon,
  type CreateSellerCouponInput,
  type SellerCouponVerification,
  describeApiError,
} from '../lib/api';

/** Eligibility options matching backend check constraint */
const ELIGIBILITY_OPTIONS: { value: string; label: string }[] = [
  { value: 'all_users', label: 'All Users' },
  { value: 'new_users', label: 'New Users Only' },
  { value: 'existing_users', label: 'Existing Users Only' },
  { value: 'first_transaction', label: 'First Transaction Only' },
];

/** Discount type options (backend constraint: fixed / percent / cashback / combined) */
const DISCOUNT_TYPES: { value: string; label: string }[] = [
  { value: 'percent', label: 'Percent Off (%)' },
  { value: 'fixed', label: 'Flat ₹ Off' },
  { value: 'cashback', label: 'Cashback' },
  { value: 'combined', label: 'Combined (Discount + Cashback)' },
];

/** How the cashback value is expressed */
const CASHBACK_TYPES: { value: string; label: string }[] = [
  { value: 'percent', label: 'Cashback %' },
  { value: 'flat', label: 'Cashback ₹' },
];

/** Instant-portion convention for combined coupons */
const INSTANT_TYPES: { value: string; label: string }[] = [
  { value: 'percent', label: 'Instant Percent Off' },
  { value: 'fixed', label: 'Instant Flat ₹ Off' },
];

/** Helper: format paise to ₹ string */
function formatPaise(paise: number | null | undefined): string {
  if (paise == null) return '—';
  const rupees = paise / 100;
  return `₹${rupees.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Helper: file to base64 data-URL with client guard (~45KB) */
function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.size > 45000) {
      reject(new Error('Image too large. Maximum size is ~45 KB.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}

export default function UploadCouponPage() {
  const [formData, setFormData] = useState<Partial<CreateSellerCouponInput>>({
    discountType: 'percent',
    eligibility: 'all_users',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [verifyState, setVerifyState] = useState<{
    status: 'idle' | 'loading' | 'done';
    result?: SellerCouponVerification;
    error?: string;
  }>({ status: 'idle' });
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  /** Handle generic input change */
  const handleChange = (name: string, value: unknown) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  /** Handle number inputs */
  const handleNumberChange = (name: string, value: string) => {
    const num = value === '' ? undefined : Number(value);
    handleChange(name, num);
  };

  /**
   * Wire-conversion helpers (backend money contract):
   *   - originalValue / sellPrice / minPurchase / maxDiscount / cashbackMax arrive as
   *     integer PAISE
   *   - discountValue: 'percent' = BASIS POINTS (30% → 3000), 'fixed' = RUPEES
   *   - cashbackValue: 'percent' cashback = BASIS POINTS, 'flat' cashback = RUPEES
   * The form stores everything in rupees/percent; convert on the way out.
   */
  const rupeesToPaise = (v?: number | null): number | undefined => {
    if (v == null) return undefined;
    const p = Math.round(v * 100);
    return p > 0 ? p : undefined;
  };
  /** Convert a form-stored percent number to basis points (30 → 3000). */
  const percentToBps = (v?: number | null): number | undefined => {
    if (v == null) return undefined;
    const bps = Math.round(v * 100);
    return bps > 0 ? bps : undefined;
  };
  const isCombined = formData.discountType === 'combined';
  const isCashback = formData.discountType === 'cashback';
  /** Instant portion of the coupon expressed as percent (drives min-purchase needs). */
  const hasPercentPortion =
    formData.discountType === 'percent' ||
    (isCombined && (formData.discountValueType ?? 'percent') === 'percent');
  const hasCashbackPortion = isCashback || isCombined;
  /** Percent cashback also needs a min purchase to be verifiable. */
  const needsMinPurchase =
    hasPercentPortion ||
    (hasCashbackPortion && (formData.cashbackType ?? 'percent') === 'percent');
  /** Wire value for the instant-portion discount (bps when percent, rupees when fixed). */
  const wireInstantDiscountValue = (): number | undefined => {
    const v = Number(formData.discountValue);
    if (!Number.isFinite(v) || v <= 0) return undefined;
    return hasPercentPortion ? percentToBps(v) : v;
  };
  /** Wire value for the cashback portion (bps for % cashback, rupees for ₹ cashback). */
  const wireCashbackValue = (): number | undefined => {
    const v = Number(formData.cashbackValue);
    if (!Number.isFinite(v) || v <= 0) return undefined;
    return formData.cashbackType === 'percent' ? percentToBps(v) : v;
  };

  /** Handle file upload */
  const handleImageChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageError(null);
    try {
      const dataUrl = await fileToDataUrl(file);
      setImagePreview(dataUrl);
      handleChange('evidenceImageUrl', dataUrl);
    } catch (err) {
      setImageError(err instanceof Error ? err.message : 'Upload failed');
    }
  };

  /** Reset image */
  const clearImage = () => {
    setImagePreview(null);
    setImageError(null);
    handleChange('evidenceImageUrl', null);
  };

  /** Run verification */
  const runVerify = async () => {
    const code = formData.code?.trim();
    if (!code) {
      setErrors((prev) => ({ ...prev, code: 'Coupon code is required' }));
      return;
    }

    setVerifyState({ status: 'loading' });
    setErrors((prev) => ({ ...prev, code: '' }));

    try {
      const result = await verifySellerCoupon({
        code,
        expiryAt: formData.expiryAt || undefined,
        originalValue: rupeesToPaise(formData.originalValue),
        discountType: formData.discountType,
        discountValue: wireInstantDiscountValue(),
        sellPrice: rupeesToPaise(formData.sellPrice),
        minPurchase: rupeesToPaise(formData.minPurchase),
        restrictions: formData.restrictions || undefined,
        maxDiscount: rupeesToPaise(formData.maxDiscount),
        discountValueType: isCombined ? (formData.discountValueType ?? 'percent') : null,
        cashbackValue: hasCashbackPortion ? wireCashbackValue() : null,
        cashbackType: hasCashbackPortion ? (formData.cashbackType ?? 'percent') : null,
        cashbackConditions: hasCashbackPortion ? formData.cashbackConditions?.trim() || null : null,
        cashbackMax: hasCashbackPortion ? rupeesToPaise(formData.cashbackMax) : null,
      });
      setVerifyState({ status: 'done', result });
    } catch (err) {
      setVerifyState({ status: 'done', error: describeApiError(err) });
    }
  };

  /** Get max sell price display from verification */
  const getMaxSellDisplay = (): string => {
    if (verifyState.result?.pricing?.verifiable && verifyState.result.pricing.maxSellPricePaise != null) {
      return formatPaise(verifyState.result.pricing.maxSellPricePaise);
    }
    return '—';
  };

  /** Platform fee display — backend is source of truth (18% of sell price);
   * falls back to the same 18% paise math only before a verify run. */
  const getPlatformCutDisplay = (): string => {
    if (verifyState.result?.pricing?.commissionPaise != null) {
      return formatPaise(verifyState.result.pricing.commissionPaise);
    }
    const sellPrice = formData.sellPrice;
    if (sellPrice != null && sellPrice > 0) {
      const paise = Math.round(sellPrice * 100);
      return formatPaise(Math.floor((paise * 18) / 100));
    }
    return '—';
  };

  /** Seller revenue display — backend is source of truth; 18% paise fallback. */
  const getRevenueDisplay = (): string => {
    if (verifyState.result?.pricing?.sellerRevenuePaise != null) {
      return formatPaise(verifyState.result.pricing.sellerRevenuePaise);
    }
    const sellPrice = formData.sellPrice;
    if (sellPrice != null && sellPrice > 0) {
      const paise = Math.round(sellPrice * 100);
      return formatPaise(paise - Math.floor((paise * 18) / 100));
    }
    return '—';
  };

  /** Validate form before submit */
  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (!formData.code?.trim()) newErrors.code = 'Coupon code is required';
    if (!formData.title?.trim()) newErrors.title = 'Coupon name is required';
    if (!formData.merchantId?.trim()) newErrors.merchantId = 'Brand / Store name is required';
    if (!formData.description?.trim()) newErrors.description = 'Description is required';
    if (
      !isCashback &&
      (!formData.discountValue || Number(formData.discountValue) <= 0)
    ) newErrors.discountValue = 'Discount value must be > 0';
    if (hasCashbackPortion && (!formData.cashbackValue || Number(formData.cashbackValue) <= 0)) {
      newErrors.cashbackValue = 'Cashback value must be > 0';
    }
    if (hasCashbackPortion && !formData.cashbackConditions?.trim()) {
      newErrors.cashbackConditions = 'Cashback conditions are required to verify the cashback benefit';
    }
    if (!formData.sellPrice || formData.sellPrice <= 0) newErrors.sellPrice = 'Selling price must be > 0';
    if (!formData.expiryAt) newErrors.expiryAt = 'Expiry date & time is required';
    if (!formData.termsConditions?.trim()) newErrors.termsConditions = 'Terms & conditions is required';

    // Verify sell price not exceeding max
    if (
      verifyState.result?.pricing?.verifiable &&
      verifyState.result.pricing.maxSellPricePaise != null &&
      formData.sellPrice != null
    ) {
      const maxAllowed = verifyState.result.pricing.maxSellPricePaise / 100;
      if (formData.sellPrice > maxAllowed) {
        newErrors.sellPrice = `Selling price cannot exceed ${formatPaise(verifyState.result.pricing.maxSellPricePaise)} (70% of verified benefit)`;
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  /** Submit coupon */
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const payload: CreateSellerCouponInput = {
        code: formData.code!.trim(),
        title: formData.title!.trim(),
        description: formData.description!.trim(),
        discountType: formData.discountType!,
        discountValue: wireInstantDiscountValue() ?? 0,
        originalValue: rupeesToPaise(formData.originalValue), // optional: ₹ → paise
        sellPrice: rupeesToPaise(formData.sellPrice)!, // ₹ → paise
        minPurchase: rupeesToPaise(formData.minPurchase), // ₹ → paise
        restrictions: formData.restrictions?.trim() || undefined,
        applicableTo: formData.applicableTo?.trim() || undefined,
        merchantId: formData.merchantId?.trim() || undefined,
        expiryAt: formData.expiryAt!,
        eligibility: formData.eligibility || 'all_users',
        maxDiscount: rupeesToPaise(formData.maxDiscount), // ₹ → paise
        termsConditions: formData.termsConditions!.trim(),
        evidenceImageUrl: formData.evidenceImageUrl || null,
        discountValueType: isCombined ? (formData.discountValueType ?? 'percent') : null,
        cashbackValue: hasCashbackPortion ? wireCashbackValue() ?? 0 : null,
        cashbackType: hasCashbackPortion ? (formData.cashbackType ?? 'percent') : null,
        cashbackConditions: hasCashbackPortion ? formData.cashbackConditions?.trim() || null : null,
        cashbackMax: hasCashbackPortion ? rupeesToPaise(formData.cashbackMax) : null,
      };

      await createSellerCoupon(payload);
      setSubmitSuccess(true);
      // Reset form after success
      setFormData({ discountType: 'percent', eligibility: 'all_users' });
      setImagePreview(null);
      setVerifyState({ status: 'idle' });
    } catch (err) {
      setSubmitError(describeApiError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  /** Reusable cashback-style select (pure-cashback + combined rows). */
  const cashbackTypeSelect = (
    <div className="flex flex-col gap-gutter-xs">
      <label htmlFor="cashbackType" className="font-label text-label-md text-on-surface">
        Cashback Style
      </label>
      <select
        id="cashbackType"
        value={formData.cashbackType ?? 'percent'}
        onChange={(e) => handleChange('cashbackType', e.target.value)}
        className="rounded border border-border bg-surface px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:ring-2 focus:ring-accent/30 focus:outline-none"
      >
        {CASHBACK_TYPES.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );

  /** Dynamic reference-value label (spec: optional, type-dependent). */
  const originalValueLabel =
    formData.discountType === 'fixed'
      ? 'Coupon Face Value (₹, Optional)'
      : 'Product MRP / Price (₹, Optional)';

  return (
    <div className="grid grid-cols-1 items-start gap-gutter-xl py-gutter-xl pb-section lg:grid-cols-12">
      <div className="lg:col-span-3">
        <AccountSidebar active="upload" />
      </div>

      <div className="flex flex-col gap-gutter-lg lg:col-span-9">
        {/* Heading */}
        <div>
          <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg">Upload Coupon</h1>
          <p className="mt-1 font-body text-body-md text-on-surface-muted">
            List a coupon for sale. Verify the code first to see the maximum price you can charge.
          </p>
        </div>

        {/* Success Card */}
        {submitSuccess && (
          <div className="flex flex-col gap-gutter-md rounded-md border border-verified-bg/30 bg-verified-bg/10 p-gutter-lg shadow-sm">
            <div className="flex items-center gap-gutter-md">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-verified-bg text-verified-text">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>
              <div>
                <p className="font-title text-title-md text-verified-text">Coupon Submitted Successfully</p>
                <p className="font-body text-body-sm text-on-surface-muted">
                  Your coupon has been listed and is pending verification. You'll be notified once it's approved.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSubmitSuccess(false)}
              className="w-fit rounded-full bg-primary px-4 py-2 font-label text-label-md text-on-primary transition-opacity duration-state-change hover:opacity-90"
            >
              Add Another Coupon
            </button>
          </div>
        )}

        {/* Submit Error */}
        {submitError && (
          <div className="flex flex-col gap-gutter-sm rounded-md border border-accent/30 bg-accent-tint p-gutter-lg">
            <p className="font-body text-body-sm text-accent-text">{submitError}</p>
            <button
              type="button"
              onClick={() => setSubmitError(null)}
              className="w-fit rounded-full border border-accent/50 bg-transparent px-4 py-2 font-label text-label-md text-accent-text transition-colors duration-state-change hover:bg-accent/10"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Main Form */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-lg">
          {/* Row 1: Brand / Store + Coupon Name */}
          <div className="grid gap-gutter-md sm:grid-cols-2">
            <Input
              id="merchantId"
              name="merchantId"
              label="Brand / Store Name"
              placeholder="e.g., Amazon, Myntra, Zomato"
              value={formData.merchantId as string || ''}
              onChange={(e) => handleChange('merchantId', e.target.value)}
              error={errors.merchantId}
            />
            <Input
              id="title"
              name="title"
              label="Coupon Name"
              placeholder="e.g., 30% Off Electronics"
              value={formData.title as string || ''}
              onChange={(e) => handleChange('title', e.target.value)}
              error={errors.title}
            />
          </div>

          {/* Row 2: Instant discount portion */}
          <div className="grid gap-gutter-md sm:grid-cols-2">
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="discountType" className="font-label text-label-md text-on-surface">
                Discount Type
              </label>
              <select
                id="discountType"
                value={formData.discountType}
                onChange={(e) => handleChange('discountType', e.target.value)}
                className="rounded border border-border bg-surface px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:ring-2 focus:ring-accent/30 focus:outline-none"
              >
                {DISCOUNT_TYPES.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              {errors.discountType && <span className="font-body text-body-sm text-accent">{errors.discountType}</span>}
            </div>

            {isCombined ? (
              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="discountValueType" className="font-label text-label-md text-on-surface">
                  Instant Discount Style
                </label>
                <select
                  id="discountValueType"
                  value={formData.discountValueType ?? 'percent'}
                  onChange={(e) => handleChange('discountValueType', e.target.value)}
                  className="rounded border border-border bg-surface px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:ring-2 focus:ring-accent/30 focus:outline-none"
                >
                  {INSTANT_TYPES.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            {!isCashback && (
              <Input
                id="discountValue"
                name="discountValue"
                label={
                  isCombined
                    ? hasPercentPortion
                      ? 'Instant Discount %'
                      : 'Instant Discount (₹)'
                    : formData.discountType === 'percent'
                    ? 'Discount %'
                    : 'Flat Discount (₹)'
                }
                type="number"
                step={hasPercentPortion ? '1' : '0.01'}
                min="0.01"
                placeholder={hasPercentPortion ? 'e.g., 30' : 'e.g., 150'}
                value={formData.discountValue as number || ''}
                onChange={(e) => handleNumberChange('discountValue', e.target.value)}
                error={errors.discountValue}
              />
            )}
          </div>

          {/* Row 2b: Cashback portion (cashback / combined) */}
          {hasCashbackPortion && (
            <div className="grid gap-gutter-md sm:grid-cols-2">
              {cashbackTypeSelect}
              <Input
                id="cashbackValue"
                name="cashbackValue"
                label={formData.cashbackType === 'percent' ? 'Cashback %' : 'Cashback (₹)'}
                type="number"
                step={formData.cashbackType === 'percent' ? '1' : '0.01'}
                min="0.01"
                placeholder={formData.cashbackType === 'percent' ? 'e.g., 5' : 'e.g., 100'}
                value={formData.cashbackValue as number || ''}
                onChange={(e) => handleNumberChange('cashbackValue', e.target.value)}
                error={errors.cashbackValue}
              />
            </div>
          )}

          {/* Row 3: Min purchase (percent instant or % cashback) */}
          {needsMinPurchase && (
            <div className="grid gap-gutter-md sm:grid-cols-2">
              <Input
                id="minPurchase"
                name="minPurchase"
                label="Minimum Purchase (₹)"
                type="number"
                step="1"
                min="1"
                placeholder="e.g., 450"
                value={formData.minPurchase as number || ''}
                onChange={(e) => handleNumberChange('minPurchase', e.target.value)}
                error={errors.minPurchase}
              />
              {hasPercentPortion && (
                <Input
                  id="maxDiscount"
                  name="maxDiscount"
                  label='"Upto" Max Discount (₹, Optional)'
                  type="number"
                  step="1"
                  min="1"
                  placeholder="e.g., 900"
                  value={formData.maxDiscount as number || ''}
                  onChange={(e) => handleNumberChange('maxDiscount', e.target.value)}
                  error={errors.maxDiscount}
                />
              )}
            </div>
          )}

          {/* Row 3b: Cashback "upto" cap + conditions (cashback / combined) */}
          {hasCashbackPortion && (
            <div className="flex flex-col gap-gutter-md sm:flex-row">
              {formData.cashbackType === 'percent' && (
                <div className="flex flex-col gap-gutter-xs sm:flex-1">
                  <label htmlFor="cashbackMax" className="font-label text-label-md text-on-surface">
                    "Upto" Cashback Max (₹, Optional)
                  </label>
                  <input
                    id="cashbackMax"
                    type="number"
                    step="1"
                    min="1"
                    placeholder="e.g., 200"
                    value={formData.cashbackMax as number || ''}
                    onChange={(e) => handleNumberChange('cashbackMax', e.target.value)}
                    className="rounded border border-border bg-surface px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:ring-2 focus:ring-accent/30 focus:outline-none"
                  />
                </div>
              )}
              <div className="flex flex-col gap-gutter-xs sm:flex-1">
                <label htmlFor="cashbackConditions" className="font-label text-label-md text-on-surface">
                  Cashback Conditions (Required)
                </label>
                <textarea
                  id="cashbackConditions"
                  rows={2}
                  placeholder="e.g., Cashback credited to Coupiefy wallet within 48 hrs after order completion; max 1 per user"
                  value={formData.cashbackConditions as string || ''}
                  onChange={(e) => handleChange('cashbackConditions', e.target.value)}
                  className="rounded border border-border bg-surface px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-muted focus:ring-2 focus:ring-accent/30 focus:outline-none resize-y"
                />
                {errors.cashbackConditions && (
                  <span className="font-body text-body-sm text-accent">{errors.cashbackConditions}</span>
                )}
              </div>
            </div>
          )}

          {/* Row 4: Eligibility */}
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="eligibility" className="font-label text-label-md text-on-surface">
              Eligibility
            </label>
            <select
              id="eligibility"
              value={formData.eligibility ?? 'all_users'}
              onChange={(e) => handleChange('eligibility', e.target.value)}
              className="rounded border border-border bg-surface px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:ring-2 focus:ring-accent/30 focus:outline-none"
            >
              {ELIGIBILITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {errors.eligibility && <span className="font-body text-body-sm text-accent">{errors.eligibility}</span>}
          </div>

          {/* Row 6: Expiry Date & Time */}
          <Input
            id="expiryAt"
            name="expiryAt"
            label="Expiry Date & Time"
            type="datetime-local"
            value={formData.expiryAt as string || ''}
            onChange={(e) => handleChange('expiryAt', e.target.value)}
            error={errors.expiryAt}
          />

          {/* Row 7: Description */}
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="description" className="font-label text-label-md text-on-surface">
              Description
            </label>
            <textarea
              id="description"
              name="description"
              rows={3}
              placeholder="Describe the offer, what it covers, any key highlights..."
              value={formData.description as string || ''}
              onChange={(e) => handleChange('description', e.target.value)}
              className="rounded border border-border bg-surface px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-muted focus:ring-2 focus:ring-accent/30 focus:outline-none resize-y"
            />
            {errors.description && <span className="font-body text-body-sm text-accent">{errors.description}</span>}
          </div>

          {/* Row 8: Terms & Conditions */}
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="termsConditions" className="font-label text-label-md text-on-surface">
              Terms & Conditions
            </label>
            <textarea
              id="termsConditions"
              name="termsConditions"
              rows={4}
              placeholder="Any terms, conditions, exclusions, or limitations..."
              value={formData.termsConditions as string || ''}
              onChange={(e) => handleChange('termsConditions', e.target.value)}
              className="rounded border border-border bg-surface px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-muted focus:ring-2 focus:ring-accent/30 focus:outline-none resize-y"
            />
            {errors.termsConditions && <span className="font-body text-body-sm text-accent">{errors.termsConditions}</span>}
          </div>

          {/* Row 9: Coupon Image / Screenshot */}
          <div className="flex flex-col gap-gutter-xs">
            <label className="font-label text-label-md text-on-surface">Coupon Image / Screenshot</label>
            <div className="flex flex-col gap-gutter-sm">
              <div className="relative">
                <input
                  type="file"
                  id="evidenceImageUrl"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleImageChange}
                  className="sr-only"
                  disabled={isSubmitting}
                />
                <label
                  htmlFor="evidenceImageUrl"
                  className={`flex flex-col items-center justify-center gap-gutter-md rounded border-2 border-dashed p-gutter-xl text-center transition-colors duration-state-change cursor-pointer ${
                    imagePreview ? 'border-verified-bg bg-verified-bg/5' : 'border-border hover:border-primary hover:bg-surface-secondary'
                  }`}
                >
                  {imagePreview ? (
                    <>
                      <img src={imagePreview} alt="Preview" className="max-h-32 max-w-full rounded border border-border" />
                      <p className="font-body text-body-sm text-on-surface-muted">Click to change</p>
                    </>
                  ) : (
                    <>
                      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                        <rect x="3" y="3" width="18" height="18" rx="2" />
                        <circle cx="8.5" cy="8.5" r="1.5" />
                        <path d="M21 15l-5-5L5 17" />
                      </svg>
                      <span className="font-body text-body-md text-on-surface-muted">Drag & drop or click to upload</span>
                      <span className="font-body text-body-sm text-on-surface-muted">PNG, JPG, WebP, GIF · Max ~45 KB</span>
                    </>
                  )}
                  <input type="file" hidden />
                </label>
              </div>
              {imagePreview && (
                <button
                  type="button"
                  onClick={clearImage}
                  className="w-fit font-label text-label-sm text-accent underline hover:text-accent/80"
                >
                  Remove Image
                </button>
              )}
              {imageError && <span className="font-body text-body-sm text-accent">{imageError}</span>}
            </div>
          </div>

          {/* Row 10: Reference value (optional) + Selling Price */}
          <div className="grid gap-gutter-md sm:grid-cols-2">
            <Input
              id="originalValue"
              name="originalValue"
              label={originalValueLabel}
              type="number"
              step="1"
              min="1"
              placeholder={formData.discountType === 'fixed' ? 'e.g., 500' : 'e.g., 1500'}
              value={formData.originalValue as number || ''}
              onChange={(e) => handleNumberChange('originalValue', e.target.value)}
              error={errors.originalValue}
            />
            <div className="flex items-end">
              <Input
                id="sellPrice"
                name="sellPrice"
                label={`Selling Price (₹) — Max: ${getMaxSellDisplay()}`}
                type="number"
                step="0.01"
                min="0.01"
                placeholder="e.g., 47.25"
                value={formData.sellPrice as number || ''}
                onChange={(e) => handleNumberChange('sellPrice', e.target.value)}
                error={errors.sellPrice}
              />
            </div>
          </div>

          {/* Computed Revenue Lines */}
          <div className="grid gap-gutter-md sm:grid-cols-3 pt-gutter-sm">
            <div className="flex flex-col gap-gutter-xs rounded-md border border-border bg-surface p-gutter-md">
              <span className="font-label text-label-sm text-on-surface-muted">Platform Fee (18%)</span>
              <span className="font-code text-body-md text-on-surface">{getPlatformCutDisplay()}</span>
            </div>
            <div className="flex flex-col gap-gutter-xs rounded-md border border-border bg-surface p-gutter-md">
              <span className="font-label text-label-sm text-on-surface-muted">Your Revenue</span>
              <span className="font-code text-body-md text-verified-text">{getRevenueDisplay()}</span>
            </div>
            <div className="flex flex-col gap-gutter-xs rounded-md border border-border bg-surface p-gutter-md">
              <span className="font-label text-label-sm text-on-surface-muted">Max Allowed Price</span>
              <span className="font-code text-body-md text-on-surface">{getMaxSellDisplay()}</span>
            </div>
          </div>

          {/* Verification Result Panel — lives under the calculation tiles */}
          {verifyState.status === 'done' && verifyState.result && (
            <div className="flex flex-col gap-gutter-md rounded-md border border-border bg-surface p-gutter-lg shadow-sm">
              <div className="flex items-center gap-gutter-md">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-label text-label-sm ${
                    verifyState.result.status === 'verified'
                      ? 'bg-verified-bg text-verified-text'
                      : verifyState.result.status === 'under_review'
                      ? 'bg-accent-tint text-accent-text'
                      : 'bg-accent/10 text-accent-text'
                  }`}
                >
                  {verifyState.result.status === 'verified' && (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                      <circle cx="12" cy="12" r="10" />
                      <path d="M8 12l2 2 4-4" />
                    </svg>
                  )}
                  {verifyState.result.status === 'under_review' && (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                      <circle cx="12" cy="12" r="10" />
                      <path d="M12 8v4M12 16h.01" />
                    </svg>
                  )}
                  {verifyState.result.status === 'rejected' && (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                      <circle cx="12" cy="12" r="10" />
                      <line x1="15" y1="9" x2="9" y2="15" />
                      <line x1="9" y1="9" x2="15" y2="15" />
                    </svg>
                  )}
                  <span>
                    {verifyState.result.status === 'verified'
                      ? 'Verified'
                      : verifyState.result.status === 'under_review'
                      ? 'Pending Review'
                      : 'Rejected'}
                  </span>
                </span>
                {verifyState.result.method && (
                  <span className="font-body text-body-sm text-on-surface-muted">({verifyState.result.method})</span>
                )}
              </div>

              {verifyState.result.reasons.length > 0 && (
                <div className="flex flex-col gap-gutter-xs text-on-surface-muted">
                  {verifyState.result.reasons.map((r, i) => (
                    <p key={i} className="font-body text-body-sm">• {r}</p>
                  ))}
                </div>
              )}

              {/* Pricing Breakdown */}
              {verifyState.result.pricing && (
                <div className="border-t border-border pt-gutter-md">
                  <h3 className="font-title text-title-sm mb-gutter-md">Pricing Breakdown</h3>
                  <div className="grid gap-gutter-sm sm:grid-cols-3">
                    <div className="flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-sm text-on-surface-muted">Verified Usable Benefit</span>
                      <span className="font-code text-body-md text-on-surface">{formatPaise(verifyState.result.pricing.verifiedUsableBenefitPaise)}</span>
                    </div>
                    <div className="flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-sm text-on-surface-muted">Max Price You Can Sell At</span>
                      <span className="font-code text-body-md text-on-surface">{formatPaise(verifyState.result.pricing.maxSellPricePaise)}</span>
                    </div>
                    <div className="flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-sm text-on-surface-muted">Platform Fee (18%)</span>
                      <span className="font-code text-body-md text-on-surface">{formatPaise(verifyState.result.pricing.commissionPaise)}</span>
                    </div>
                    <div className="sm:col-span-3 flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-sm text-on-surface-muted">Your Revenue (at max price)</span>
                      <span className="font-code text-body-md text-verified-text">{formatPaise(verifyState.result.pricing.sellerRevenuePaise)}</span>
                    </div>
                    {(verifyState.result.pricing.instantBenefitPaise != null ||
                      verifyState.result.pricing.cashbackBenefitPaise != null) && (
                      <div className="sm:col-span-3 flex flex-col gap-gutter-xs">
                        <span className="font-label text-label-sm text-on-surface-muted">Benefit Split</span>
                        <span className="font-code text-body-sm text-on-surface">
                          Instant: {formatPaise(verifyState.result.pricing.instantBenefitPaise)} ·
                          Cashback: {formatPaise(verifyState.result.pricing.cashbackBenefitPaise)}
                        </span>
                      </div>
                    )}
                    {hasCashbackPortion && !verifyState.result.pricing.cashbackVerified && (
                      <p className="sm:col-span-3 font-body text-body-sm text-on-surface-muted">
                        Cashback not verified — add cashback conditions so the cashback benefit can be confirmed.
                      </p>
                    )}
                  </div>
                  {!verifyState.result.pricing.verifiable && (
                    <p className="mt-2 font-body text-body-sm text-on-surface-muted">
                      To get a verified max price: percent coupons need Minimum Purchase (and optionally "Upto" Max
                      Discount); cashback &amp; combined coupons need cashback value + conditions.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {verifyState.status === 'done' && verifyState.error && (
            <div className="flex flex-col gap-gutter-sm rounded-md border border-accent/30 bg-accent-tint p-gutter-lg">
              <p className="font-body text-body-sm text-accent-text">Verification failed: {verifyState.error}</p>
            </div>
          )}

          {/* Optional fields: restrictions, applicableTo */}
          <div className="grid gap-gutter-md sm:grid-cols-2">
            <Input
              id="restrictions"
              name="restrictions"
              label="Restrictions (Optional)"
              placeholder="e.g., Not valid on sale items"
              value={formData.restrictions as string || ''}
              onChange={(e) => handleChange('restrictions', e.target.value)}
            />
            <Input
              id="applicableTo"
              name="applicableTo"
              label="Applicable To (Optional)"
              placeholder="e.g., Electronics, Fashion"
              value={formData.applicableTo as string || ''}
              onChange={(e) => handleChange('applicableTo', e.target.value)}
            />
          </div>

          {/* Coupon Code + Verify — last step before submit */}
          <div className="grid gap-gutter-md sm:grid-cols-2">
            <Input
              id="code"
              name="code"
              label="Coupon Code"
              placeholder="e.g., SAVE30"
              value={formData.code as string || ''}
              onChange={(e) => handleChange('code', e.target.value.toUpperCase())}
              error={errors.code || verifyState.error}
              className="font-code"
            />
            <div className="flex items-end">
              <Button
                type="button"
                variant="secondary"
                onClick={runVerify}
                disabled={verifyState.status === 'loading' || !formData.code?.trim()}
                className="w-full sm:w-auto"
              >
                {verifyState.status === 'loading' ? 'Verifying…' : 'Verify'}
              </Button>
            </div>
          </div>

          {/* Submit Button */}
          <div className="pt-gutter-md">
            <Button
              type="submit"
              variant="primary"
              disabled={isSubmitting}
              className="w-full sm:w-auto"
            >
              {isSubmitting ? 'Submitting…' : 'Submit Coupon'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}