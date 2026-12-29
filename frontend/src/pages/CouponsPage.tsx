import { useEffect, useMemo, useRef, useState } from 'react';
import SearchBar from '../components/SearchBar';

/**
 * Explore Coupons — exact recreation of the stitch reference
 * (PHASE 1 - Discovery Experience / 2_explore_coupons/code.html):
 * same intro + search + chips, same filter sidebar, same card anatomy,
 * same "Showing 9 of 48 offers" count, same pagination, and the
 * Get Code / Get Deal → code modal with Copy behaviour.
 */

type OfferType = 'Promo Code' | 'Automatic Discount' | 'Deal';

interface DemoOffer {
  id: number;
  brand: string;
  initials: string;
  category: string;
  discount: number;
  discountLabel: string;
  type: OfferType;
  verified: boolean;
  code: string;
  title: string;
  description: string;
  expiry: string;
  popularity: number;
  addedDaysAgo: number;
}

const CATEGORIES = ['Fashion', 'Electronics', 'Food & Dining', 'Travel', 'Beauty', 'Home & Living'];

const COUPON_TYPES: OfferType[] = ['Promo Code', 'Automatic Discount', 'Deal'];

const POPULAR_BRANDS = ['Nike', 'Adidas', 'Amazon', 'Myntra', 'Samsung'];

const DISCOUNT_TIERS = [
  { value: 0, label: 'Any discount' },
  { value: 20, label: '20% off & above' },
  { value: 40, label: '40% off & above' },
  { value: 60, label: '60% off & above' },
];

type SortKey = 'recommended' | 'newest' | 'highest' | 'popular';

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'newest', label: 'Newest' },
  { value: 'highest', label: 'Highest Discount' },
  { value: 'popular', label: 'Most Popular' },
];

/** Reference pagination shows 9 cards per page (6 pages for 48 offers). */
const PAGE_SIZE = 9;

/** The 9 static reference cards, verbatim. */
const REFERENCE_OFFERS: DemoOffer[] = [
  {
    id: 1,
    brand: 'Nike',
    initials: 'NK',
    category: 'Fashion',
    discount: 30,
    discountLabel: '30% OFF',
    type: 'Promo Code',
    verified: true,
    code: 'NIKE30RUN',
    title: 'Extra 30% Off Running & Training Gear',
    description: 'Valid on full-price footwear and athletic apparel orders above ₹4,999.',
    expiry: 'Exp. Dec 31',
    popularity: 96,
    addedDaysAgo: 1,
  },
  {
    id: 2,
    brand: 'Amazon',
    initials: 'AM',
    category: 'Electronics',
    discount: 70,
    discountLabel: 'Up to 70% OFF',
    type: 'Deal',
    verified: true,
    code: 'AMZ70ELEC',
    title: 'Audio & Wireless Headphones Flash Sale',
    description: 'Save big on noise-cancelling headphones, earbuds, and portable speakers.',
    expiry: 'Ends in 3 days',
    popularity: 98,
    addedDaysAgo: 0,
  },
  {
    id: 3,
    brand: 'Adidas',
    initials: 'AD',
    category: 'Fashion',
    discount: 40,
    discountLabel: 'Flat 40% OFF',
    type: 'Promo Code',
    verified: true,
    code: 'ADI40ORIG',
    title: 'Originals Footwear & Streetwear Offer',
    description: 'Apply code at checkout for an instant 40% markdown on Originals styles.',
    expiry: 'Exp. Jan 15',
    popularity: 87,
    addedDaysAgo: 2,
  },
  {
    id: 4,
    brand: 'Myntra',
    initials: 'MY',
    category: 'Fashion',
    discount: 50,
    discountLabel: 'Flat 50% OFF',
    type: 'Promo Code',
    verified: true,
    code: 'MYNTRA50',
    title: 'Winter Hoodies',
    description: 'Minimum spend ₹1,999 across curated winterwear and casual essentials.',
    expiry: 'Exp. Dec 28',
    popularity: 91,
    addedDaysAgo: 1,
  },
  {
    id: 5,
    brand: 'Samsung',
    initials: 'SM',
    category: 'Electronics',
    discount: 25,
    discountLabel: '25% OFF',
    type: 'Automatic Discount',
    verified: true,
    code: 'GALAXY25',
    title: 'Galaxy Smartphones & Tablets Instant Savings',
    description: 'Automatic cart discount plus exchange bonus on flagship Galaxy devices.',
    expiry: 'Exp. Jan 05',
    popularity: 94,
    addedDaysAgo: 3,
  },
  {
    id: 6,
    brand: 'Nykaa',
    initials: 'NY',
    category: 'Beauty',
    discount: 35,
    discountLabel: 'Up to 35% OFF',
    type: 'Promo Code',
    verified: true,
    code: 'NYKAA35GLOW',
    title: 'Skincare & Luxury Beauty Essentials',
    description: 'Complimentary travel kit included on orders above ₹2,500.',
    expiry: 'Exp. Dec 24',
    popularity: 79,
    addedDaysAgo: 2,
  },
  {
    id: 7,
    brand: "Domino's",
    initials: 'DM',
    category: 'Food & Dining',
    discount: 50,
    discountLabel: '50% OFF',
    type: 'Promo Code',
    verified: true,
    code: 'PIZZA50WE',
    title: "Weekend Feast Combo on Medium Pizzas",
    description: 'Valid on delivery and takeaway orders above ₹499 across all outlets.',
    expiry: 'Ends Sunday',
    popularity: 85,
    addedDaysAgo: 4,
  },
  {
    id: 8,
    brand: 'MakeMyTrip',
    initials: 'MT',
    category: 'Travel',
    discount: 20,
    discountLabel: 'Up to 20% OFF',
    type: 'Deal',
    verified: true,
    code: 'FLYMMT20',
    title: 'Domestic Flights & Boutique Hotel Stays',
    description: 'Instant booking discount on round-trip flights and verified stays.',
    expiry: 'Exp. Jan 20',
    popularity: 72,
    addedDaysAgo: 3,
  },
  {
    id: 9,
    brand: 'IKEA',
    initials: 'IK',
    category: 'Home & Living',
    discount: 25,
    discountLabel: '25% OFF',
    type: 'Automatic Discount',
    verified: true,
    code: 'IKEAHOME25',
    title: 'Minimalist Workspace & Storage Systems',
    description: 'Save on desks, ergonomic chairs, and modular shelving units.',
    expiry: 'Exp. Dec 31',
    popularity: 63,
    addedDaysAgo: 5,
  },
];

