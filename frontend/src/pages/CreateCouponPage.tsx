import type { FormEvent } from 'react';
import { useState } from 'react';
import { CATEGORIES } from '../lib/mockData';
import Card from '../components/Card';
import Button from '../components/Button';
import Input from '../components/Input';
import { createSellerCoupon, describeApiError } from '../lib/api';
import type { CreateSellerCouponInput } from '../lib/api';

export default function CreateCouponPage() {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    const form = event.currentTarget;
    const data = new FormData(form);
    const discountRaw = String(data.get('discount') ?? '');
    // Parse "20% off" / "₹100" style into type + value best-effort.
    const isPercent = discountRaw.includes('%');
    const numMatch = discountRaw.match(/(\d+(?:\.\d+)?)/);
    const discountValue = numMatch ? Number(numMatch[1]) : 0;
    const discountType = isPercent ? 'percent' : 'fixed';

    // Money fields: the seller types rupees in the ₹-labeled inputs, but the
    // wire contract is integer paise — multiply by 100 (exact: inputs are
    // whole rupees; the backend rejects non-integer paise).
    const originalValuePaise = Math.round(Number(data.get('originalValue') ?? 0) * 100);
    const sellPricePaise = Math.round(Number(data.get('sellPrice') ?? 0) * 100);
    const minPurchasePaise = data.get('minPurchase')
      ? Math.round(Number(data.get('minPurchase')) * 100)
      : undefined;

    const input: CreateSellerCouponInput = {
      code: String(data.get('code') ?? '').trim(),
      title: String(data.get('title') ?? '').trim(),
      description: String(data.get('description') ?? '').trim() || undefined,
      discountType,
      discountValue,
      originalValue: originalValuePaise,
      sellPrice: sellPricePaise,
      minPurchase: minPurchasePaise,
      restrictions: String(data.get('restrictions') ?? '').trim() || undefined,
      applicableTo: String(data.get('applicableTo') ?? '').trim() || undefined,
      merchantId: String(data.get('merchant') ?? '').trim() || undefined,
      expiryAt: new Date(String(data.get('expiryAt') ?? '')).toISOString(),
    };

    setSubmitting(true);
    try {
      const created = await createSellerCoupon(input);
      setSuccess(`Coupon "${created.title}" submitted for review.`);
      form.reset();
    } catch (err) {
      setError(describeApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-gutter-lg py-section">
      <div>
        <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg">
          List a coupon
        </h1>
        <p className="mt-gutter-xs font-body text-body-md text-on-surface-muted">
          Tell buyers what they're getting. Fields follow the seller upload spec (PRD §4.2).
        </p>
      </div>

      <Card title="Coupon details" className="rounded-xl">
        <form onSubmit={handleSubmit} className="rounded-xl bg-surface border border-border p-gutter-xl grid grid-cols-1 gap-gutter-lg" noValidate>
          {error && (
            <p className="font-body text-body-sm text-red-600" role="alert">
              {error}
            </p>
          )}
          {success && (
            <p className="font-body text-body-sm text-verified-text" role="status">
              {success}
            </p>
          )}
          <div className="grid grid-cols-1 gap-gutter-lg sm:grid-cols-2">
            <Input label="Merchant" name="merchant" type="text" placeholder="e.g. Myntra" />
            <Input label="Coupon code" name="code" type="text" placeholder="e.g. MYNTRA20" required />
          </div>
          <Input label="Coupon title" name="title" type="text" placeholder="Short, clear headline" required />
          <div>
            <label htmlFor="description" className="mb-gutter-xs block font-label text-label-md text-on-surface">
              Description
            </label>
            <textarea
              id="description"
              name="description"
              rows={3}
              placeholder="What the buyer gets, and any context"
              className="w-full rounded border border-border bg-surface p-gutter-sm py-2.5 font-body text-body-md text-on-surface transition duration-state-change ease-state-change placeholder:text-on-surface-muted focus:ring-2 focus:ring-accent/30 focus:outline-none focus:border-primary"
            />
          </div>
          <div className="grid grid-cols-1 gap-gutter-lg sm:grid-cols-3">
            <Input label="Discount" name="discount" type="text" placeholder="e.g. 20% off" />
            <Input label="Original value" name="originalValue" type="number" placeholder="₹" min={1} required />
            <Input label="Selling price" name="sellPrice" type="number" placeholder="₹" min={1} required />
          </div>
          <div className="grid grid-cols-1 gap-gutter-lg sm:grid-cols-2">
            <Input label="Minimum purchase" name="minPurchase" type="number" placeholder="e.g. 999" />
            <Input label="Applicable products / services" name="applicableTo" type="text" placeholder="e.g. all products" />
          </div>
          <div>
            <label htmlFor="restrictions" className="mb-gutter-xs block font-label text-label-md text-on-surface">
              Restrictions
            </label>
            <textarea
              id="restrictions"
              name="restrictions"
              rows={2}
              placeholder="Exclusions, user limits, etc."
              className="w-full rounded border border-border bg-surface p-gutter-sm py-2.5 font-body text-body-md text-on-surface transition duration-state-change ease-state-change placeholder:text-on-surface-muted focus:ring-2 focus:ring-accent/30 focus:outline-none focus:border-primary"
            />
          </div>
          <div className="grid grid-cols-1 gap-gutter-lg sm:grid-cols-2">
            <Input label="Expiry date & time" name="expiryAt" type="datetime-local" required />
            <div>
              <label className="mb-gutter-xs block font-label text-label-sm text-on-surface-muted">
                Category
              </label>
              <select
                name="category"
                className="h-11 w-full appearance-none rounded border border-border bg-surface p-3.5 font-body text-body-md transition duration-state-change ease-state-change focus:outline-none focus:ring-2 focus:ring-accent/30"
                defaultValue={CATEGORIES[1]}
              >
                {CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="mb-gutter-xs block font-label text-label-sm text-on-surface-muted">
              Evidence image (optional)
            </label>
            <input
              type="file"
              accept="image/*"
              className="font-body text-body-sm text-on-surface-muted file:mr-gutter-sm file:rounded-full file:border-0 file:bg-primary file:px-4 file:py-2 file:font-label file:text-label-sm file:text-on-primary"
            />
          </div>

          <div className="rounded-xl bg-surface-secondary p-gutter-md">
            <p className="font-body text-body-sm text-on-surface-muted">
              Rule of thumb: your selling price must be more than ₹0 and less than the face value
              of the discount, and the expiry must be in the future.
            </p>
          </div>

          <div className="flex items-center justify-end gap-gutter-sm">
            <Button variant="secondary" type="button">Cancel</Button>
            <Button variant="primary" type="submit" disabled={submitting}>
              {submitting ? 'Submitting…' : 'Submit for review'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}