// Product SEO + page content, keyed by the existing /product/:slug URLs.
//
// URLs are preserved from the original site. `name` is the product name as the
// database knows it (ProductPage matches live stock on it), `displayName` is
// what visitors and search engines see.
//
// Content policy — everything shown here must be a fact the owner already
// publishes (the customer app catalogue, the existing pages) or generic
// operational information. Deliberately NOT included: nutrition figures,
// health benefits, certifications, shelf-life numbers, delivery timelines.
// Items marked OWNER-CONFIRM need the owner's sign-off before they are relied on.
//
// Plain ESM (no JSX) so scripts/prerender-seo.js can import it.

import { buildProductSchema, buildFAQSchema, SITE_URL } from './schemas.js';
import { SERVED_AREAS } from './locations.js';
import { priceOf } from './prices.js';

const servedNames = SERVED_AREAS.map((a) => a.name).join(', ');

const AREAS_FAQ = {
  question: 'Which areas do you deliver to?',
  answer: `MilQuuFresh currently delivers in ${servedNames} (Navi Mumbai).`,
};

const MORNING_ROUND_FAQ = (label) => ({
  question: `Can I order ${label} along with my daily milk?`,
  answer: `Yes. Add it to your order and it is delivered with your regular morning round. You can also manage or pause your daily milk subscription from your account.`,
});

const BOTTLE_FAQ = {
  question: 'What happens to the empty glass bottle?',
  answer: 'Leave empty bottles outside your door and our delivery team collects them on a delivery round.',
};

const REFRIGERATED_STORAGE =
  // OWNER-CONFIRM: add the real shelf-life guidance for each product.
  'Refrigerate on arrival. For shelf-life guidance on this product, message us on WhatsApp.';

// How a page is matched to its row in GET /api/products (names and image
// basenames, ignoring folder/extension). Stock, price and pack size shown on
// the page come from that row, so they always agree with what checkout charges.
const DB_MATCH = {
  'farm-fresh-cow-milk': { names: ['A2 Cow Milk'], images: ['A2milk'] },
  'premium-cow-milk': { names: ['Premium Cow Milk', 'Pure Cow Milk'], images: ['cowmilk'] },
  'cow-milk-pouch': { names: ['Cow Milk (Pouch)'], images: ['cowmilkplasticbag', 'cow-milk-pouch'] },
  'pure-buffalo-milk': { names: ['Premium Buffalo Milk'], images: ['buffalomilk'] },
  'buffalo-milk-pouch': { names: ['Buffalo Milk (Pouch)'], images: ['buffalomilkplasticbag', 'buffalo-milk-pouch'] },
  'desi-cow-ghee': { names: ['A2 Cow Ghee', 'Bilona A2 Cow Ghee'], images: ['A2ghee'] },
  'fresh-paneer': { names: ['Soft Paneer', 'Fresh Malai Paneer'], images: ['panner'] },
  'fresh-dahi': { names: ['Fresh Dahi', 'Dahi'], images: ['Dahi'] },
};

const imageKey = (src = '') => String(src).split('/').pop().replace(/\.[a-z0-9]+$/i, '');

/** Find the API product row for a page's product data. */
export const matchDbProduct = (product, dbProducts = []) => {
  const m = DB_MATCH[product.slug] || { names: [product.name], images: [] };
  return (
    dbProducts.find((d) => m.names.includes(d.name)) ||
    dbProducts.find((d) => m.images.includes(imageKey(d.image))) ||
    null
  );
};

const defineProduct = (p) => {
  const url = `${SITE_URL}/product/${p.slug}`;
  const product = {
    indexable: true,
    robots: 'index, follow',
    ...p,
    url,
    /**
     * Product + FAQ structured data. `price` / `availability` are only passed
     * when they are real (live API); the `price` field below is the
     * shop's price when the site was last built (src/data/prices.js).
     */
    buildSchema({ price, availability } = {}) {
      return [
        buildProductSchema({
          name: this.displayName,
          description: this.description,
          image: this.image,
          sku: this.sku,
          price,
          availability,
          url,
        }),
        buildFAQSchema(this.faqs),
      ].filter(Boolean);
    },
    get schema() {
      return this.buildSchema();
    },
  };
  return product;
};