/** Demo offers for pages 2–6 (reference only ships page 1 statically). */
const EXTRA_OFFERS: DemoOffer[] = [
  { id: 10, brand: 'Puma', initials: 'PU', category: 'Fashion', discount: 15, discountLabel: '15% OFF', type: 'Promo Code', verified: true, code: 'PUMA15FLY', title: 'Sneakers & Lifestyle Wear', description: 'Extra 15% off on first purchase with a new account.', expiry: 'Exp. Jan 10', popularity: 74, addedDaysAgo: 2 },
  { id: 11, brand: "Levi's", initials: 'LV', category: 'Fashion', discount: 25, discountLabel: '25% OFF', type: 'Promo Code', verified: true, code: 'LEVI25DENIM', title: 'Denim Sale on Classic Fits', description: 'Limited stock on 501 and Shrink-to-Fit jeans.', expiry: 'Exp. Dec 30', popularity: 61, addedDaysAgo: 5 },
  { id: 12, brand: 'Flipkart', initials: 'FL', category: 'Electronics', discount: 40, discountLabel: 'Up to 40% OFF', type: 'Deal', verified: true, code: 'FLIP40GADGET', title: 'Gadgets & Wearables Mega Offer', description: 'Up to 40% off smartwatches, chargers and home tech.', expiry: 'Ends in 2 days', popularity: 92, addedDaysAgo: 1 },
  { id: 13, brand: 'Apple', initials: 'AP', category: 'Electronics', discount: 15, discountLabel: '15% OFF', type: 'Automatic Discount', verified: true, code: 'APPLE15TRADE', title: 'Instant Savings on Trade-In Orders', description: 'Automatic discount when you trade in any eligible device.', expiry: 'Valid 30 days', popularity: 88, addedDaysAgo: 3 },
  { id: 14, brand: 'Croma', initials: 'CR', category: 'Electronics', discount: 30, discountLabel: '30% OFF', type: 'Promo Code', verified: true, code: 'CROMA30TV', title: 'TV & Home Entertainment Festival', description: 'Flat 30% off on select smart TVs above ₹50,000.', expiry: 'Exp. Jan 05', popularity: 55, addedDaysAgo: 8 },
  { id: 15, brand: 'BoAt', initials: 'BO', category: 'Electronics', discount: 50, discountLabel: '50% OFF', type: 'Promo Code', verified: true, code: 'BOAT50BEATS', title: 'Audio Fest on Headphones & TWS', description: 'Extra 50% off on accessories with a minimum spend of ₹999.', expiry: 'Exp. Dec 26', popularity: 70, addedDaysAgo: 4 },
  { id: 16, brand: 'Starbucks', initials: 'SB', category: 'Food & Dining', discount: 20, discountLabel: '20% OFF', type: 'Promo Code', verified: true, code: 'STARBUCKS20', title: 'Weekday Coffee Rush Offer', description: '20% off on all beverages Monday to Thursday.', expiry: 'Valid 30 days', popularity: 48, addedDaysAgo: 9 },
  { id: 17, brand: 'Zomato', initials: 'ZO', category: 'Food & Dining', discount: 60, discountLabel: 'Up to 60% OFF', type: 'Promo Code', verified: true, code: 'ZO60FEAST', title: 'Dine-Out Weekend Special', description: 'Up to 60% off at partner restaurants, cap ₹300.', expiry: 'Ends Sunday', popularity: 85, addedDaysAgo: 2 },
  { id: 18, brand: 'Swiggy', initials: 'SW', category: 'Food & Dining', discount: 30, discountLabel: '30% OFF', type: 'Automatic Discount', verified: true, code: 'SWIGGY30DEAL', title: 'Zero Delivery Fee Plus 30% Off', description: 'Automatic 30% off on first order above ₹199.', expiry: 'Exp. Jan 02', popularity: 77, addedDaysAgo: 6 },
  { id: 19, brand: "McDonald's", initials: 'MC', category: 'Food & Dining', discount: 25, discountLabel: '25% OFF', type: 'Promo Code', verified: true, code: 'MCDCOMBO', title: 'Combo Box Happy Hours', description: '25% off on combo meals between 3 PM and 5 PM.', expiry: 'Valid 30 days', popularity: 64, addedDaysAgo: 7 },
  { id: 20, brand: 'Lakme', initials: 'LK', category: 'Beauty', discount: 40, discountLabel: '40% OFF', type: 'Promo Code', verified: true, code: 'LAKME40GLAM', title: 'Winter Skincare Essentials', description: 'Flat 40% off on serums and moisturisers.', expiry: 'Exp. Jan 20', popularity: 52, addedDaysAgo: 10 },
  { id: 21, brand: 'MAC Cosmetics', initials: 'MA', category: 'Beauty', discount: 30, discountLabel: '30% OFF', type: 'Promo Code', verified: true, code: 'MAC30STYLE', title: 'Limited Edition Palette Launch', description: 'Extra 30% off with prepay above ₹1,500.', expiry: 'Exp. Dec 29', popularity: 45, addedDaysAgo: 11 },
  { id: 22, brand: 'Maybelline', initials: 'MYB', category: 'Beauty', discount: 35, discountLabel: '35% OFF', type: 'Promo Code', verified: true, code: 'MAYBEL35', title: 'Best Sellers Makeup Sale', description: 'Up to 35% off on foundation, mascara and lip kits.', expiry: 'Ends in 4 days', popularity: 39, addedDaysAgo: 12 },
  { id: 23, brand: 'Decathlon', initials: 'DE', category: 'Fashion', discount: 20, discountLabel: '20% OFF', type: 'Automatic Discount', verified: true, code: 'DECATHLON20', title: 'Active Wear New Arrivals', description: 'Automatic 20% off on select activewear at launch.', expiry: 'Exp. Jan 12', popularity: 33, addedDaysAgo: 13 },
  { id: 24, brand: 'Urban Ladder', initials: 'UL', category: 'Home & Living', discount: 25, discountLabel: '25% OFF', type: 'Promo Code', verified: true, code: 'ULADDER25', title: 'Bedroom Makeover Collection', description: '25% off on mattresses, bed bases and bedding.', expiry: 'Exp. Jan 08', popularity: 41, addedDaysAgo: 14 },
  { id: 25, brand: 'Pepperfry', initials: 'PE', category: 'Home & Living', discount: 30, discountLabel: 'Up to 30% OFF', type: 'Deal', verified: true, code: 'PF30DECOR', title: 'Interior Fest Sale', description: 'Up to 30% off on statement furniture and decor pieces.', expiry: 'Ends Friday', popularity: 28, addedDaysAgo: 15 },
  { id: 26, brand: 'Godrej', initials: 'GO', category: 'Home & Living', discount: 40, discountLabel: '40% OFF', type: 'Automatic Discount', verified: true, code: 'GODREJ40', title: 'Small Appliances Power Sale', description: 'Automatic 40% off on irons, kettles and air dryers.', expiry: 'Exp. Jan 18', popularity: 35, addedDaysAgo: 16 },
  { id: 27, brand: 'IndiGo', initials: 'IN', category: 'Travel', discount: 25, discountLabel: 'Up to 25% OFF', type: 'Promo Code', verified: true, code: 'INDIGO25FLY', title: 'Advance Purchase Fare Drop', description: 'Up to 25% off on domestic flights booked 21 days ahead.', expiry: 'Exp. Jan 15', popularity: 82, addedDaysAgo: 5 },
  { id: 28, brand: 'OYO', initials: 'OY', category: 'Travel', discount: 50, discountLabel: '50% OFF', type: 'Promo Code', verified: true, code: 'OYO50STAY', title: 'Weekend Getaway Special', description: '50% off on 300+ partner hotels, limited dates.', expiry: 'Exp. Jan 04', popularity: 66, addedDaysAgo: 8 },
  { id: 29, brand: 'Goibibo', initials: 'GB', category: 'Travel', discount: 30, discountLabel: '30% OFF', type: 'Deal', verified: true, code: 'GIBBO30', title: 'Holiday Package Flash Sale', description: '30% off on curated holiday packages departing in January.', expiry: 'Ends in 2 days', popularity: 49, addedDaysAgo: 3 },
  { id: 30, brand: 'RedBus', initials: 'RB', category: 'Travel', discount: 20, discountLabel: '20% OFF', type: 'Promo Code', verified: true, code: 'REDBUS20', title: 'Early Bird Bus Bookings', description: 'Extra 20% off on AC sleeper buses booked 7 days ahead.', expiry: 'Valid 30 days', popularity: 58, addedDaysAgo: 17 },
  { id: 31, brand: 'Sephora', initials: 'SE', category: 'Beauty', discount: 20, discountLabel: '20% OFF', type: 'Promo Code', verified: true, code: 'SEPHORA20', title: 'Holiday Gift Set Launch', description: '20% off on new gift sets and miniatures.', expiry: 'Exp. Dec 22', popularity: 44, addedDaysAgo: 18 },
  { id: 32, brand: "L'Oréal", initials: 'LO', category: 'Beauty', discount: 35, discountLabel: 'Up to 35% OFF', type: 'Automatic Discount', verified: true, code: 'LOREAL35', title: 'Haircare Fest', description: 'Automatic up to 35% off on hair and scalp care.', expiry: 'Exp. Jan 09', popularity: 51, addedDaysAgo: 19 },
  { id: 33, brand: 'Nike', initials: 'NK', category: 'Fashion', discount: 40, discountLabel: '40% OFF', type: 'Promo Code', verified: true, code: 'NIKE40MEMBER', title: 'Member-Only End of Season', description: 'Extra 40% off on end-of-season styles, members only.', expiry: 'Exp. Jan 01', popularity: 95, addedDaysAgo: 2 },
  { id: 34, brand: 'Adidas', initials: 'AD', category: 'Fashion', discount: 25, discountLabel: '25% OFF', type: 'Automatic Discount', verified: true, code: 'ADI25STREET', title: 'Streetwear Restock Alert', description: 'Automatic 25% off on restocked Originals staples.', expiry: 'Exp. Dec 31', popularity: 72, addedDaysAgo: 6 },
  { id: 35, brand: 'Amazon', initials: 'AM', category: 'Fashion', discount: 50, discountLabel: 'Up to 50% OFF', type: 'Deal', verified: true, code: 'AMZ50STYLE', title: 'Fashion Days Extended', description: "Up to 50% off on ethnic, western and kids' apparel.", expiry: 'Ends in 5 days', popularity: 90, addedDaysAgo: 1 },
  { id: 36, brand: 'Myntra', initials: 'MY', category: 'Fashion', discount: 30, discountLabel: '30% OFF', type: 'Promo Code', verified: true, code: 'MYNTRA30', title: 'New Year New You Sale', description: 'Extra 30% off on full-price styles above ₹2,499.', expiry: 'Exp. Jan 07', popularity: 80, addedDaysAgo: 3 },
  { id: 37, brand: 'Samsung', initials: 'SM', category: 'Electronics', discount: 35, discountLabel: '35% OFF', type: 'Automatic Discount', verified: true, code: 'SAMSUNG35', title: 'TV & Soundbar Exchange Offer', description: 'Automatic 35% off on selected QLED TVs with exchange.', expiry: 'Exp. Jan 11', popularity: 76, addedDaysAgo: 4 },
  { id: 38, brand: 'IKEA', initials: 'IK', category: 'Home & Living', discount: 15, discountLabel: '15% OFF', type: 'Automatic Discount', verified: true, code: 'IKEA15SUN', title: 'Sunday Kitchen Deal', description: 'Automatic 15% off on kitchenware and storage racks.', expiry: 'Ends Sunday', popularity: 42, addedDaysAgo: 9 },
  { id: 39, brand: "Domino's", initials: 'DM', category: 'Food & Dining', discount: 30, discountLabel: '30% OFF', type: 'Promo Code', verified: true, code: 'PIZZA30X', title: 'Pizza of the Month Special', description: 'Extra 30% off on all monthly specials above ₹399.', expiry: 'Exp. Jan 06', popularity: 83, addedDaysAgo: 7 },
  { id: 40, brand: 'MakeMyTrip', initials: 'MT', category: 'Travel', discount: 40, discountLabel: 'Up to 40% OFF', type: 'Deal', verified: true, code: 'MMT40HOLIDAY', title: 'International Flight Mega Offer', description: 'Up to 40% off on international round-trips with bank promo.', expiry: 'Exp. Jan 25', popularity: 78, addedDaysAgo: 2 },
  { id: 41, brand: 'Nike', initials: 'NK', category: 'Fashion', discount: 60, discountLabel: '60% OFF', type: 'Promo Code', verified: true, code: 'NIKE60YEAR', title: 'New Year Archive Sale', description: 'Up to 60% off on archive and outlet-only styles.', expiry: 'Exp. Jan 31', popularity: 97, addedDaysAgo: 1 },
  { id: 42, brand: 'Starbucks', initials: 'SB', category: 'Food & Dining', discount: 40, discountLabel: '40% OFF', type: 'Promo Code', verified: true, code: 'SBUX40BEANS', title: 'Cold Brew & Bean Festival', description: '40% off on cold brew and bean gifts.', expiry: 'Ends in 3 days', popularity: 46, addedDaysAgo: 10 },
  { id: 43, brand: 'Flipkart', initials: 'FL', category: 'Beauty', discount: 35, discountLabel: 'Up to 35% OFF', type: 'Deal', verified: true, code: 'FLIPBEAUTY35', title: 'Glow Fest on Beauty', description: 'Up to 35% off on top beauty and personal care brands.', expiry: 'Exp. Jan 03', popularity: 60, addedDaysAgo: 5 },
  { id: 44, brand: 'Amazon', initials: 'AM', category: 'Electronics', discount: 60, discountLabel: 'Up to 60% OFF', type: 'Deal', verified: true, code: 'AMZ60DEAL', title: 'Prime Day Early Electronics Blast', description: 'Up to 60% off on TV, cameras and audio.', expiry: 'Ends in 1 day', popularity: 93, addedDaysAgo: 0 },
  { id: 45, brand: 'Zomato', initials: 'ZO', category: 'Food & Dining', discount: 40, discountLabel: '40% OFF', type: 'Promo Code', verified: true, code: 'ZOM40NIGHT', title: 'Midnight Cravings Offer', description: '40% off on late-night deliveries above ₹449.', expiry: 'Valid 30 days', popularity: 57, addedDaysAgo: 6 },
  { id: 46, brand: 'Pepperfry', initials: 'PE', category: 'Home & Living', discount: 45, discountLabel: '45% OFF', type: 'Deal', verified: true, code: 'PF45LIVING', title: 'Season End Living Sale', description: '45% off on select sofas, tables and lamps.', expiry: 'Exp. Jan 14', popularity: 22, addedDaysAgo: 16 },
  { id: 47, brand: 'OYO', initials: 'OY', category: 'Travel', discount: 60, discountLabel: '60% OFF', type: 'Promo Code', verified: true, code: 'OYO60BLINK', title: 'Long Stay Savings', description: '60% off on stays of 5 nights or more.', expiry: 'Exp. Jan 28', popularity: 54, addedDaysAgo: 4 },
  { id: 48, brand: 'IKEA', initials: 'IK', category: 'Home & Living', discount: 35, discountLabel: '35% OFF', type: 'Promo Code', verified: true, code: 'IKEA35DINE', title: 'Dining Furniture Refresh', description: '35% off on dining tables and chairs from the sale wall.', expiry: 'Exp. Jan 19', popularity: 38, addedDaysAgo: 8 },
];

