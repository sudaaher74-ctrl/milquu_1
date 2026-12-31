// Cache-busting version for static product and banner images in /img/
// Bump this when replacing existing photos so browsers bypass
// the 24-hour HTTP disk cache immediately.
export const PRODUCT_IMG_VERSION = '20261231b';

export const versionedImg = (url) => {
  if (!url || typeof url !== 'string') return url;
  if (!url.startsWith('/img/products/') && !url.startsWith('/img/banners/') && !url.startsWith('/img/custom/')) return url;
  return url.includes('?') ? `${url}&v=${PRODUCT_IMG_VERSION}` : `${url}?v=${PRODUCT_IMG_VERSION}`;
};
