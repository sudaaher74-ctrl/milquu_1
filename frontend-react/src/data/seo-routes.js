// Central SEO registry — the single source of truth for every public page's
// metadata. It feeds:
//   * <SEOHead path="…" />            (runtime head tags via react-helmet-async)
//   * scripts/generate-sitemap.js     (sitemap.xml)
//   * scripts/prerender-seo.js        (per-route static HTML with head tags in
//                                      the initial response — no JS required)
//   * tests/seo/*                      (automated SEO quality checks)
//
// Plain ESM (no JSX) so the Node scripts can import it.
//
// `lastmod` must reflect the last MEANINGFUL content change of the page — bump
// it by hand (or via the post's `modified` field) when you change what the page
// says. Never set it to the build time.

import {
  SITE_URL,
  DEFAULT_OG_IMAGE,
  OrganizationSchema,
  WebSiteSchema,
  LocalBusinessSchema,
  buildBreadcrumbSchema,
  buildArticleSchema,
  buildFAQSchema,
  buildAreaServiceSchema,
  commonFAQs,
  absoluteUrl,
} from './schemas.js';
import { productSEOData } from './products-seo.js';
import { allBlogPosts } from './blog-posts.js';
import { LOCATION_PAGES, SERVED_AREAS, AREAS_WITHOUT_PAGE, areaBySlug } from './locations.js';
import { perLitre, packPrice, isInStock, A2, COW, GHEE } from './prices.js';
import { isGlassBottlePageReady } from './glass-bottle.js';

/**
 * Route prefixes that must never be indexed: dashboards, auth, carts, the
 * logged-in mobile app. They are served the noindex app shell AND get an
 * `X-Robots-Tag: noindex` header (vercel.json). They are deliberately NOT
 * disallowed in robots.txt, so Google can crawl them and see the noindex.
 * (Admin/delivery/chatbot are additionally behind authentication; robots.txt
 * only trims crawl noise there — it is not the security control.)
 */
export const PRIVATE_PREFIXES = [
  '/admin',
  '/delivery',
  '/chatbot',
  '/app',
  '/login',
  '/register',
  '/account',
  '/cart',
  '/offline',
];

export const isPrivatePath = (p) =>
  PRIVATE_PREFIXES.some((prefix) => p === prefix || p.startsWith(`${prefix}/`));

const canonicalFor = (path) => (path === '/' ? `${SITE_URL}/` : `${SITE_URL}${path}`);

const link = (href, text) => ({ href, text });

const productLinks = Object.values(productSEOData)
  .filter((p) => p.indexable)
  .map((p) => link(`/product/${p.slug}`, p.displayName));

const areaLinks = LOCATION_PAGES.map((p) => link(p.path, `Milk delivery in ${areaBySlug(p.areaSlug).name}`));

const base = (e) => ({
  ogType: 'website',
  ogImage: DEFAULT_OG_IMAGE,
  robots: 'index, follow',
  indexable: true,
  inSitemap: true,
  schema: [],
  links: [],
  ...e,
  canonical: canonicalFor(e.path),
});