const DEMO_OFFERS: DemoOffer[] = [...REFERENCE_OFFERS, ...EXTRA_OFFERS];

/** Reference hardcodes the total as "of 48 offers" regardless of filters. */
const TOTAL_OFFERS = DEMO_OFFERS.length; // 48

function searchTextOf(o: DemoOffer): string {
  return [o.brand, o.discountLabel, o.title, o.description, o.type, o.expiry].join(' ').toLowerCase();
}

function toggleList(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

/** Reference pagination window: page 1 of 6 renders "1 2 3 … 6". */
function pageWindow(current: number, total: number): (number | '…')[] {
  if (total <= 6) return Array.from({ length: total }, (_, i) => i + 1);
  const items: (number | '…')[] = [];
  if (current <= 4) {
    items.push(1, 2, 3, '…', total);
  } else if (current >= total - 3) {
    items.push(1, '…', total - 2, total - 1, total);
  } else {
    items.push(1, '…', current - 1, current, current + 1, '…', total);
  }
  return items;
}

function CheckRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 font-body text-body-sm text-on-surface-muted">
      <input type="checkbox" checked={checked} onChange={onChange} className="h-4 w-4 cursor-pointer accent-primary" />
      {label}
    </label>
  );
}

function CouponCard({ offer, onGetCode }: { offer: DemoOffer; onGetCode: (offer: DemoOffer) => void }) {
  return (
    <article
      data-brand={offer.brand}
      data-category={offer.category}
      data-discount={offer.discount}
      data-type={offer.type}
      data-verified={String(offer.verified)}
      className="coupon-card flex h-full flex-col justify-between gap-gutter-md rounded-md border border-border bg-surface p-gutter-lg shadow-sm"
    >
      <div className="flex flex-col gap-gutter-sm">
        <header className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-border bg-surface-secondary font-headline text-label-md text-on-surface">
              {offer.initials}
            </span>
            <span className="truncate font-title text-title-md text-on-surface">{offer.brand}</span>
          </div>
          <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-verified-bg px-2.5 py-0.5 font-label text-label-sm text-verified-text">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15-5-5 1.41-1.41L10 14.17l7.59-7.58L19 8l-9 9z" />
            </svg>
            Verified
          </span>
        </header>

        <div className="pt-1">
          <span className="inline-block rounded-full bg-accent-tint px-3 py-0.5 font-label text-label-sm tabular-nums text-accent-text">
            {offer.discountLabel}
          </span>
        </div>

        <h3 className="text-balance font-title text-title-md text-on-surface">{offer.title}</h3>
        <p className="text-pretty font-body text-body-sm text-on-surface-muted">{offer.description}</p>
      </div>

      <div className="flex flex-col gap-gutter-sm border-t border-border pt-gutter-sm">
        <div className="flex items-center justify-between font-body text-body-sm text-on-surface-muted">
          <span className="font-label text-label-sm text-on-surface">{offer.type}</span>
          <span className="tabular-nums">{offer.expiry}</span>
        </div>
        <button
          type="button"
          onClick={() => onGetCode(offer)}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary px-4 py-2.5 font-label text-label-md text-on-primary transition-opacity duration-state-change hover:opacity-90"
        >
          {offer.type === 'Promo Code' ? 'Get Code' : 'Get Deal'}
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
    </article>
  );
}

