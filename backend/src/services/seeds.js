'use strict';

/**
 * Seed catalogue, single source of truth (PRD §4.3).
 *
 * The Supabase baseline migration and the memory dev store both seed from
 * this list so the two adapters behave identically. Ids are fixed so
 * merchants reference stable category ids across both stores.
 */

const CATEGORIES = [
  { id: 1, name: 'Payments', slug: 'payments', description: 'Wallets, UPI and payment apps', active: true, sortOrder: 1 },
  { id: 2, name: 'Food', slug: 'food', description: 'Food delivery and restaurants', active: true, sortOrder: 2 },
  { id: 3, name: 'Transportation', slug: 'transportation', description: 'Ride-hailing and travel transport', active: true, sortOrder: 3 },
  { id: 4, name: 'Shopping', slug: 'shopping', description: 'Retail and marketplaces', active: true, sortOrder: 4 },
  { id: 5, name: 'Travel', slug: 'travel', description: 'Flights, rail, hotels and cabs', active: true, sortOrder: 5 },
  { id: 6, name: 'Movies', slug: 'movies', description: 'Cinema and streaming', active: true, sortOrder: 6 },
  { id: 7, name: 'Entertainment', slug: 'entertainment', description: 'Events, games and experiences', active: true, sortOrder: 7 },
  { id: 8, name: 'Other', slug: 'other', description: 'Anything that does not fit above', active: true, sortOrder: 8 },
];

const MERCHANTS = [
  { id: 1, name: 'GPay', slug: 'gpay', categoryId: 1, verificationMethods: ['api', 'rule_based', 'manual'], active: true },
  { id: 2, name: 'Paytm', slug: 'paytm', categoryId: 1, verificationMethods: ['rule_based', 'manual'], active: true },
  { id: 3, name: 'Zomato', slug: 'zomato', categoryId: 2, verificationMethods: ['api', 'rule_based', 'manual'], active: true },
  { id: 4, name: 'Swiggy', slug: 'swiggy', categoryId: 2, verificationMethods: ['api', 'rule_based', 'manual'], active: true },
  { id: 5, name: 'Ola', slug: 'ola', categoryId: 3, verificationMethods: ['rule_based', 'manual'], active: true },
  { id: 6, name: 'Uber', slug: 'uber', categoryId: 3, verificationMethods: ['rule_based', 'manual'], active: true },
  { id: 7, name: 'Amazon', slug: 'amazon', categoryId: 4, verificationMethods: ['rule_based', 'manual'], active: true },
  { id: 8, name: 'Flipkart', slug: 'flipkart', categoryId: 4, verificationMethods: ['rule_based', 'manual'], active: true },
  { id: 9, name: 'BookMyShow', slug: 'bookmyshow', categoryId: 7, verificationMethods: ['rule_based', 'manual'], active: true },
  { id: 10, name: 'Cleartrip', slug: 'cleartrip', categoryId: 5, verificationMethods: ['api', 'rule_based', 'manual'], active: true },
];

module.exports = { CATEGORIES, MERCHANTS };
