import { Link } from 'react-router-dom';

/**
 * Full-width dark footer — exact recreation of the stitch reference
 * (Shell Parity with Homepage): Quick Links / Support / Follow Us /
 * Stay Updated + "© 2026 Coupiefy" bottom bar.
 */

const QUICK_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Coupons', to: '/coupons' },
  { label: 'Deals', to: '/coupons' },
  { label: 'Stores', to: '/coupons' },
];

const SUPPORT_LINKS = ['Help Center', 'Contact Us', 'FAQs', 'Terms & Conditions'];

const SOCIALS = [
  {
    label: 'X',
    path: 'M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z',
  },
  {
    label: 'Instagram',
    path: 'M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3z',
  },
  {
    label: 'YouTube',
    path: 'M10 15l5.19-3L10 9v6m11.56-7.83c.13.47.22 1.1.28 1.9.07.8.1 1.49.1 2.09L22 12c0 2.19-.16 3.8-.44 4.83-.25.9-.83 1.48-1.73 1.73-.47.13-1.33.22-2.65.28-1.3.07-2.49.1-3.59.1L12 19c-4.19 0-6.8-.16-7.83-.44-.9-.25-1.48-.83-1.73-1.73-.13-.47-.22-1.1-.28-1.9-.07-.8-.1-1.49-.1-2.09L2 12c0-2.19.16-3.8.44-4.83.25-.9.83-1.48 1.73-1.73.47-.13 1.33-.22 2.65-.28 1.3-.07 2.49-.1 3.59-.1L12 5c4.19 0 6.8.16 7.83.44.9.25 1.48.83 1.73 1.73z',
  },
  {
    label: 'LinkedIn',
    path: 'M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z',
  },
];

export default function Footer() {
  return (
    <footer id="footer" className="bg-surface-dark text-on-surface-dark pb-gutter-lg pt-section">
      <div className="mx-auto w-full max-w-container px-gutter-md sm:px-gutter-lg">
        <div className="grid grid-cols-1 gap-gutter-xl border-b border-border-dark pb-gutter-xl sm:grid-cols-2 lg:grid-cols-12">
          {/* Brand Identity */}
          <div className="flex flex-col gap-gutter-sm lg:col-span-3">
            <Link to="/" className="flex items-center gap-2.5">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M21.41 11.58L12.41 2.58C12.05 2.22 11.55 2 11 2H4C2.9 2 2 2.9 2 4V11C2 11.55 2.22 12.05 2.59 12.42L11.59 21.42C11.95 21.78 12.45 22 13 22C13.55 22 14.05 21.78 14.41 21.41L21.41 14.41C21.78 14.05 22 13.55 22 13C22 12.45 21.77 11.94 21.41 11.58Z"
                  fill="#F21F2B"
                />
                <circle cx="7" cy="7" r="1.5" fill="#FFFFFF" />
              </svg>
              <span className="font-headline text-title-lg text-on-surface-dark">Coupiefy</span>
            </Link>
            <p className="font-body text-body-sm text-on-surface-dark-muted">Save More. Shop Better.</p>
          </div>

          {/* Quick Links */}
          <div className="flex flex-col gap-gutter-sm lg:col-span-2">
            <h3 className="font-title text-title-md text-on-surface-dark">Quick Links</h3>
            <ul className="flex flex-col gap-2 font-body text-body-sm text-on-surface-dark-muted">
              {QUICK_LINKS.map((link) => (
                <li key={link.label}>
                  <Link to={link.to} className="transition-colors hover:text-on-surface-dark">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Support */}
          <div className="flex flex-col gap-gutter-sm lg:col-span-2">
            <h3 className="font-title text-title-md text-on-surface-dark">Support</h3>
            <ul className="flex flex-col gap-2 font-body text-body-sm text-on-surface-dark-muted">
              {SUPPORT_LINKS.map((label) => (
                <li key={label}>
                  <a className="cursor-pointer transition-colors hover:text-on-surface-dark">{label}</a>
                </li>
              ))}
            </ul>
          </div>

          {/* Follow Us */}
          <div className="flex flex-col gap-gutter-sm lg:col-span-2">
            <h3 className="font-title text-title-md text-on-surface-dark">Follow Us</h3>
            <div className="flex items-center gap-gutter-md text-on-surface-dark">
              {SOCIALS.map((social) => (
                <a key={social.label} aria-label={social.label} className="cursor-pointer transition-colors hover:text-accent">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d={social.path} />
                  </svg>
                </a>
              ))}
            </div>
          </div>

          {/* Newsletter */}
          <div className="flex flex-col gap-gutter-sm lg:col-span-3">
            <h3 className="font-title text-title-md text-on-surface-dark">Stay Updated</h3>
            <p className="font-body text-body-sm text-on-surface-dark-muted">
              Get the latest deals and coupons straight to your inbox.
            </p>
            <form
              className="mt-1 flex items-center rounded-full bg-surface p-1"
              onSubmit={(e) => e.preventDefault()}
            >
              <input
                type="email"
                required
                aria-label="Enter your email"
                placeholder="Enter your email"
                className="min-w-0 flex-1 border-0 bg-transparent px-3 py-1.5 font-body text-body-sm text-on-surface placeholder:text-on-surface-muted focus:ring-0"
              />
              <button
                type="submit"
                aria-label="Subscribe"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary transition-opacity hover:opacity-90"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </form>
          </div>
        </div>

        {/* Bottom Copyright Bar */}
        <div className="flex items-center justify-between pt-gutter-lg font-body text-body-sm text-on-surface-dark-muted">
          <p>© 2026 Coupiefy. All rights reserved.</p>
          <p>
            Made with <span className="text-accent" aria-label="love">♥</span> in India
          </p>
        </div>
      </div>
    </footer>
  );
}