export default function CouponsPage() {
  const [query, setQuery] = useState('');
  const [activeChip, setActiveChip] = useState('All');
  const [verifiedOnly, setVerifiedOnly] = useState(true);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [minDiscount, setMinDiscount] = useState(0);
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [sort, setSort] = useState<SortKey>('recommended');
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState<DemoOffer | null>(null);
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<number | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = DEMO_OFFERS.filter((o) => {
      const matchQuery = !q || searchTextOf(o).includes(q);
      const matchChip = activeChip === 'All' || o.category === activeChip;
      const matchCatSidebar = selectedCategories.length === 0 || selectedCategories.includes(o.category);
      const matchType = selectedTypes.length === 0 || selectedTypes.includes(o.type);
      const matchBrand = selectedBrands.length === 0 || selectedBrands.includes(o.brand);
      const matchDiscount = o.discount >= minDiscount;
      const matchVerified = !verifiedOnly || o.verified;
      return matchQuery && matchChip && matchCatSidebar && matchType && matchBrand && matchDiscount && matchVerified;
    });
    switch (sort) {
      case 'newest':
        list.sort((a, b) => a.addedDaysAgo - b.addedDaysAgo);
        break;
      case 'highest':
        list.sort((a, b) => b.discount - a.discount);
        break;
      case 'popular':
        list.sort((a, b) => b.popularity - a.popularity);
        break;
      case 'recommended':
        break;
    }
    return list;
  }, [query, activeChip, verifiedOnly, selectedCategories, minDiscount, selectedTypes, selectedBrands, sort]);

  // Any filter change goes back to page one.
  useEffect(() => {
    setPage(1);
  }, [query, activeChip, verifiedOnly, selectedCategories, minDiscount, selectedTypes, selectedBrands, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, totalPages);
  const visible = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const clearAll = () => {
    setQuery('');
    setActiveChip('All');
    setSelectedCategories([]);
    setSelectedTypes([]);
    setSelectedBrands([]);
    setMinDiscount(0);
  };

  const openModal = (offer: DemoOffer) => {
    setCopied(false);
    setModal(offer);
  };

  const closeModal = () => {
    if (copyTimer.current) window.clearTimeout(copyTimer.current);
    setModal(null);
  };

  useEffect(() => {
    if (!modal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modal]);

  const copyCode = () => {
    if (!modal) return;
    const code = modal.code;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopied(true);
    if (copyTimer.current) window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopied(false), 1500);
  };

  const chipClass = (value: string) =>
    value === activeChip
      ? 'inline-flex items-center rounded-full bg-primary px-4 py-2 font-label text-label-md text-on-primary transition-colors duration-state-change'
      : 'inline-flex items-center rounded-full border border-border bg-surface-secondary px-4 py-2 font-label text-label-md text-on-surface transition-colors duration-state-change hover:bg-surface';

  const prevPill =
    'inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-4 py-2 font-label text-label-md text-on-surface-muted transition-colors hover:border-primary hover:text-on-surface disabled:pointer-events-none disabled:opacity-40';

  return (
    <>
      {/* Page introduction & search section */}
      <section className="flex flex-col gap-gutter-lg border-b border-border pb-gutter-lg pt-gutter-xl">
        <div className="flex flex-col items-end justify-between gap-gutter-xl lg:flex-row">
          <div className="flex max-w-2xl flex-col gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <span className="h-0.5 w-6 bg-accent" aria-hidden="true" />
              <span className="font-label text-label-sm uppercase text-accent-text">Curated Savings Directory</span>
            </div>
            <h1 className="text-balance font-display text-headline-lg text-on-surface">Explore the Best Deals</h1>
            <p className="text-pretty font-body text-body-lg text-on-surface-muted">
              Discover verified coupons and exclusive offers from your favourite brands.
            </p>
          </div>

          <SearchBar
            inputId="explore-search-input"
            value={query}
            onChange={setQuery}
            onSearch={(q) => setQuery(q)}
            submitLabel="Search"
            placeholder="Search brands, stores or coupons..."
            className="w-full max-w-lg"
          />
        </div>

        <nav id="categories" aria-label="Coupon categories" className="flex flex-wrap items-center gap-gutter-sm">
          {['All', ...CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              aria-pressed={cat === activeChip}
              onClick={() => setActiveChip(cat)}
              className={chipClass(cat)}
            >
              {cat}
            </button>
          ))}
        </nav>
      </section>

      {/* Main two-column content area */}
      <section id="coupons" className="py-gutter-xl">
        <div className="grid grid-cols-1 items-start gap-gutter-xl lg:grid-cols-12">
          {/* Left sidebar: filters */}
          <aside
            aria-label="Filter coupons"
            className="flex flex-col gap-gutter-lg rounded-md border border-border bg-surface p-gutter-lg shadow-sm lg:col-span-3"
          >
            <div className="flex items-center justify-between border-b border-border pb-gutter-sm">
              <h2 className="font-title text-title-md text-on-surface">Filters</h2>
              <button
                id="clear-filters-btn"
                type="button"
                onClick={clearAll}
                className="font-label text-label-sm text-accent-text hover:underline"
              >
                Clear all filters
              </button>
            </div>

            <div className="flex items-center justify-between gap-gutter-sm border-b border-border pb-gutter-md">
              <label htmlFor="verified-only-toggle" className="cursor-pointer font-label text-label-md text-on-surface">
                Verified coupons only
              </label>
              <input
                id="verified-only-toggle"
                type="checkbox"
                checked={verifiedOnly}
                onChange={(e) => setVerifiedOnly(e.target.checked)}
                className="h-4 w-4 cursor-pointer accent-primary"
              />
            </div>

            <div className="flex flex-col gap-gutter-sm border-b border-border pb-gutter-md">
              <h3 className="font-label text-label-md text-on-surface">Categories</h3>
              {CATEGORIES.map((cat) => (
                <CheckRow
                  key={cat}
                  label={cat}
                  checked={selectedCategories.includes(cat)}
                  onChange={() => setSelectedCategories((prev) => toggleList(prev, cat))}
                />
              ))}
            </div>

            <div className="flex flex-col gap-gutter-sm border-b border-border pb-gutter-md">
              <h3 className="font-label text-label-md text-on-surface">Discount Percentage</h3>
              {DISCOUNT_TIERS.map((tier) => (
                <label
                  key={tier.value}
                  className="flex cursor-pointer items-center gap-2.5 font-body text-body-sm text-on-surface-muted"
                >
                  <input
                    type="radio"
                    name="discount-tier"
                    value={tier.value}
                    checked={minDiscount === tier.value}
                    onChange={() => setMinDiscount(tier.value)}
                    className="h-4 w-4 cursor-pointer accent-primary"
                  />
                  {tier.label}
                </label>
              ))}
            </div>

            <div className="flex flex-col gap-gutter-sm border-b border-border pb-gutter-md">
              <h3 className="font-label text-label-md text-on-surface">Coupon Type</h3>
              {COUPON_TYPES.map((type) => (
                <CheckRow
                  key={type}
                  label={type}
                  checked={selectedTypes.includes(type)}
                  onChange={() => setSelectedTypes((prev) => toggleList(prev, type))}
                />
              ))}
            </div>

            <div className="flex flex-col gap-gutter-sm">
              <h3 className="font-label text-label-md text-on-surface">Popular Brands</h3>
              {POPULAR_BRANDS.map((brand) => (
                <CheckRow
                  key={brand}
                  label={brand}
                  checked={selectedBrands.includes(brand)}
                  onChange={() => setSelectedBrands((prev) => toggleList(prev, brand))}
                />
              ))}
            </div>
          </aside>

          {/* Right main content: coupon grid */}
          <div className="flex flex-col gap-gutter-lg lg:col-span-9">
            <div className="flex flex-wrap items-center justify-between gap-gutter-md">
              <div className="flex items-baseline gap-gutter-md">
                <h2 className="font-headline text-headline-sm text-on-surface">All Coupons &amp; Deals</h2>
                <span id="results-count" className="font-body text-body-sm tabular-nums text-on-surface-muted">
                  Showing {visible.length} of {TOTAL_OFFERS} offers
                </span>
              </div>

              <div className="flex items-center gap-gutter-sm">
                <label htmlFor="sort-select" className="font-label text-label-sm text-on-surface-muted">
                  Sort by:
                </label>
                <select
                  id="sort-select"
                  value={sort}
                  onChange={(e) => setSort(e.target.value as SortKey)}
                  className="rounded-full border border-border bg-surface px-4 py-1.5 pr-8 font-label text-label-md text-on-surface focus:border-primary focus:ring-0"
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {visible.length === 0 ? (
              <div className="rounded-md border border-border bg-surface-secondary p-section text-center">
                <p className="font-title text-title-md text-on-surface">No deals match your filters</p>
                <p className="mt-gutter-xs font-body text-body-sm text-on-surface-muted">
                  Try clearing the search or removing some filters.
                </p>
              </div>
            ) : (
              <div id="coupon-grid" className="grid grid-cols-1 items-stretch gap-gutter-md sm:grid-cols-2 lg:grid-cols-3">
                {visible.map((offer) => (
                  <CouponCard key={offer.id} offer={offer} onGetCode={openModal} />
                ))}
              </div>
            )}

            <nav aria-label="Pagination" className="flex items-center justify-between border-t border-border pt-gutter-md">
              <button type="button" disabled={current === 1} onClick={() => setPage(current - 1)} className={prevPill}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="m15 6-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Previous
              </button>

              <div className="flex items-center gap-gutter-xs">
                {pageWindow(current, totalPages).map((item, i) =>
                  item === '…' ? (
                    <span key={`gap-${i}`} className="px-2 font-body text-body-sm text-on-surface-muted">
                      ...
                    </span>
                  ) : (
                    <button
                      key={item}
                      type="button"
                      aria-current={item === current ? 'page' : undefined}
                      onClick={() => setPage(item)}
                      className={
                        item === current
                          ? 'h-9 w-9 rounded-full bg-primary font-label text-label-md tabular-nums text-on-primary'
                          : 'h-9 w-9 rounded-full border border-border bg-surface font-label text-label-md tabular-nums text-on-surface transition-colors hover:bg-surface-secondary'
                      }
                    >
                      {item}
                    </button>
                  ),
                )}
              </div>

              <button
                type="button"
                disabled={current === totalPages}
                onClick={() => setPage(current + 1)}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-4 py-2 font-label text-label-md text-on-surface transition-colors hover:border-primary disabled:pointer-events-none disabled:opacity-40"
              >
                Next
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </nav>
          </div>
        </div>
      </section>

      {/* Coupon code modal */}
      {modal && (
        <div
          id="coupon-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-primary/60 p-gutter-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-store-title"
          onClick={closeModal}
        >
          <div
            className="flex w-full max-w-sm flex-col gap-gutter-md rounded-xl border border-border bg-surface p-gutter-xl shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 id="modal-store-title" className="font-headline text-headline-sm text-on-surface">
                {modal.brand} Coupon
              </h3>
              <button
                type="button"
                aria-label="Close modal"
                onClick={closeModal}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-secondary text-on-surface"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
                </svg>
              </button>
            </div>
            <p className="font-body text-body-md text-on-surface-muted">Copy this verified code and apply it at checkout.</p>
            <div className="flex items-center justify-between gap-gutter-sm rounded-md border border-border bg-surface-secondary px-gutter-md py-gutter-sm">
              <code className="font-code text-code-md text-on-surface">{modal.code}</code>
              <button
                type="button"
                onClick={copyCode}
                className="rounded-full bg-primary px-4 py-1.5 font-label text-label-sm text-on-primary"
              >
                {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
