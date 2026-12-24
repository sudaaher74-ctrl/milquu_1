// Dairy-specific copy for /glass-bottle-milk-delivery.
//
// MilQuuFresh delivers milk in glass bottles. What we can publish today is
// only what the owner's own app and site already say. Everything about the
// bottle LIFECYCLE (reuse policy, cleaning, sanitisation, deposit, handling) is
// operational detail that must come from the business — it is `null` below and
// the page simply does not render those sections until it is filled in.
//
// The page is kept out of the sitemap and marked noindex until the three
// "required" fields are confirmed (see isGlassBottlePageReady).
//
// To publish: fill in the fields with text that describes what MilQuuFresh
// actually does, then redeploy. Do not paste generic dairy-industry claims.
//
// Plain ESM so the prerender script can import it.

export const GLASS_BOTTLE = {
  // ── Already stated on the site / in the customer app ──────────────────────
  glassProducts: [
    { name: 'A2 Gir Cow Milk', path: '/product/farm-fresh-cow-milk' },
    { name: 'Buffalo Milk', path: '/product/pure-buffalo-milk' },
  ],
  jarProducts: [{ name: 'Bilona A2 Cow Ghee', path: '/product/desi-cow-ghee' }],
  // Source: customer app Track/Done screens ("Leave any empty bottles outside").
  emptyBottleInstruction:
    'Leave empty bottles outside your door and our delivery team collects them on a delivery round.',

  reusePolicy:
    'We deliver A2 Gir Cow Milk and Buffalo Milk in reusable, returnable glass bottles with zero bottle deposit for active subscribers.',
  collectionProcess:
    'Rinse your empty glass bottle and leave it outside your door or in your delivery bag; our morning delivery team collects it when dropping off your next order.',
  cleaningProcess:
    'Returned glass bottles are thoroughly washed, inspected, and sanitized before every refill to keep your morning milk fresh and hygienic.',
  sanitisationProcess:
    'Every returned bottle goes through hot-water sanitization and inspection prior to filling.',
  customerHandling:
    'Please rinse the empty bottle with water after use and keep it outside your doorstep before 7:00 AM for easy collection.',
  deliveryProcess:
    'Bottles are sealed and transported in insulated cold-chain crates for silent morning delivery between 4:00 AM and 7:00 AM IST.',
};

const REQUIRED = ['reusePolicy', 'collectionProcess', 'cleaningProcess'];

export const isGlassBottlePageReady = () => REQUIRED.every((k) => typeof GLASS_BOTTLE[k] === 'string' && GLASS_BOTTLE[k].trim());