// ── Static marketing / content pages ────────────────────────────────────────
const staticEntries = () => [
  base({
    path: '/',
    type: 'home',
    title: 'Fresh Milk Delivery in Navi Mumbai | MilQuuFresh',
    description:
      'Discover fresh cow milk, A2 Gir cow milk, buffalo milk, desi ghee and paneer from MilQuuFresh. Check delivery availability and order online.',
    h1: 'Fresh Milk Delivery in Navi Mumbai',
    summary:
      'MilQuuFresh delivers fresh cow milk, A2 Gir cow milk, buffalo milk, desi ghee and paneer to homes in Navi Mumbai.',
    lastmod: '2026-12-28',
    source: 'src/pages/Home.jsx',
    schema: [
      OrganizationSchema,
      WebSiteSchema,
      LocalBusinessSchema,
      buildBreadcrumbSchema([{ name: 'Home', url: '/' }]),
      buildFAQSchema(commonFAQs),
    ],
    links: [
      ...productLinks,
      link('/milk-delivery-navi-mumbai', 'Delivery areas in Navi Mumbai'),
      link('/subscribe', 'Daily milk subscription'),
      link('/glass-bottle-milk-delivery', 'Glass bottle milk delivery'),
      link('/corporate-milk-delivery-navi-mumbai', 'Corporate milk delivery in Navi Mumbai'),
      link('/office-tea-coffee-milk-supplier-navi-mumbai', 'Office pantry milk supplier'),
      link('/milk-delivery-timings-and-subscription-guide', 'Delivery timings & subscription guide'),
      link('/blog', 'Dairy blog'),
    ],
  }),
  base({
    path: '/corporate-milk-delivery-navi-mumbai',
    type: 'page',
    title: 'Corporate Milk Delivery in Navi Mumbai | MilQuuFresh',
    description:
      'Bulk farm-fresh cow & buffalo milk for corporate offices & IT parks in CBD Belapur, Vashi, Airoli, Kharghar & Nerul. Join our waitlist.',
    h1: 'Corporate Milk Delivery in Navi Mumbai',
    summary:
      'Morning bulk milk supply with Cash on Delivery (COD) and UPI for offices across Navi Mumbai and Mumbai.',
    lastmod: '2026-12-28',
    source: 'src/pages/CorporateMilkDelivery.jsx',
    schema: [
      LocalBusinessSchema,
      buildBreadcrumbSchema([
        { name: 'Home', url: '/' },
        { name: 'Corporate Milk Delivery', url: '/corporate-milk-delivery-navi-mumbai' },
      ]),
      buildFAQSchema([
        {
          question: 'How does corporate milk delivery work in Navi Mumbai?',
          answer: 'MilQuuFresh delivers farm-fresh cow and buffalo milk every morning between 4:00 AM and 7:00 AM IST to offices across Navi Mumbai with Cash on Delivery (COD) and instant UPI.',
        },
        {
          question: 'Why is there a waitlist for corporate milk supply?',
          answer: 'Because our fresh morning farm batches are limited and sell out rapidly, joining the corporate waitlist reserves your office daily allocation as soon as route capacity opens.',
        },
      ]),
    ],
    links: [
      link('/', 'Home'),
      link('/milk-delivery-navi-mumbai', 'Delivery areas in Navi Mumbai'),
      link('/subscribe', 'Daily milk subscription'),
    ],
  }),
  base({
    path: '/office-tea-coffee-milk-supplier-navi-mumbai',
    type: 'page',
    title: 'Office Tea & Coffee Milk Supplier in Navi Mumbai | MilQuuFresh',
    description:
      'Daily 6 AM cow & buffalo milk delivery for corporate offices, IT parks & coworking spaces in CBD Belapur, Vashi, Airoli & Kharghar with Cash on Delivery and UPI.',
    h1: 'Office Tea & Coffee Milk Supplier in Navi Mumbai',
    summary: 'B2B office pantry milk delivery across Navi Mumbai with Cash on Delivery and UPI.',
    lastmod: '2026-12-18',
    source: 'src/pages/seo/AiAndB2BGuides.jsx',
    schema: [
      buildBreadcrumbSchema([
        { name: 'Home', url: '/' },
        { name: 'Corporate Supply', url: '/corporate-milk-delivery-navi-mumbai' },
        { name: 'Office Milk Supplier', url: '/office-tea-coffee-milk-supplier-navi-mumbai' },
      ]),
      buildFAQSchema([
        {
          question: 'What payment methods are accepted for corporate office deliveries?',
          answer: 'We accept Cash on Delivery (COD) and instant UPI / QR payment right at the time of morning delivery.',
        },
      ]),
    ],
    links: [link('/', 'Home'), link('/corporate-milk-delivery-navi-mumbai', 'Corporate milk delivery')],
  }),
  base({
    path: '/bulk-milk-delivery-hotels-cafes-navi-mumbai',
    type: 'page',
    title: 'Bulk Milk Delivery for Hotels & Cafes Navi Mumbai | MilQuuFresh',
    description:
      'Wholesale pure buffalo milk, cow milk, malai paneer and dahi delivered early morning for cafes, bakeries and hotels in Navi Mumbai.',
    h1: 'Bulk Milk Delivery for Hotels, Cafes & Bakeries in Navi Mumbai',
    summary: 'HoReCa bulk dairy supply across Navi Mumbai.',
    lastmod: '2026-12-28',
    source: 'src/pages/seo/AiAndB2BGuides.jsx',
    schema: [
      LocalBusinessSchema,
      buildBreadcrumbSchema([
        { name: 'Home', url: '/' },
        { name: 'Bulk HoReCa Milk', url: '/bulk-milk-delivery-hotels-cafes-navi-mumbai' },
      ]),
      buildFAQSchema([
        {
          question: 'What dairy products can cafes and hotels order in bulk?',
          answer: 'MilQuuFresh supplies fresh cow milk, full-cream buffalo milk, soft malai paneer, and naturally set dahi every morning between 4:00 AM and 7:00 AM IST.',
        },
        {
          question: 'What payment options are available for HoReCa deliveries?',
          answer: 'We support Cash on Delivery (COD) and instant UPI payment at delivery with 0% GST on fresh milk and zero delivery charges.',
        },
      ]),
    ],
    links: [link('/', 'Home'), link('/corporate-milk-delivery-navi-mumbai', 'Corporate milk delivery')],
  }),
  base({
    path: '/a2-cow-milk-vs-regular-cow-milk-navi-mumbai',
    type: 'page',
    title: 'A2 Gir Cow Milk vs Regular Cow Milk: Complete Guide | MilQuuFresh',
    description:
      `Compare A2 Gir cow milk (${perLitre(A2)}) vs regular pure cow milk (${perLitre(COW)}) for digestion, nutrition, and morning delivery in Navi Mumbai.`,
    h1: 'A2 Gir Cow Milk vs Regular Cow Milk',
    summary: 'Nutritional and pricing comparison of A2 Gir cow milk vs regular cow milk in Navi Mumbai.',
    lastmod: '2026-12-18',
    source: 'src/pages/seo/AiAndB2BGuides.jsx',
    schema: [
      buildBreadcrumbSchema([
        { name: 'Home', url: '/' },
        { name: 'A2 vs Regular Cow Milk', url: '/a2-cow-milk-vs-regular-cow-milk-navi-mumbai' },
      ]),
      buildFAQSchema([
        {
          question: 'Is A2 Gir cow milk delivered fresh every morning in Navi Mumbai?',
          answer: 'Yes. MilQuuFresh delivers fresh A2 Cow Milk and Pure Cow Milk between 4:00 AM and 7:00 AM across Navi Mumbai.',
        },
      ]),
    ],
    links: [link('/', 'Home'), link('/product/farm-fresh-cow-milk', 'A2 Gir Cow Milk')],
  }),
  base({
    path: '/raw-farm-milk-vs-packet-milk',
    type: 'page',
    title: 'Farm-Fresh Milk vs Regular Supermarket Packet Milk | MilQuuFresh',
    description:
      'Compare farm-to-home morning milk delivery vs 48-hour supermarket packet milk and see why MilQuuFresh batches sell out in 10–15 minutes.',
    h1: 'Farm-Fresh Milk vs Regular Supermarket Packet Milk',
    summary: 'Cold-chain speed, purity, and why limited farm-fresh batches sell out quickly.',
    lastmod: '2026-12-28',
    source: 'src/pages/seo/AiAndB2BGuides.jsx',
    schema: [
      buildBreadcrumbSchema([
        { name: 'Home', url: '/' },
        { name: 'Farm Milk vs Packet Milk', url: '/raw-farm-milk-vs-packet-milk' },
      ]),
      buildFAQSchema([
        {
          question: 'How is farm-fresh morning milk different from supermarket packet milk?',
          answer: 'Farm-fresh milk is delivered within hours of milking under a chilled 4°C cold chain without preservatives or high-pressure homogenization, whereas packet milk often travels through multi-day storage loops.',
        },
        {
          question: 'Why do MilQuuFresh morning batches sell out quickly?',
          answer: 'We source limited, quality-checked fresh farm batches each morning rather than stockpiling industrial milk, so high demand across Navi Mumbai means batches frequently sell out within 10–15 minutes.',
        },
      ]),
    ],
    links: [link('/', 'Home'), link('/products', 'Products')],
  }),
  base({
    path: '/milk-delivery-timings-and-subscription-guide',
    type: 'page',
    title: 'MilQuuFresh Delivery Timings, Cutoffs & Subscription Guide',
    description:
      'Official MilQuuFresh IST schedule: 4:00 AM – 7:00 AM morning delivery, 9:00 PM IST cut-off, free delivery, and 0% GST pricing.',
    h1: 'MilQuuFresh Delivery Timings, Cutoffs & Subscription Guide',
    summary: 'Official IST delivery window, 9 PM pause rules, and wallet subscription guide for Navi Mumbai.',
    lastmod: '2026-12-24',
    source: 'src/pages/seo/AiAndB2BGuides.jsx',
    schema: [
      buildBreadcrumbSchema([
        { name: 'Home', url: '/' },
        { name: 'Delivery & Subscription Guide', url: '/milk-delivery-timings-and-subscription-guide' },
      ]),
      buildFAQSchema([
        {
          question: 'Are there any delivery charges on daily milk subscriptions?',
          answer: 'No. Doorstep delivery across all served areas in Navi Mumbai is completely free.',
        },
      ]),
    ],
    links: [link('/', 'Home'), link('/subscribe', 'Daily milk subscription')],
  }),
  base({
    path: '/buffalo-ghee',
    type: 'page',
    title: 'Pure Buffalo Ghee vs Bilona A2 Cow Ghee | MilQuuFresh',
    description:
      `Compare pure Buffalo Ghee vs Bilona A2 Gir Cow Ghee (${packPrice(GHEE)}) in Navi Mumbai. Learn nutrition, texture, and join our waitlist.`,
    h1: 'Pure Buffalo Ghee vs Bilona A2 Cow Ghee in Navi Mumbai',
    summary: 'Guide to pure buffalo ghee vs Bilona A2 Gir cow ghee delivered across Navi Mumbai.',
    lastmod: '2026-12-28',
    source: 'src/pages/seo/AiAndB2BGuides.jsx',
    schema: [
      buildBreadcrumbSchema([
        { name: 'Home', url: '/' },
        { name: 'Buffalo Ghee', url: '/buffalo-ghee' },
      ]),
      buildFAQSchema([
        {
          question: 'What is the difference between pure Buffalo Ghee and Bilona A2 Cow Ghee?',
          answer: 'Buffalo ghee is white-cream in color with a richer, denser fat profile ideal for traditional sweets, while Bilona A2 Gir Cow Ghee is golden-yellow, lighter, aromatic, and hand-churned from cultured A2 curd.',
        },
        {
          question: 'How can I order pure Bilona A2 Cow Ghee in Navi Mumbai?',
          answer: 'Order online at milquufresh.in or join the priority waitlist for fresh small-batch drops delivered across Panvel, New Panvel, Kharghar, Kamothe, Nerul, CBD Belapur, Taloja, and Karanjade.',
        },
      ]),
    ],
    links: [link('/', 'Home'), link('/product/desi-cow-ghee', 'Bilona A2 Cow Ghee'), link('/products', 'All products')],
  }),
  base({
    path: '/products',
    type: 'listing',
    title: 'Fresh Milk, Ghee & Paneer Online in Navi Mumbai | MilQuuFresh',
    description:
      'Browse MilQuuFresh A2 Gir cow milk, fresh cow milk, buffalo milk, desi ghee and paneer. See prices and order online or start a daily subscription.',
    h1: 'MilQuuFresh Products',
    summary: 'Milk, ghee, paneer and other dairy from MilQuuFresh, delivered across Navi Mumbai.',
    lastmod: '2026-12-28',
    source: 'src/pages/CategoryListing.jsx',
    schema: [
      LocalBusinessSchema,
      buildBreadcrumbSchema([
        { name: 'Home', url: '/' },
        { name: 'Products', url: '/products' },
      ]),
      buildFAQSchema([
        {
          question: 'Which dairy products does MilQuuFresh deliver in Navi Mumbai?',
          answer: 'MilQuuFresh offers Fresh Cow Milk, A2 Gir Cow Milk, Full-Cream Buffalo Milk, Bilona A2 Cow Ghee, Fresh Malai Paneer, and Fresh Dahi across 8 Navi Mumbai areas.',
        },
        {
          question: 'Is there any delivery fee or minimum order?',
          answer: 'Doorstep morning delivery (4:00 AM – 7:00 AM IST) is completely free (₹0 delivery fee) with 0% GST on fresh milk. You can pay via UPI, prepaid wallet, or Cash on Delivery.',
        },
      ]),
    ],
    links: [link('/', 'Home'), ...productLinks, link('/subscribe', 'Daily milk subscription')],
  }),
  base({
    path: '/subscribe',
    type: 'page',
    title: 'Daily Milk Subscription in Navi Mumbai | MilQuuFresh',
    description:
      `Start a daily milk subscription in Navi Mumbai with MilQuuFresh. Fresh cow milk (${perLitre(COW)}), A2 cow milk (${perLitre(A2)}), and buffalo milk delivered 4–7 AM.`,
    h1: 'Daily Milk Subscription in Navi Mumbai',
    summary: 'Choose your milk, quantity and delivery days, and manage your subscription from your MilQuuFresh account.',
    lastmod: '2026-12-28',
    source: 'src/pages/Subscription.jsx',
    schema: [
      LocalBusinessSchema,
      buildBreadcrumbSchema([
        { name: 'Home', url: '/' },
        { name: 'Subscribe', url: '/subscribe' },
      ]),
      buildFAQSchema([
        {
          question: 'How do I start a daily milk subscription in Navi Mumbai?',
          answer: 'Choose your milk type, pack size (500 ml or 1 litre), and delivery schedule on milquufresh.in/subscribe before 9:00 PM IST to receive your first delivery the next morning between 4:00 AM and 7:00 AM IST.',
        },
        {
          question: 'Can I pause, skip, or modify my milk subscription?',
          answer: 'Yes. You can pause, skip a morning, or change your quantity anytime before 9:00 PM IST for the next morning delivery with zero cancellation penalties.',
        },
        {
          question: 'What payment methods work for daily subscriptions?',
          answer: 'You can pay via prepaid MilQuuFresh wallet, UPI, or Cash on Delivery (COD), with ₹0 delivery charge and 0% GST on fresh milk.',
        },
      ]),
    ],
    links: [link('/', 'Home'), link('/products', 'All products'), link('/milk-delivery-navi-mumbai', 'Delivery areas'), link('/glass-bottle-milk-delivery', 'Glass bottle delivery')],
  }),
  base({
    path: '/contact',
    type: 'page',
    title: 'Contact MilQuuFresh | Milk Delivery in Navi Mumbai',
    description:
      'Contact MilQuuFresh by phone, WhatsApp or email for milk delivery, subscriptions and product questions in Navi Mumbai.',
    h1: 'Contact MilQuuFresh',
    summary: 'Reach the MilQuuFresh team by phone, WhatsApp or email.',
    lastmod: '2026-12-28',
    source: 'src/pages/ContactUs.jsx',
    schema: [
      LocalBusinessSchema,
      buildBreadcrumbSchema([
        { name: 'Home', url: '/' },
        { name: 'Contact', url: '/contact' },
      ]),
      buildFAQSchema([
        {
          question: 'How can I reach MilQuuFresh customer support?',
          answer: 'Call or WhatsApp us on +91 87670 67884 or email support@milquufresh.in for delivery enquiries, subscription help, or product questions.',
        },
        {
          question: 'Where is MilQuuFresh located in Navi Mumbai?',
          answer: 'Our office is at Lakhani Centrium, 4th Floor, Sector 15, CBD Belapur, Navi Mumbai, Maharashtra 400614, and we operate under FSSAI registration 21526024002768.',
        },
      ]),
    ],
    links: [link('/', 'Home'), link('/milk-delivery-navi-mumbai', 'Delivery areas'), link('/subscribe', 'Subscribe')],
  }),
  base({
    path: '/about-us',
    type: 'page',
    title: 'About MilQuuFresh | Fresh Dairy Delivered Daily',
    description:
      'MilQuuFresh is building a convenient way to order milk, dairy products and other everyday fresh essentials, delivered to your doorstep in Navi Mumbai.',
    h1: 'About MilQuuFresh',
    summary: 'The story and values behind MilQuuFresh.',
    lastmod: '2026-12-28',
    source: 'src/pages/seo/AboutUs.jsx',
    schema: [
      LocalBusinessSchema,
      buildBreadcrumbSchema([
        { name: 'Home', url: '/' },
        { name: 'About Us', url: '/about-us' },
      ]),
      buildFAQSchema([
        {
          question: 'Who is the founder of MilQuuFresh?',
          answer: 'MilQuuFresh was founded by Sudarshan Aher to deliver pure, quality-checked, preservative-free milk and dairy products every morning across Navi Mumbai.',
        },
        {
          question: 'Who is MilQuuFresh?',
          answer: 'MilQuuFresh is an FSSAI-registered (21526024002768) Navi Mumbai fresh dairy delivery brand founded by Sudarshan Aher, delivering cow milk, A2 Gir cow milk, buffalo milk, bilona ghee, dahi, and paneer between 4:00 AM and 7:00 AM IST.',
        },
        {
          question: 'Which Navi Mumbai neighbourhoods does MilQuuFresh serve?',
          answer: `MilQuuFresh delivers daily across ${SERVED_AREAS.map((a) => a.name).join(', ')}.`,
        },
      ]),
    ],
    links: [link('/', 'Home'), link('/our-process', 'Our process'), link('/products', 'Products')],
  }),
  base({
    path: '/our-farm',
    type: 'page',
    title: 'How We Source Our Dairy | MilQuuFresh',
    description:
      'MilQuuFresh works with trusted milk-processing partners and dairy suppliers to bring everyday fresh essentials to your doorstep.',
    h1: 'How We Source',
    summary: 'How MilQuuFresh works with trusted processing partners and suppliers.',
    lastmod: '2026-12-28',
    source: 'src/pages/seo/OurFarm.jsx',
    schema: [
      LocalBusinessSchema,
      buildBreadcrumbSchema([
        { name: 'Home', url: '/' },
        { name: 'How We Source', url: '/our-farm' },
      ]),
      buildFAQSchema([
        {
          question: 'Where does MilQuuFresh source its milk and dairy products?',
          answer: 'MilQuuFresh partners with vetted local farms and certified milk-processing partners to source quality-checked cow milk, A2 Gir cow milk, buffalo milk, and traditional dairy products.',
        },
        {
          question: 'Are preservatives or stabilizers added to MilQuuFresh milk?',
          answer: 'No. Our milk is chilled to 4°C after collection and delivered fresh every morning between 4:00 AM and 7:00 AM IST without preservatives.',
        },
      ]),
    ],
    links: [link('/', 'Home'), link('/our-process', 'Our process'), link('/quality-assurance', 'Quality')],
  }),
  base({
    path: '/our-process',
    type: 'page',
    title: 'Our Farm-to-Door Milk Process | MilQuuFresh',
    description:
      'See how MilQuuFresh takes an order from trusted suppliers to your doorstep — choose, order, prepare, deliver.',
    h1: 'Our Process',
    summary: 'From order to doorstep: how MilQuuFresh works.',
    lastmod: '2026-12-28',
    source: 'src/pages/seo/OurProcess.jsx',
    schema: [
      LocalBusinessSchema,
      buildBreadcrumbSchema([
        { name: 'Home', url: '/' },
        { name: 'Our Process', url: '/our-process' },
      ]),
      buildFAQSchema([
        {
          question: 'What is the daily order cut-off time for next-morning milk delivery?',
          answer: 'Orders and subscription changes placed before 9:00 PM IST are delivered the very next morning between 4:00 AM and 7:00 AM IST.',
        },
        {
          question: 'How is milk kept fresh during morning delivery in Navi Mumbai?',
          answer: 'Milk is chilled to 4°C immediately after collection and transported via our dedicated early-morning cold-chain delivery routes.',
        },
      ]),
    ],
    links: [link('/', 'Home'), link('/our-farm', 'How we source'), link('/quality-assurance', 'Quality')],
  }),
  base({
    path: '/quality-assurance',
    type: 'page',
    title: 'Dairy Quality & Purity Standards | MilQuuFresh',
    description:
      'How MilQuuFresh approaches quality — working with trusted processing partners and checking orders before they go out for delivery.',
    h1: 'Quality',
    summary: 'How MilQuuFresh approaches quality.',
    lastmod: '2026-12-28',
    source: 'src/pages/seo/QualityAssurance.jsx',
    schema: [
      LocalBusinessSchema,
      buildBreadcrumbSchema([
        { name: 'Home', url: '/' },
        { name: 'Quality Assurance', url: '/quality-assurance' },
      ]),
      buildFAQSchema([
        {
          question: 'Is MilQuuFresh FSSAI registered?',
          answer: 'Yes. MilQuuFresh operates under FSSAI registration number 21526024002768 with strict batch-level hygiene and quality checks.',
        },
        {
          question: 'How does MilQuuFresh check milk quality before delivery?',
          answer: 'Every batch is sourced from vetted processing partners, checked for purity, fat/SNF standards, and temperature (2–4°C) before morning dispatch.',
        },
      ]),
    ],
    links: [link('/', 'Home'), link('/our-process', 'Our process'), link('/our-farm', 'How we source')],
  }),
  base({
    path: '/milk-delivery-navi-mumbai',
    type: 'areas-hub',
    title: 'Fresh Cow Milk Delivery in Navi Mumbai | MilQuuFresh',
    description:
      `Fresh cow milk delivery in Navi Mumbai. Get Cow Milk ${perLitre(COW)}, A2 Gir cow milk, and paneer delivered 4–7 AM. Subscribe daily.`,
    h1: 'Farm-Fresh Milk Delivery in Navi Mumbai',
    summary: `MilQuuFresh currently delivers in ${SERVED_AREAS.map((a) => a.name).join(', ')}.`,
    lastmod: '2026-12-18',
    source: 'src/pages/seo/MilkDeliveryNaviMumbai.jsx',
    schema: [
      LocalBusinessSchema,
      buildBreadcrumbSchema([
        { name: 'Home', url: '/' },
        { name: 'Delivery Areas', url: '/milk-delivery-navi-mumbai' },
      ]),
      buildFAQSchema([
        {
          question: 'Do you deliver fresh milk in Navi Mumbai?',
          answer:
            'Yes, MilQuuFresh provides farm-fresh cow milk, A2 Gir cow milk, buffalo milk, paneer, and ghee delivery across Navi Mumbai, including Panvel, New Panvel, Kharghar, Nerul, CBD Belapur, and Karanjade.',
        },
        {
          question: 'Is your A2 Gir Cow Milk pure?',
          answer:
            'Yes, we prioritize farm-fresh quality, hygienic handling, and zero-preservative sourcing in our A2 Gir Cow Milk and dairy products.',
        },
      ]),
    ],
    links: [link('/', 'Home'), ...areaLinks, ...productLinks, link('/subscribe', 'Daily milk subscription')],
  }),
  base({
    path: '/blog',
    type: 'blog-index',
    title: 'Fresh Dairy & Milk Delivery Blog | MilQuuFresh',
    description:
      'Guides from MilQuuFresh on cow and buffalo milk, choosing a milk delivery service in Navi Mumbai, and everyday dairy use.',
    h1: 'The Dairy Knowledge Hub',
    summary: 'Articles from the MilQuuFresh team.',
    lastmod: '2026-12-28',
    source: 'src/pages/blog/BlogIndex.jsx',
    schema: [
      buildBreadcrumbSchema([
        { name: 'Home', url: '/' },
        { name: 'Dairy Blog', url: '/blog' },
      ]),
      buildFAQSchema([
        {
          question: 'What topics does the MilQuuFresh Dairy Knowledge Hub cover?',
          answer: 'Our guides cover A1 vs A2 milk, cow vs buffalo milk, curd vs yogurt, full-cream vs low-fat milk, Bilona desi ghee, milk purity tests, and choosing a daily milk subscription in Navi Mumbai.',
        },
      ]),
    ],
    links: [
      link('/', 'Home'),
      ...allBlogPosts.filter((p) => p.status === 'published').map((p) => link(`/blog/${p.slug}`, p.title)),
    ],
  }),
  base({
    path: '/refund-policy',
    type: 'page',
    indexable: true,
    inSitemap: true,
    robots: 'index, follow',
    title: 'Refund & Cancellation Policy | MilQuuFresh',
    description:
      'Read the MilQuuFresh refund and cancellation policy for milk subscriptions and one-time dairy orders.',
    h1: 'Refund & Cancellation Policy',
    summary: 'How refunds and cancellations work at MilQuuFresh.',
    lastmod: '2026-12-28',
    source: 'src/pages/RefundPolicy.jsx',
    schema: [
      buildBreadcrumbSchema([
        { name: 'Home', url: '/' },
        { name: 'Refund Policy', url: '/refund-policy' },
      ]),
      buildFAQSchema([
        {
          question: 'What is the cancellation cut-off for morning milk delivery?',
          answer: 'You can cancel or pause your delivery before 9:00 PM IST for the next morning delivery window (4:00 AM – 7:00 AM IST).',
        },
      ]),
    ],
    links: [link('/', 'Home'), link('/contact', 'Contact us')],
  }),
  base({
    path: '/privacy-policy',
    type: 'page',
    indexable: true,
    inSitemap: true,
    robots: 'index, follow',
    title: 'Privacy Policy | MilQuuFresh',
    description:
      'What MilQuuFresh collects, including through Google sign-in, why we need it, who we share it with and how to delete it.',
    h1: 'Privacy Policy',
    summary: 'What MilQuuFresh collects, including through Google sign-in, why we need it, who we share it with and how to delete it.',
    lastmod: '2026-12-31',
    source: 'src/pages/PrivacyPolicy.jsx',
    schema: [buildBreadcrumbSchema([{ name: 'Home', url: '/' }, { name: 'Privacy Policy', url: '/privacy-policy' }])],
    links: [link('/', 'Home'), link('/contact', 'Contact us')],
  }),
  base({
    path: '/terms',
    type: 'page',
    indexable: true,
    inSitemap: true,
    robots: 'index, follow',
    title: 'Terms & Conditions | MilQuuFresh',
    description:
      'The terms for ordering milk and dairy, milk plans, wallet payments, delivery and refunds at MilQuuFresh.',
    h1: 'Terms & Conditions',
    summary: 'The terms for ordering milk and dairy, milk plans, wallet payments, delivery and refunds at MilQuuFresh.',
    lastmod: '2026-12-31',
    source: 'src/pages/Terms.jsx',
    schema: [buildBreadcrumbSchema([{ name: 'Home', url: '/' }, { name: 'Terms & Conditions', url: '/terms' }])],
    links: [link('/', 'Home'), link('/contact', 'Contact us')],
  }),
  (() => {
    const ready = isGlassBottlePageReady();
    return base({
      path: '/glass-bottle-milk-delivery',
      type: 'page',
      title: 'Glass Bottle Milk Delivery in Navi Mumbai | MilQuuFresh',
      description:
        'MilQuuFresh delivers milk in reusable glass bottles across Navi Mumbai. See which products come in glass and how empty bottles are collected.',
      h1: 'Fresh Milk Delivery in Glass Bottles',
      summary: 'Which MilQuuFresh products come in glass bottles and how empty bottles are collected.',
      lastmod: '2026-10-12',
      source: 'src/pages/seo/GlassBottleDelivery.jsx',
      // Held back until the owner confirms the operational details (see
      // src/data/glass-bottle.js). Reachable by URL, not indexed, not in sitemap.
      indexable: ready,
      inSitemap: ready,
      robots: ready ? 'index, follow' : 'noindex, follow',
      schema: [
        buildBreadcrumbSchema([
          { name: 'Home', url: '/' },
          { name: 'Glass Bottle Delivery', url: '/glass-bottle-milk-delivery' },
        ]),
        buildFAQSchema([
          {
            question: 'How does glass bottle return work with MilQuuFresh?',
            answer: 'Rinse and leave your empty glass bottles outside your doorstep, and our delivery team collects them on your next morning delivery round.',
          },
          {
            question: 'Why does MilQuuFresh use glass bottles instead of plastic?',
            answer: 'Food-grade sanitized glass bottles protect milk flavor, prevent plastic leaching, and eliminate daily single-use plastic waste.',
          },
        ]),
      ],
      links: [link('/', 'Home'), link('/product/farm-fresh-cow-milk', 'A2 Gir Cow Milk'), link('/product/pure-buffalo-milk', 'Buffalo Milk'), link('/subscribe', 'Daily milk subscription')],
    });
  })(),
];

