import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSeoEntries } from '../src/data/seo-routes.js';
import { appPageTitles } from '../src/data/app-page-titles.js';
import { safeJsonLd, escapeHtml } from '../src/utils/seo.js';
import { render, renderSoldOut } from '../dist-ssr/entry-server.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const BASE_HTML_PATH = path.join(DIST_DIR, 'index.html');

if (!fs.existsSync(BASE_HTML_PATH)) {
  console.error(`❌ dist/index.html not found. Run "npm run build" before prerendering.`);
  process.exit(1);
}

// The two fonts nearly all text uses, loaded together with the page.
const fontLinks = ['outfit-latin-wght-normal', 'playfair-display-latin-wght-normal'].map((name) => {
  const file = fs.readdirSync(path.join(DIST_DIR, 'assets')).find((f) => f.startsWith(name) && f.endsWith('.woff2'));
  if (!file) throw new Error(`Font ${name} is not in the build`);
  return `<link rel="preload" as="font" type="font/woff2" crossorigin href="/assets/${file}">`;
});
const baseTemplate = fs.readFileSync(BASE_HTML_PATH, 'utf-8').replace('<title', () => `${fontLinks.join('\n    ')}\n    <title`);
const entries = buildSeoEntries();

// Head tags get data-prerendered so SEOHead can swap them for its own copy
// instead of leaving two of each in the page.
const mark = (tag) => tag.replace(/^<(title|meta|link|script)\b/, '<$1 data-prerendered');

const VOID_HEAD = /<(?:meta|link)\b[^>]*>/gi;

/** The page's own markup, without the head tags React renders inline. */
const bodyMarkup = (html) =>
  html
    .replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi, '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(VOID_HEAD, '')
    // Entrance animations start hidden; the static copy must be readable.
    .replace(/ style="([^"]*)"/gi, (whole, css) => {
      const kept = css.split(';').filter((rule) => rule && !/^\s*(opacity|transform)\s*:/i.test(rule)).join(';');
      return kept ? ` style="${kept}"` : '';
    });

