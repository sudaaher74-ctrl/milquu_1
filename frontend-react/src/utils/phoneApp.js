import { isCrawler } from './seo';

/** Tailwind's `md` breakpoint, which the rest of the layout already switches on. */
const PHONE_MAX = 767;

/**
 * A zero width means the page has no layout yet (hidden tab, prerender). Treat
 * that as "not a phone" so a desktop visitor is never misrouted.
 */
const isPhoneViewport = () => {
  if (typeof window === 'undefined') return false;
  const width = window.innerWidth;
  return width > 0 && width <= PHONE_MAX;
};

/**
 * Does this visit open the app instead of the page? `?site=web` opts out.
 * Search and social crawlers use phone-sized viewports (mobile-first indexing).
 * Sending them to /app would make Google index a private, noindex app screen in
 * place of the homepage, so they always get the public page.
 */
export const opensPhoneApp = () =>
  isPhoneViewport() && new URLSearchParams(window.location.search).get('site') !== 'web' && !isCrawler();