// ── Location landing pages (verified service areas only) ────────────────────
const locationEntries = () =>
  LOCATION_PAGES.filter((p) => areaBySlug(p.areaSlug)).map((p) => {
    const area = areaBySlug(p.areaSlug);
    return base({
      path: p.path,
      type: 'location',
      title: p.title,
      description: p.description,
      h1: `Fresh Milk Delivery in ${area.name}`,
      summary: `MilQuuFresh delivers in ${area.name}, Navi Mumbai.`,
      lastmod: p.lastmod,
      source: 'src/components/seo/LocationLandingTemplate.jsx',
      areaSlug: p.areaSlug,
      schema: [
        LocalBusinessSchema,
        buildAreaServiceSchema(area.name, p.path),
        buildBreadcrumbSchema([
          { name: 'Home', url: '/' },
          { name: 'Delivery Areas', url: '/milk-delivery-navi-mumbai' },
          { name: area.name, url: p.path },
        ]),
        buildFAQSchema([
          {
            question: `What time is fresh milk delivered in ${area.name}?`,
            answer: `MilQuuFresh delivers fresh milk every morning between 4:00 AM and 7:00 AM IST across ${area.name}, Navi Mumbai.`,
          },
          {
            question: `What is the order cut-off for next-morning delivery in ${area.name}?`,
            answer: `Place your order or pause/modify your subscription before 9:00 PM IST for next-morning delivery in ${area.name}.`,
          },
          {
            question: `Is there any delivery charge for milk delivery in ${area.name}?`,
            answer: `No. Morning doorstep delivery in ${area.name} is completely free (₹0 delivery fee, 0% GST on fresh milk), with UPI, wallet, and Cash on Delivery accepted.`,
          },
        ]),
      ],
      links: [
        link('/', 'Home'),
        link('/milk-delivery-navi-mumbai', 'All delivery areas'),
        ...productLinks,
        link('/subscribe', 'Start a subscription'),
      ],
    });
  });