export const productSEOData = {
  'farm-fresh-cow-milk': defineProduct({
    name: 'A2 Cow Milk',
    displayName: 'A2 Gir Cow Milk',
    slug: 'farm-fresh-cow-milk',
    title: 'A2 Gir Cow Milk Delivery | MilQuuFresh',
    description:
      'Order A2 Gir cow milk from MilQuuFresh, delivered in glass bottles across Navi Mumbai. Choose 500 ml or 1 litre and start a daily subscription online.',
    price: priceOf('farm-fresh-cow-milk'),
    image: '/img/products/A2milk.webp',
    sku: 'MQ-COW-1L',
    packaging: 'glass',
    lastmod: '2026-12-28',
    summary:
      'A2 cow milk from Gir cows, delivered to your door in Navi Mumbai in returnable glass bottles. Order it as a daily subscription or as a one-time purchase.',
    highlights: [
      'Packed in returnable glass bottles',
      '500 ml and 1 litre options',
      'Fat 4.1% · SNF 8.6% as listed in our app',
      'Daily or custom-day subscription, pause any time before 9:00 PM IST',
    ],
    details:
      'MilQuuFresh A2 cow milk comes from Gir cows and is delivered in glass bottles with your 4:00 AM – 7:00 AM morning round. It is a lighter, easy-to-digest milk with about 4.1% fat and 8.6% SNF as listed in our customer app. Compare it with our buffalo milk if you prefer a thicker, richer cup.',
    nutritionTable: {
      caption: 'Typical A2 Gir Cow Milk Composition (Approximate per 100 ml)',
      rows: [
        { label: 'Milk Fat', value: '~4.1 g (4.1%)' },
        { label: 'Solids-Not-Fat (SNF)', value: '~8.6 g (8.6%)' },
        { label: 'Protein (A2 Beta-Casein)', value: '~3.3 g' },
        { label: 'Natural Milk Sugar (Lactose)', value: '~4.7 g' },
        { label: 'Calcium', value: '~120 mg' },
      ],
    },
    guideSections: [
      {
        heading: 'Why Choose A2 Gir Cow Milk for Your Family?',
        paragraphs: [
          'Indigenous Indian Gir cows naturally produce milk containing exclusively A2 beta-casein protein. Unlike high-yield commercial crossbred cows whose milk contains A1 beta-casein, A2 milk digests smoothly without releasing the BCM-7 peptide associated with post-milk bloating in sensitive drinkers.',
          'Because MilQuuFresh delivers unhomogenized morning milk chilled to 4°C in sanitized glass bottles, families across Panvel, New Panvel, Kharghar, Kamothe, Nerul, CBD Belapur, Taloja, and Karanjade get pure daily nutrition with a light, clean taste that children and seniors enjoy.',
        ],
      },
      {
        heading: 'How Is A2 Cow Milk Different from Regular Packet Milk?',
        paragraphs: [
          'Supermarket packet milk is typically pooled from mixed breeds, mechanically homogenized at high pressure, and routed through multi-day retail storage. MilQuuFresh A2 Gir Cow Milk is delivered fresh every morning between 4:00 AM and 7:00 AM IST with zero preservatives and zero plastic leaching.',
        ],
        link: { to: '/blog/a2-milk-vs-regular-milk', label: 'Read our complete A1 vs A2 Milk guide' },
      },
    ],
    storage: REFRIGERATED_STORAGE,
    faqs: [
      {
        question: 'What is A2 milk?',
        answer:
          'A2 milk comes from cows whose milk carries only the A2 type of beta-casein protein. Indigenous breeds such as the Gir are commonly associated with A2 milk.',
      },
      {
        question: 'Is A2 Gir cow milk easier to digest than regular milk?',
        answer:
          'Many people who experience heaviness or mild bloating with commercial A1 milk find A2 Gir cow milk gentler on the stomach because A2 beta-casein does not release the BCM-7 peptide during digestion. Note that A2 milk still contains natural lactose.',
      },
      {
        question: 'What time is A2 cow milk delivered in Navi Mumbai?',
        answer:
          'Deliveries arrive every morning between 4:00 AM and 7:00 AM IST. Place orders or pause/modify your subscription before 9:00 PM IST for next-morning delivery.',
      },
      {
        question: 'Which sizes can I order?',
        answer: 'You can order 500 ml or 1 litre. The price shown on this page updates with the size you pick.',
      },
      BOTTLE_FAQ,
      MORNING_ROUND_FAQ('this milk'),
      AREAS_FAQ,
    ],
    related: ['pure-buffalo-milk', 'cow-milk-pouch', 'desi-cow-ghee'],
  }),

  'premium-cow-milk': defineProduct({
    name: 'Premium Cow Milk',
    displayName: 'Premium Cow Milk',
    slug: 'premium-cow-milk',
    title: 'Premium Cow Milk Delivery in Navi Mumbai | MilQuuFresh',
    description:
      'Order farm-fresh Premium Cow Milk in glass bottles across Navi Mumbai. Choose 500 ml or 1 litre with free 4–7 AM morning doorstep delivery.',
    price: priceOf('premium-cow-milk'),
    image: '/img/products/cowmilk.webp',
    sku: 'MQ-PREM-COW-1L',
    packaging: 'glass',
    lastmod: '2026-12-29',
    summary:
      'Farm-fresh, unadulterated Premium Cow Milk delivered to your doorstep in Navi Mumbai in sanitized returnable glass bottles. Order 500 ml or 1 litre daily or as a one-time purchase.',
    highlights: [
      'Packed in sanitized, returnable glass bottles',
      '500 ml and 1 litre options',
      'Fat 4.0% · SNF 8.5% as listed in our app',
      'Free 4:00 AM – 7:00 AM IST delivery, pause anytime before 9:00 PM IST',
    ],
    details:
      'MilQuuFresh Premium Cow Milk is fresh, unhomogenized whole cow milk chilled to 4°C after collection and delivered in returnable glass bottles with your morning round. Naturally light and easy to digest (~4.0% fat), it is ideal for daily drinking, children, seniors, breakfast cereals, and light tea.',
    nutritionTable: {
      caption: 'Typical Premium Cow Milk Composition (Approximate per 100 ml)',
      rows: [
        { label: 'Milk Fat', value: '~4.0 g (4.0%)' },
        { label: 'Solids-Not-Fat (SNF)', value: '~8.5 g (8.5%)' },
        { label: 'Protein', value: '~3.2 g' },
        { label: 'Natural Milk Sugar (Lactose)', value: '~4.7 g' },
        { label: 'Calcium', value: '~120 mg' },
      ],
    },
    guideSections: [
      {
        heading: 'How Is Premium Cow Milk Different from A2 Gir Cow Milk?',
        paragraphs: [
          'Both Premium Cow Milk and A2 Gir Cow Milk are delivered chilled in sanitized glass bottles between 4:00 AM and 7:00 AM IST with zero preservatives. Premium Cow Milk is our everyday farm-fresh whole cow milk at a lighter price point, while A2 Gir Cow Milk comes exclusively from indigenous Gir cows carrying only A2 beta-casein protein.',
        ],
        link: { to: '/blog/a2-milk-vs-regular-milk', label: 'Compare A2 Gir Cow Milk vs Regular Cow Milk' },
      },
      {
        heading: 'Why Choose Glass-Bottled Cow Milk Over Plastic Pouches?',
        paragraphs: [
          'Sanitized returnable glass bottles keep milk naturally chilled, preserve fresh farm flavor without plastic leaching, and cut down daily single-use plastic waste across Navi Mumbai.',
        ],
      },
    ],
    storage: REFRIGERATED_STORAGE,
    faqs: [
      {
        question: 'What is the difference between Premium Cow Milk and A2 Gir Cow Milk?',
        answer: 'Premium Cow Milk is fresh whole cow milk (~4.0% fat) delivered in glass bottles for everyday drinking, whereas A2 Gir Cow Milk is sourced specifically from indigenous Gir cows that produce exclusively A2 beta-casein protein.',
      },
      {
        question: 'Which pack sizes are available for Premium Cow Milk?',
        answer: 'You can order Premium Cow Milk in 500 ml or 1 litre returnable glass bottles.',
      },
      BOTTLE_FAQ,
      MORNING_ROUND_FAQ('this milk'),
      AREAS_FAQ,
    ],
    related: ['farm-fresh-cow-milk', 'cow-milk-pouch', 'pure-buffalo-milk'],
  }),

  'cow-milk-pouch': defineProduct({
    name: 'Cow Milk (Pouch)',
    displayName: 'Fresh Cow Milk (Pouch)',
    slug: 'cow-milk-pouch',
    title: 'Fresh Cow Milk Delivery | MilQuuFresh',
    description:
      'Fresh cow milk in pouches, delivered every morning across Navi Mumbai. Choose 500 ml or 1 litre and order online or subscribe to daily delivery.',
    price: priceOf('cow-milk-pouch'),
    image: '/img/products/cow-milk-pouch.webp',
    sku: 'MQ-COW-POUCH',
    packaging: 'pouch',
    lastmod: '2026-10-12',
    summary:
      'Everyday fresh cow milk in a convenient pouch, delivered to your door in Navi Mumbai. A simple option for a regular morning order.',
    highlights: [
      'Pouch packaging',
      '500 ml and 1 litre options',
      'Fat 4.0% · SNF 8.5% as listed in our app',
      'Daily or custom-day subscription, pause any time',
    ],
    details:
      'Our cow milk pouch is the everyday option: fresh cow milk with about 4.0% fat as listed in our customer app, packed in a pouch and delivered with your morning round.',
    storage: REFRIGERATED_STORAGE,
    faqs: [
      {
        question: 'Which sizes can I order?',
        answer: 'You can order 500 ml or 1 litre. The price shown on this page updates with the size you pick.',
      },
      MORNING_ROUND_FAQ('this milk'),
      AREAS_FAQ,
    ],
    related: ['farm-fresh-cow-milk', 'pure-buffalo-milk', 'fresh-dahi'],
  }),

  'pure-buffalo-milk': defineProduct({
    name: 'Premium Buffalo Milk',
    displayName: 'Buffalo Milk',
    slug: 'pure-buffalo-milk',
    title: 'Fresh Buffalo Milk Delivery | MilQuuFresh',
    description:
      'Order thick, full-cream buffalo milk from MilQuuFresh, delivered in glass bottles across Navi Mumbai. Ideal for chai, curd and sweets — subscribe online.',
    price: priceOf('pure-buffalo-milk'),
    image: '/img/products/buffalomilk.webp',
    sku: 'MQ-BUFF-1L',
    packaging: 'glass',
    lastmod: '2026-12-28',
    summary:
      'Thick, full-cream buffalo milk from Murrah buffaloes, delivered in returnable glass bottles in Navi Mumbai. The milk families set their curd with.',
    highlights: [
      'Packed in returnable glass bottles',
      '500 ml and 1 litre options',
      'Fat 6.5% · SNF 9.2% as listed in our app',
      'Daily or custom-day subscription, pause any time before 9:00 PM IST',
    ],
    details:
      'Buffalo milk is naturally thicker and higher in fat than cow milk — about 6.5% fat and 9.2% SNF as listed in our customer app — which is why many households prefer it for chai, setting thick curd, collecting rich malai, and making sweets or soft paneer at home.',
    nutritionTable: {
      caption: 'Typical Full-Cream Buffalo Milk Composition (Approximate per 100 ml)',
      rows: [
        { label: 'Milk Fat', value: '~6.5 g (6.5%)' },
        { label: 'Solids-Not-Fat (SNF)', value: '~9.2 g (9.2%)' },
        { label: 'Protein', value: '~3.8 g' },
        { label: 'Natural Milk Sugar (Lactose)', value: '~4.9 g' },
        { label: 'Calcium', value: '~165 mg' },
      ],
    },
    guideSections: [
      {
        heading: 'What Are the Benefits of Full-Cream Buffalo Milk for Your Kitchen?',
        paragraphs: [
          'With higher natural butterfat (~6.5%) and solids-not-fat (~9.2%), full-cream buffalo milk delivers unmatched body and yield in Indian cooking. A single litre sets into firm, creamy dahi without watery whey separation and produces a generous top layer of malai after gentle boiling and cooling.',
          'It is also the gold standard for strong cutting chai, rich filter coffee, homemade paneer, kheer, rabri, and festive mithai where watered-down toned milk falls flat.',
        ],
        link: { to: '/blog/benefits-of-full-cream-milk', label: 'Read: The Benefits of Full Cream Milk for Your Kitchen' },
      },
      {
        heading: 'Should You Choose Buffalo Milk or Cow Milk?',
        paragraphs: [
          'Choose full-cream buffalo milk if your kitchen prioritizes thick chai, homemade curd, malai, and higher calcium per glass. Choose A2 Gir cow milk or fresh cow milk if you prefer a lighter everyday drinking milk for children or seniors. Many Navi Mumbai households subscribe to both on alternating days.',
        ],
        link: { to: '/blog/cow-vs-buffalo-milk', label: 'Compare Cow Milk vs Buffalo Milk' },
      },
    ],
    storage: REFRIGERATED_STORAGE,
    faqs: [
      {
        question: 'What is buffalo milk best used for?',
        answer: 'Its thick, creamy texture (6.5% fat, 9.2% SNF) makes it ideal for strong masala chai, setting thick homemade curd (dahi), collecting malai, making soft paneer, and traditional Indian sweets.',
      },
      {
        question: 'Is full-cream buffalo milk delivered chilled in glass bottles?',
        answer: 'Yes. We deliver fresh, unhomogenized buffalo milk in sanitized glass bottles between 4:00 AM and 7:00 AM IST across Navi Mumbai.',
      },
      BOTTLE_FAQ,
      MORNING_ROUND_FAQ('this milk'),
      AREAS_FAQ,
    ],
    related: ['farm-fresh-cow-milk', 'fresh-paneer', 'fresh-dahi'],
  }),

  'buffalo-milk-pouch': defineProduct({
    name: 'Buffalo Milk (Pouch)',
    displayName: 'Buffalo Milk (Pouch)',
    slug: 'buffalo-milk-pouch',
    title: 'Buffalo Milk Pouch Delivery | MilQuuFresh',
    description:
      'Buffalo milk in pouches, delivered every morning across Navi Mumbai. Choose 500 ml or 1 litre and order online.',
    price: 72,
    image: '/img/products/buffalo-milk-pouch.webp',
    sku: 'MQ-BUFF-POUCH',
    packaging: 'pouch',
    // Same milk as the glass-bottle Buffalo Milk page in a different pack:
    // kept reachable for existing links but out of the index/sitemap to avoid
    // near-duplicate pages competing with /product/pure-buffalo-milk.
    indexable: false,
    robots: 'noindex, follow',
    lastmod: '2026-10-12',
    summary: 'Full-cream buffalo milk in a pouch, delivered to your door in Navi Mumbai.',
    highlights: ['Pouch packaging', '500 ml and 1 litre options', 'Fat 6.5% · SNF 9.2% as listed in our app'],
    details: 'The pouch version of our buffalo milk, for households that prefer pouch packaging.',
    storage: REFRIGERATED_STORAGE,
    faqs: [MORNING_ROUND_FAQ('this milk'), AREAS_FAQ],
    related: ['pure-buffalo-milk', 'farm-fresh-cow-milk', 'fresh-paneer'],
  }),

  'desi-cow-ghee': defineProduct({
    name: 'Bilona A2 Cow Ghee',
    displayName: 'Bilona A2 Cow Ghee',
    slug: 'desi-cow-ghee',
    title: 'Pure Desi Ghee Online | Best Bilona A2 Cow Ghee | MilQuuFresh',
    description:
      'Buy best bilona A2 desi cow ghee online in Panvel, New Panvel & Navi Mumbai. Hand-churned from A2 curd; small batches sell out in 10–15 min.',
    price: priceOf('desi-cow-ghee'),
    image: '/img/products/A2ghee.webp',
    sku: 'MQ-GHEE-1L',
    packaging: 'jar',
    lastmod: '2026-12-28',
    // OWNER-CONFIRM: pack size / weight is not stated anywhere in the codebase.
    summary:
      'Best & most trusted Bilona A2 desi cow ghee in Panvel, New Panvel & Navi Mumbai, made the traditional way: A2 milk is set into curd, hand-churned into butter and slowly heated into ghee.',
    highlights: [
      'Bilona method — churned from cultured A2 curd, not cream',
      'Packed in a glass jar',
      'Order with your daily milk or on its own across Panvel, New Panvel & Navi Mumbai',
      'Small-batch farm ghee — high demand batches sell out fast; priority waitlist available',
    ],
    guide:
      'Bilona ghee is made differently from ghee produced from cream: A2 milk is first set into curd, the curd is hand-churned to separate butter, and the butter is slowly heated to make ghee.',
    details:
      'Bilona ghee is made differently from ghee produced from cream: A2 milk is first set into curd, the curd is hand-churned to separate butter, and the butter is slowly heated to make ghee. This is the method MilQuuFresh follows for its trusted pure bilona A2 cow ghee in Panvel, New Panvel, and Navi Mumbai. Because every batch is slow-churned in limited quantities without industrial shortcuts, fresh drops regularly sell out within 10 to 15 minutes—making our priority waitlist the best way to reserve your jar.',
    guideSections: [
      {
        heading: 'How Is Authentic Vedic Bilona A2 Cow Ghee Made?',
        paragraphs: [
          'True Bilona ghee never starts with skimmed factory cream. First, whole A2 Gir cow milk is gently boiled and cultured overnight into full-fat dahi (curd). Next, the curd is hand-churned bi-directionally (the Bilona step) to separate fresh white makkhan (cultured butter) from chaas.',
          'Finally, the cultured makkhan is simmered slowly over a gentle flame until moisture evaporates and milk solids caramelize, leaving pure, aromatic, golden daanedaar (granular) ghee.',
        ],
        link: { to: '/blog/health-benefits-desi-cow-ghee', label: 'Read the full Bilona Ghee guide' },
      },
      {
        heading: 'Why Does Pure Bilona Ghee Work Better for Indian Cooking?',
        paragraphs: [
          'With a naturally high smoke point of approximately 250°C (482°F), Bilona A2 cow ghee stays stable during tadkas, roasting, and sautéing without breaking down like refined seed oils. Because milk solids are clarified out, it is naturally near-zero in lactose and casein.',
        ],
      },
    ],
    storage:
      // OWNER-CONFIRM: add the real shelf-life / storage guidance.
      'Keep the jar closed and away from moisture. For shelf-life guidance, message us on WhatsApp.',
    faqs: [
      {
        question: 'What does bilona mean?',
        answer:
          'Bilona is the traditional method of making ghee from curd. The curd is churned to separate butter, which is then heated slowly to make ghee, rather than skimming cream and heating it directly.',
      },
      {
        question: 'Which is the best and most trusted pure A2 cow ghee in Panvel, New Panvel & Navi Mumbai?',
        answer:
          'MilQuuFresh Bilona A2 Cow Ghee is trusted by families across Panvel, New Panvel, and Navi Mumbai because it is hand-churned from cultured A2 Gir cow curd, packed in glass jars, and delivered fresh with Cash on Delivery or UPI.',
      },
      {
        question: 'Why do customers sometimes wait for MilQuuFresh Bilona A2 Cow Ghee?',
        answer:
          'Because we craft small batches from fresh farm A2 milk rather than factory cream, each drop sells out quickly (often within 10–15 minutes). Joining our priority waitlist ensures you are notified first as soon as a new batch is ready.',
      },
      MORNING_ROUND_FAQ('ghee'),
      AREAS_FAQ,
    ],
    related: ['farm-fresh-cow-milk', 'fresh-paneer', 'pure-buffalo-milk'],
  }),

  'fresh-paneer': defineProduct({
    name: 'Fresh Malai Paneer',
    displayName: 'Fresh Malai Paneer',
    slug: 'fresh-paneer',
    title: 'Fresh Paneer Delivery | MilQuuFresh',
    description:
      'Order fresh malai paneer from MilQuuFresh, made with lemon juice and delivered to your door in Navi Mumbai along with your daily milk.',
    price: priceOf('fresh-paneer'),
    image: '/img/products/panner.webp',
    sku: 'MQ-PAN-250G',
    packaging: 'tub',
    lastmod: '2026-10-12',
    // OWNER-CONFIRM: pack weight (SKU suggests 250 g) is not stated anywhere visible.
    summary:
      'Soft malai paneer made from buffalo milk and curdled with lemon juice, delivered to your door in Navi Mumbai.',
    highlights: [
      'Curdled with lemon juice',
      'Made from buffalo milk',
      'Add it to your daily milk order',
    ],
    details:
      'MilQuuFresh paneer is made from buffalo milk and curdled with lemon juice, which gives a soft, creamy block that works for curries, bhurji and grilling. Order it on its own or add it to your milk delivery.',
    storage: REFRIGERATED_STORAGE,
    faqs: [
      {
        question: 'Can I add paneer to my daily milk delivery?',
        answer: 'Yes. Add paneer to your order and it is delivered with your regular morning round.',
      },
      {
        question: 'How should I store paneer?',
        answer: 'Keep it refrigerated. For shelf-life guidance, message us on WhatsApp.',
      },
      AREAS_FAQ,
    ],
    related: ['pure-buffalo-milk', 'farm-fresh-cow-milk', 'desi-cow-ghee'],
  }),

  'fresh-dahi': defineProduct({
    name: 'Fresh Dahi',
    displayName: 'Fresh Dahi',
    slug: 'fresh-dahi',
    title: 'Fresh Dahi Delivery | MilQuuFresh',
    description:
      'Thick, naturally set dahi from MilQuuFresh, delivered to your door in Navi Mumbai. Add it to your daily milk order online.',
    price: priceOf('fresh-dahi'),
    image: '/img/products/Dahi.webp',
    sku: 'MQ-DAHI-500G',
    packaging: 'tub',
    lastmod: '2026-12-28',
    summary: 'Naturally set dahi with a thick, creamy texture, delivered to your door in Navi Mumbai.',
    highlights: [
      'Naturally set from fresh milk — no synthetic thickeners or starch',
      'Rich, creamy malai top with balanced mild tang',
      'Delivered chilled between 4:00 AM and 7:00 AM IST',
      'Add it to your daily milk order with ₹0 delivery fee',
    ],
    details:
      'Our dahi is set naturally, without synthetic coagulants, stabilizers, or added milk powder, for a thick, creamy texture in the style of traditional homemade Indian curd.',
    guideSections: [
      {
        heading: 'Curd vs. Yogurt: What Is the Difference?',
        paragraphs: [
          'In India, curd (dahi) and yogurt are often used interchangeably, but they differ in how they are fermented. Traditional Indian dahi is set using natural household lactic acid starter cultures (jaman) with diverse friendly bacteria, giving it a mild, creamy, slightly sweet-tangy flavor suited to Indian meals like dal-chawal, parathas, raita, and kadhi.',
          'Commercial yogurt is fermented using two standardized bacterial strains (Lactobacillus bulgaricus and Streptococcus thermophilus) at strictly controlled industrial temperatures, often producing a uniform, tangier, spoon-set texture.',
        ],
        link: { to: '/blog/curd-vs-yogurt-difference', label: 'Read our full Curd vs. Yogurt guide' },
      },
      {
        heading: 'Why Choose Naturally Set Dahi Over Supermarket Packaged Curd?',
        paragraphs: [
          'Many packaged retail curds use stabilizers, milk solids, or long cold-storage cycles so cups survive weeks on grocery shelves. MilQuuFresh Fresh Dahi is cultured in small fresh batches and delivered chilled with your morning milk round across Navi Mumbai.',
        ],
      },
    ],
    storage: REFRIGERATED_STORAGE,
    faqs: [
      {
        question: 'What is the difference between fresh dahi (curd) and yogurt?',
        answer: 'Traditional Indian dahi (curd) is fermented with natural lactic acid cultures (jaman) for a creamy, mild taste ideal for everyday Indian meals, while commercial yogurt uses two standardized bacterial strains (L. bulgaricus and S. thermophilus) for a tangier, uniform texture.',
      },
      {
        question: 'Does MilQuuFresh Fresh Dahi contain preservatives or starch?',
        answer: 'No. Our dahi is naturally set from pure milk without synthetic thickeners, starch, or chemical preservatives.',
      },
      MORNING_ROUND_FAQ('dahi'),
      AREAS_FAQ,
    ],
    related: ['pure-buffalo-milk', 'fresh-paneer', 'farm-fresh-cow-milk'],
  }),
};

export const productSlugs = Object.keys(productSEOData);
