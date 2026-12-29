/**
 * Demo offers for the Explore Coupons experience.
 *
 * These are presentation-only (the /coupons list is a 1:1 recreation of the
 * stitch reference and does not hit the API). The buy page
 * (/coupons/:id/buy) resolves its offer from this same catalogue by id.
 */

export type OfferType = 'Promo Code' | 'Automatic Discount' | 'Deal';

export interface DemoOffer {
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
    title: 'Weekend Feast Combo on Medium Pizzas',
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

export const DEMO_OFFERS: DemoOffer[] = [...REFERENCE_OFFERS, ...EXTRA_OFFERS];

/** Resolve one demo offer by its id (used by the /coupons/:id/buy page). */
export function findDemoOffer(id: number): DemoOffer | undefined {
  return DEMO_OFFERS.find((o) => o.id === id);
}

/**
 * Presentation-only demo price (in paise) for a coupon buy, tiered by how big
 * the discount is. The explore experience is not wired to the payment API.
 */
export function demoPricePaise(offer: DemoOffer): number {
  if (offer.discount >= 50) return 14900;
  if (offer.discount >= 30) return 9900;
  return 4900;
}
