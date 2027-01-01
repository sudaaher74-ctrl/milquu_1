// The localities Milquu delivers to. The customer app shows the customer's own
// area as their "deliver to" line, and delivery rounds are grouped by it, so
// this list is the single source of truth for both.
//
// Keep the slugs stable — they are stored on User.deliveryAddress.area.
export const SERVICE_AREAS = [
  { slug: 'new-panvel', name: 'New Panvel', city: 'Navi Mumbai' },
  { slug: 'panvel', name: 'Panvel', city: 'Navi Mumbai' },
  { slug: 'karanjade', name: 'Karanjade', city: 'Navi Mumbai' },
  { slug: 'kharghar', name: 'Kharghar', city: 'Navi Mumbai' },
  { slug: 'taloja', name: 'Taloja', city: 'Navi Mumbai' },
  { slug: 'kamothe', name: 'Kamothe', city: 'Navi Mumbai' },
  { slug: 'belapur', name: 'CBD Belapur', city: 'Navi Mumbai' },
  { slug: 'nerul', name: 'Nerul', city: 'Navi Mumbai' }
];

// Live in-memory copy updated from BusinessSettings so synchronous callers
// (isServiceableArea / areaName) reflect admin toggles immediately.
let liveAreas = SERVICE_AREAS.map((a) => ({ ...a, enabled: true }));

export const normaliseServiceAreas = (areas) => {
  if (!Array.isArray(areas) || areas.length === 0) {
    return SERVICE_AREAS.map((a) => ({ ...a, enabled: true }));
  }
  const seen = new Set();
  const out = [];
  for (const raw of areas) {
    const name = String(raw?.name || '').trim();
    const city = String(raw?.city || 'Navi Mumbai').trim() || 'Navi Mumbai';
    const rawSlug = String(raw?.slug || name)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    if (!name || !rawSlug || seen.has(rawSlug)) continue;
    seen.add(rawSlug);
    out.push({ slug: rawSlug, name, city, enabled: raw?.enabled !== false });
  }
  return out.length ? out : SERVICE_AREAS.map((a) => ({ ...a, enabled: true }));
};

export const setLiveServiceAreas = (areas) => {
  liveAreas = normaliseServiceAreas(areas);
  return liveAreas;
};

export const getLiveServiceAreas = ({ includeDisabled = false } = {}) =>
  includeDisabled ? liveAreas : liveAreas.filter((a) => a.enabled !== false);

export const isServiceableArea = (slug) =>
  liveAreas.some((a) => a.slug === slug && a.enabled !== false);

export const areaName = (slug) =>
  liveAreas.find((a) => a.slug === slug)?.name ??
  SERVICE_AREAS.find((a) => a.slug === slug)?.name ??
  null;
