// Cache-busting version for static product images in /img/products/
// Bump this when replacing existing product photos so browsers bypass
// the 24-hour HTTP disk cache immediately.
export const PRODUCT_IMG_VERSION = '20261226b';

export const versionedImg = (url) => {
  if (!url || typeof url !== 'string') return url;
  if (!url.startsWith('/img/products/')) return url;
  return url.includes('?') ? `${url}&v=${PRODUCT_IMG_VERSION}` : `${url}?v=${PRODUCT_IMG_VERSION}`;
};