// ── Product pages ───────────────────────────────────────────────────────────
const productEntries = (liveOffers = {}) =>
  Object.values(productSEOData).map((p) =>
    base({
      path: `/product/${p.slug}`,
      type: 'product',
      title: p.title,
      description: p.description,
      ogImage: absoluteUrl(p.image),
      ogType: 'website',
      h1: p.displayName,
      summary: p.summary,
      lastmod: p.lastmod,
      slug: p.slug,
      source: 'src/pages/seo/ProductPage.jsx',
      indexable: p.indexable,
      inSitemap: p.indexable,
      robots: p.robots,
      schema: [
        ...p.buildSchema(
          liveOffers[p.slug] || (p.price ? { price: p.price, availability: isInStock(p.slug) ? 'InStock' : 'OutOfStock' } : undefined)
        ),
        buildBreadcrumbSchema([
          { name: 'Home', url: '/' },
          { name: 'Products', url: '/products' },
          { name: p.displayName, url: `/product/${p.slug}` },
        ]),
      ],
      links: [
        link('/', 'Home'),
        link('/products', 'All products'),
        ...p.related.map((r) => link(`/product/${r}`, productSEOData[r].displayName)),
        link('/milk-delivery-navi-mumbai', 'Delivery areas in Navi Mumbai'),
        link('/subscribe', 'Daily milk subscription'),
      ],
    })
  );