const textOf = (html) => html.replace(/<(style|svg)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

// On phones these addresses open the Milquu app (MobileHomeGate). Hide the
// desktop copy so it doesn't flash first. Crawlers always keep the full page.
const PHONE_GATED = new Set(['/', '/products', '/contact', '/subscribe', '/refund-policy']);
const phoneGate = `<script>if(innerWidth>0&&innerWidth<=767&&!/[?&]site=web/.test(location.search)&&!/bot|crawl|spider|slurp|inspectiontool|mediapartners|facebookexternalhit|bingpreview|lighthouse/i.test(navigator.userAgent))document.documentElement.classList.add('to-app')</script><style>.to-app #root{display:none}.to-app.app-ready #root{display:block}</style>`;

// Pictures load when they are about to be seen. On phones the desktop copy is
// hidden, so its pictures are never downloaded.
const lazyPictures = (html, eager) => {
  let seen = 0;
  return html.replace(/<img\b(?![^>]*\bloading=)/gi, (tag) => (seen++ < eager ? tag : `${tag} loading="lazy"`));
};

// The large picture at the top of these pages, which the page's code would
// otherwise only ask for once it has started.
const PHONE = '(max-width: 767px)';
const DESKTOP = '(min-width: 768px)';
const preload = (href, media, extra = '') => `<link rel="preload" as="image" href="${href}" media="${media}"${extra}>`;
const BOTTLE = preload('/img/custom/hero_milk_bottle.webp', PHONE);
const TOP_PICTURES = {
  '/': [BOTTLE, preload('/img/hero/home2.webp', DESKTOP, ' fetchpriority="high"')],
  '/products': [BOTTLE],
};

// Phones open the app from these addresses (MobileHomeGate). Naming the app's
// files here lets them download together instead of one after another.
const PHONE_SCREENS = { '/': 'Home', '/products': 'Shop', '/contact': 'HelpRefunds', '/subscribe': 'Plan', '/refund-policy': 'HelpRefunds' };
const MANIFEST_PATH = path.join(DIST_DIR, '.vite/manifest.json');
const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf-8'));
const phoneFiles = (screen) => {
  const seen = new Set();
  const js = [];
  const css = [];
  const add = (key) => {
    const file = manifest[key];
    if (!file) throw new Error(`${key} is not in the build`);
    if (seen.has(key)) return;
    seen.add(key);
    js.push(file.file);
    css.push(...(file.css || []));
    (file.imports || []).forEach(add);
  };
  add('src/pages/daily/DailyApp.jsx');
  add(`src/pages/daily/screens/${screen}.jsx`);
  return [
    ...js.filter((f) => !baseTemplate.includes(f)).map((f) => `<link rel="modulepreload" crossorigin href="/${f}" media="${PHONE}">`),
    ...css.filter((f) => !baseTemplate.includes(f)).map((f) => `<link rel="preload" as="style" crossorigin href="/${f}" media="${PHONE}">`),
  ];
};

// Phones see the sold-out screen before the app (AppLayout). This shows it at
// once instead of a blank page; main.jsx swaps in the working one. It stays in a
// <template>, so it is not part of the page that search engines read.
const soldOutFirst = `<template id="sold-out-copy"><div id="sold-out-first" inert>${renderSoldOut()}</div></template><script>try{if(document.documentElement.classList.contains('to-app')&&sessionStorage.getItem('milquu_explore_site')!=='1')document.body.appendChild(document.getElementById('sold-out-copy').content.cloneNode(true))}catch(e){}</script>`;

console.log(`Starting SEO prerender for ${entries.length} pages...`);

for (const entry of entries) {
  let html = baseTemplate;

  // 1. Title replacement (matches <title> with or without data-rh="true")
  const titleTag = mark(`<title>${escapeHtml(entry.title)}</title>`);
  html = html.replace(/<title[^>]*>.*?<\/title>/i, () => titleTag);

  // Remove any fallback meta description before injecting the page-specific one
  html = html.replace(/<meta[^>]*name=["']description["'][^>]*>\s*/gi, '');

  // 2. Head tags construction
  const metaTags = [
    `<meta name="description" content="${escapeHtml(entry.description)}" />`,
    `<meta name="robots" content="${escapeHtml(entry.robots || 'index, follow')}" />`,
    `<link rel="canonical" href="${escapeHtml(entry.canonical)}" />`,
    `<meta property="og:title" content="${escapeHtml(entry.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(entry.description)}" />`,
    `<meta property="og:url" content="${escapeHtml(entry.canonical)}" />`,
    `<meta property="og:type" content="${escapeHtml(entry.ogType || 'website')}" />`,
    `<meta property="og:site_name" content="MilQuuFresh" />`,
    entry.ogImage ? `<meta property="og:image" content="${escapeHtml(entry.ogImage)}" />` : '',
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(entry.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(entry.description)}" />`,
    entry.ogImage ? `<meta name="twitter:image" content="${escapeHtml(entry.ogImage)}" />` : '',
    `<meta name="geo.region" content="IN-MH" />`,
    `<meta name="geo.placename" content="Navi Mumbai" />`,
  ].filter(Boolean).map(mark);

  // Schema tags
  const schemaTags = (entry.schema || [])
    .map((s) => mark(`<script type="application/ld+json">${safeJsonLd(s)}</script>`))
    .join('\n    ');

  const gate = PHONE_GATED.has(entry.path) ? phoneGate : '';
  const pictures = [...(TOP_PICTURES[entry.path] || []), ...(PHONE_SCREENS[entry.path] ? phoneFiles(PHONE_SCREENS[entry.path]) : [])].join('\n    ');
  const headInject = `\n    ${metaTags.join('\n    ')}\n    ${pictures}\n    ${schemaTags}\n    ${gate}\n  </head>`;
  html = html.replace('</head>', () => headInject);

  // 3. The page itself, as visitors see it. A page that can't be rendered stops
  // the build: publishing it empty would hide it from search engines again.
  const body = lazyPictures(bodyMarkup(await render(entry.path)), PHONE_GATED.has(entry.path) ? 0 : 2);
  const words = textOf(body).split(' ').length;
  if (words < 150) throw new Error(`${entry.path} rendered only ${words} words`);
  if ((body.match(/<h1\b/gi) || []).length !== 1) throw new Error(`${entry.path} must have exactly one h1`);
  html = html.replace('<div id="root"></div>', () => `<div id="root">${body}</div>${gate ? soldOutFirst : ''}`);

  // 4. Output target
  const targetDir = entry.path === '/' ? DIST_DIR : path.join(DIST_DIR, entry.path.replace(/^\//, ''));
  fs.mkdirSync(targetDir, { recursive: true });
  const targetFile = path.join(targetDir, 'index.html');
  fs.writeFileSync(targetFile, html, 'utf-8');
}

console.log(`✅ SEO Prerender complete: ${entries.length} pages generated in dist/`);

// The bare app, for everything that is not a public page. Served for private
// routes (vercel.json) and offline (service worker). Never indexed.
const bare = (title) =>
  baseTemplate
    .replace(/<title[^>]*>.*?<\/title>/i, () => mark(`<title>${escapeHtml(title)}</title>`))
    .replace(/<meta[^>]*name=["']description["'][^>]*>/i, () => mark('<meta name="robots" content="noindex, follow" />'));
fs.writeFileSync(path.join(DIST_DIR, 'app-shell.html'), bare('MilQuuFresh'), 'utf-8');
// Vercel answers unknown addresses with this file and a real 404 status.
fs.writeFileSync(path.join(DIST_DIR, '404.html'), bare('Page Not Found | MilQuuFresh'), 'utf-8');

// App routes need distinct titles in the initial response as well as after
// hydration. They stay outside the public SEO registry and sitemap.
for (const [appPath, title] of Object.entries(appPageTitles)) {
  const html = bare(title);
  const targetDir = path.join(DIST_DIR, appPath.slice(1));
  fs.mkdirSync(targetDir, { recursive: true });
  fs.writeFileSync(path.join(targetDir, 'index.html'), html, 'utf-8');
}
fs.rmSync(path.dirname(MANIFEST_PATH), { recursive: true, force: true });
console.log(`✅ App titles generated for ${Object.keys(appPageTitles).length} routes.`);
