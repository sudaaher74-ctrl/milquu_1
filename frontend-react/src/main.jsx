import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import './fonts.css'
import './index.css'
import { RouterProvider, createBrowserRouter, matchRoutes } from 'react-router-dom'
import { HelmetProvider } from 'react-helmet-async'
import { routes, preloadPage } from './router.jsx'
import { CartProvider } from './context/CartProvider.jsx'
import { AuthProvider } from './context/AuthProvider.jsx'
import './i18n'
import { initGA } from './utils/analytics'
import { firstPageShown } from './utils/firstPage'

initGA();

if (import.meta.env.VITE_SENTRY_DSN) {
  import('@sentry/react').then((Sentry) => Sentry.init({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    integrations: [
      Sentry.browserTracingIntegration(),
      Sentry.replayIntegration(),
    ],
    // Tracing
    tracesSampleRate: 1.0, //  Capture 100% of the transactions
    // Set 'tracePropagationTargets' to control for which URLs distributed tracing should be enabled
    tracePropagationTargets: ['localhost', /^https:\/\/milquu-backend\.onrender\.com\/api/],
    // Session Replay
    replaysSessionSampleRate: 0.1, // This sets the sample rate at 10%. You may want to change it to 100% while in development and then sample at a lower rate in production.
    replaysOnErrorSampleRate: 1.0, // If you're not already sampling the entire session, change the sample rate to 100% when sampling sessions where errors occur.
  })).catch(() => {});
}

import { registerSW } from 'virtual:pwa-register'

// Offline support and automatic updates. It downloads the app's files, so it
// waits until the first page has loaded.
const setUpOffline = () => {
  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      console.log('[PWA] New version detected, updating cache and refreshing...');
      updateSW(true).then(() => {
        window.location.reload();
      }).catch(() => {
        window.location.reload();
      });
    },
    onOfflineReady() {
      console.log('[PWA] MilQuu is ready for offline usage.');
    },
  });
};
const afterLoad = () => setTimeout(setUpOffline, 3000);
if (document.readyState === 'complete') afterLoad();
else window.addEventListener('load', afterLoad, { once: true });

const router = createBrowserRouter(routes);

const mount = () => createRoot(document.getElementById('root')).render(
  <StrictMode>
    <HelmetProvider>
        <AuthProvider>
        <CartProvider>
          <RouterProvider router={router} />
        </CartProvider>
      </AuthProvider>
    </HelmetProvider>
  </StrictMode>,
)

// Keep the page's static HTML on screen until its code is ready. A failed or slow
// download still mounts the app, which shows its own loading and error states.
// Phones that go straight to the app have no page on screen to keep, so they
// start at once.
Promise.race([
  document.documentElement.classList.contains('to-app') ? undefined : preloadPage(matchRoutes(routes, window.location)).catch(() => {}),
  new Promise((resolve) => setTimeout(resolve, 4000)),
]).then(() => {
  document.documentElement.classList.add('app-ready');
  const copy = document.getElementById('sold-out-first');
  if (copy) {
    flushSync(mount); // draw the working screen first, so the swap can't be seen
    copy.remove();
  } else {
    mount();
  }
  firstPageShown();
});
