/**
 * Minimal typings for the Razorpay Standard Checkout script
 * (https://checkout.razorpay.com/v1/checkout.js, loaded in index.html).
 * The full official typings are not installed; only what Coupiefy uses.
 */
export {};

declare global {
  interface RazorpayResponse {
    razorpay_payment_id: string;
    razorpay_order_id: string;
    razorpay_signature: string;
  }

  interface RazorpayFailedError {
    code?: string;
    description?: string;
    reason?: string;
  }

  interface RazorpayInstance {
    open(): void;
    on(event: 'payment.failed', cb: (resp: { error: RazorpayFailedError }) => void): void;
  }

  interface Window {
    Razorpay?: new (options: {
      key: string;
      amount: number;
      currency: string;
      name: string;
      description?: string;
      order_id?: string;
      prefill?: { contact?: string; email?: string };
      theme?: { color?: string };
      /** Fired when the user closes the modal without paying. */
      modal?: { ondismiss?: () => void };
      handler?: (resp: RazorpayResponse) => void;
    }) => RazorpayInstance;
  }
}