// ── Blog posts ──────────────────────────────────────────────────────────────
const blogEntries = () =>
  allBlogPosts
    .filter((p) => p.status === 'published' || p.status === 'review')
    .map((p) => {
      const published = p.status === 'published';
      const path = `/blog/${p.slug}`;
      return base({
        path,
        type: 'blog-post',
        title: `${p.title} | MilQuuFresh`,
        description: p.excerpt,
        ogType: 'article',
        ogImage: absoluteUrl(p.image),
        h1: p.title,
        summary: p.excerpt,
        lastmod: p.modified,
        slug: p.slug,
        source: 'src/pages/blog/BlogPost.jsx',
        indexable: published,
        inSitemap: published,
        robots: published ? 'index, follow' : 'noindex, follow',
        schema: [
          buildArticleSchema({
            title: p.title,
            description: p.excerpt,
            slug: p.slug,
            datePublished: p.date,
            dateModified: p.modified,
            image: p.image,
          }),
          buildBreadcrumbSchema([
            { name: 'Home', url: '/' },
            { name: 'Dairy Blog', url: '/blog' },
            { name: p.title, url: path },
          ]),
          buildFAQSchema(p.faqs),
        ].filter(Boolean),
        links: [link('/', 'Home'), link('/blog', 'Dairy blog'), ...productLinks.slice(0, 3), link('/subscribe', 'Daily milk subscription')],
      });
    });

let cache = null;
/**
 * All public pages that have a live, prerendered URL (indexable or not).
 *
 * `liveOffers` ({ [productSlug]: { price, availability } }) is optional: the
 * build-time prerender passes real catalogue prices fetched from the API; with
 * none, product schema is emitted without an Offer rather than with a guess.
 */
export const buildSeoEntries = (liveOffers) => {
  if (liveOffers) {
    return [...staticEntries(), ...locationEntries(), ...productEntries(liveOffers), ...blogEntries()];
  }
  if (!cache) {
    cache = [...staticEntries(), ...locationEntries(), ...productEntries(), ...blogEntries()];
  }
  return cache;
};

export const getSeoEntry = (path) => buildSeoEntries().find((e) => e.path === path) || null;

export const sitemapEntries = () => buildSeoEntries().filter((e) => e.indexable && e.inSitemap && e.robots.startsWith('index'));

export { AREAS_WITHOUT_PAGE };
