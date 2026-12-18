
description:
'MilQuuFresh brings A2 cow milk and everyday dairy to homes in CBD Belapur. Start a daily subscription or place a one-time order online.',
  lastmod: '2026-10-12',
  },
{
  areaSlug: 'nerul',
    path: '/farm-fresh-milk-nerul',
      title: 'Fresh Milk Delivery in Nerul | MilQuuFresh',
        description:
  'A2 cow milk and buffalo milk delivered to homes in Nerul by MilQuuFresh. Set up a flexible daily subscription online.',
    lastmod: '2026-10-12',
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
    title: 'Fresh Milk Delivery in Kamothe | MilQuuFresh',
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
