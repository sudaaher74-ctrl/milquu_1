// Delivery areas — the SEO layer's view of backend/config/serviceAreas.js.
//
// backend/config/serviceAreas.js is the single source of truth for where
// MilQuuFresh actually delivers. SERVED_AREAS below mirrors it, and
// tests/seo/locations.test.js fails the build if the two drift apart.
//
// A location landing page may only exist for an area in SERVED_AREAS.
// Candidate areas that are NOT served (e.g. Vashi) must never get a page.
//
// Plain ESM with no JSX so the build-time sitemap + prerender scripts
// can load it in Node.

import { perLitre, POUCH } from './prices.js';

export const SERVED_AREAS = [
  { slug: 'new-panvel', name: 'New Panvel' },
  { slug: 'panvel', name: 'Panvel' },
  { slug: 'karanjade', name: 'Karanjade' },
  { slug: 'kharghar', name: 'Kharghar' },
  { slug: 'taloja', name: 'Taloja' },
  { slug: 'kamothe', name: 'Kamothe' },
  { slug: 'belapur', name: 'CBD Belapur' },
  { slug: 'nerul', name: 'Nerul' },
];

// Existing landing-page URLs are preserved as-is (they may already rank), even
// though their slugs are not uniform. Taloja and Kamothe are served but have no
// page yet on purpose: a page needs genuinely local facts (societies served,
// round timings) from the owner, otherwise it is a doorway page.
// See docs/seo/LOCAL_SEO_STRATEGY.md.
export const LOCATION_PAGES = [
  {
    areaSlug: 'panvel',
    path: '/milk-delivery-panvel',
    title: 'Fresh Cow Milk (Pouch) Delivery in Panvel | MilQuuFresh',
    description:
      `Best Fresh Cow Milk (Pouch) ${perLitre(POUCH)}, A2 cow milk & Bilona A2 ghee near Panvel. Delivered 4–7 AM; batches sell out in 10–15 min—join waitlist.`,
    lastmod: '2026-12-24',
  },
  {
    areaSlug: 'new-panvel',
    path: '/milk-delivery-new-panvel',
    title: 'Fresh Cow Milk (Pouch) in New Panvel | MilQuuFresh',
    description:
      `Best Fresh Cow Milk (Pouch) ${perLitre(POUCH)} & Bilona A2 Cow Ghee near New Panvel. Delivered 4–7 AM. Join our priority waitlist when batches sell out.`,
    lastmod: '2026-12-24',
  },
  {
    areaSlug: 'karanjade',
    path: '/milk-delivery-karanjade',
    title: 'Fresh Cow Milk (Pouch) Delivery in Karanjade | MilQuuFresh',
    description:
      `Best Fresh Cow Milk (Pouch) ${perLitre(POUCH)}, A2 cow milk & Bilona A2 ghee near Karanjade. Delivered 4–7 AM with ₹0 delivery fee—subscribe online.`,
    lastmod: '2026-12-24',
  },
  {
    areaSlug: 'kharghar',
    path: '/organic-milk-kharghar',
    title: 'Fresh Cow Milk (Pouch) Delivery in Kharghar | MilQuuFresh',
    description:
      `Best Fresh Cow Milk (Pouch) ${perLitre(POUCH)}, buffalo milk & Bilona A2 ghee near Kharghar. Delivered 4–7 AM daily—subscribe or order online.`,
    lastmod: '2026-12-24',
  },
  {
    areaSlug: 'belapur',
    path: '/fresh-cow-milk-belapur',
    title: 'Fresh Cow Milk (Pouch) in CBD Belapur | MilQuuFresh',
    description:
      `Best Fresh Cow Milk (Pouch) ${perLitre(POUCH)}, A2 cow milk & Bilona A2 ghee near CBD Belapur. Delivered 4–7 AM daily—subscribe or order online.`,
    lastmod: '2026-12-24',
  },
  {
    areaSlug: 'nerul',
    path: '/farm-fresh-milk-nerul',
    title: 'Fresh Cow Milk (Pouch) Delivery in Nerul | MilQuuFresh',
    description:
      `Best Fresh Cow Milk (Pouch) ${perLitre(POUCH)}, A2 cow milk & Bilona A2 ghee near Nerul. Delivered 4–7 AM daily—start your subscription online.`,
    lastmod: '2026-12-24',
  },
  {
    areaSlug: 'taloja',
    path: '/milk-delivery-taloja',
    title: 'Fresh Milk Delivery in Taloja | MilQuuFresh',
    description:
      'Farm-fresh cow milk, A2 cow milk and buffalo milk delivered every morning in Taloja Phase 1 & Phase 2 by MilQuuFresh.',
    lastmod: '2026-12-18',
  },
  {
    areaSlug: 'kamothe',
    path: '/milk-delivery-kamothe',
    title: 'Fresh Cow Milk (Pouch) Delivery in Kamothe | MilQuuFresh',
    description:
      'Daily cow milk, buffalo milk, paneer and desi ghee delivered across all sectors of Kamothe by MilQuuFresh.',
    lastmod: '2026-12-18',
  },
];

export const areaBySlug = (slug) => SERVED_AREAS.find((a) => a.slug === slug) || null;

export const locationPageForPath = (path) => LOCATION_PAGES.find((p) => p.path === path) || null;

/** Served areas that do not (yet) have their own landing page. */
export const AREAS_WITHOUT_PAGE = SERVED_AREAS.filter(
  (a) => !LOCATION_PAGES.some((p) => p.areaSlug === a.slug)
);
