// Every price written in page text comes from here. The numbers are copied from
// the shop's product list at build time (scripts/sync-prices.js).
import { PRICES } from './prices.generated.js';

const rupees = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

export const priceOf = (slug) => PRICES[slug]?.price;
export const isInStock = (slug) => Boolean(PRICES[slug]?.inStock);

/** "₹66/L" — for milk sold by the litre. */
export const perLitre = (slug) => `${rupees(priceOf(slug))}/L`;

/** "₹66 / 1 Litre (₹33 / 500 ml)" — half-litre packs cost half, rounded up, as in checkout. */
export const milkPrice = (slug) =>
  `${rupees(priceOf(slug))} / 1 Litre (${rupees(Math.ceil(priceOf(slug) / 2))} / 500 ml)`;

/** "₹600 / 1 kg" — the pack the shop sells. */
export const packPrice = (slug) => `${rupees(priceOf(slug))} / ${PRICES[slug].unit}`;

export const A2 = 'farm-fresh-cow-milk';
export const POUCH = 'cow-milk-pouch';
export const BUFFALO = 'pure-buffalo-milk';
export const GHEE = 'desi-cow-ghee';
export const PANEER = 'fresh-paneer';
