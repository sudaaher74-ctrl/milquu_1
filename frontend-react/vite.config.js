import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { ViteImageOptimizer } from 'vite-plugin-image-optimizer'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    ViteImageOptimizer({
      // The WebP pictures are already compressed (see docs/pictures.md).
      exclude: /\.webp$/i,
      jpg: {
        quality: 80,
      },
      png: {
        quality: 80,
      },
    }),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['brand-logo.jpg', 'pwa-192x192.png', 'pwa-512x512.png', 'robots.txt'],
      manifest: {
        id: '/',
        name: 'MilQuu Fresh – Farm Fresh Dairy',
        short_name: 'MilQuu',
        description: 'Fresh milk subscriptions and dairy delivered daily before 7 AM across Navi Mumbai.',
        theme_color: '#ffffff',
        background_color: '#FDFBF7',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/?source=pwa',
        scope: '/',
        categories: ['food', 'shopping', 'lifestyle'],
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          }
        ],
        shortcuts: [
          {
            name: 'MilQuu AI Chatbot',
            short_name: 'AI Chatbot',
            description: 'AI business analyst powered by Sarvam 105B',
            url: '/chatbot?source=pwa',
            icons: [{ src: '/pwa-192x192.png', sizes: '192x192' }]
          },
          {
            name: 'Shop POS',
            short_name: 'POS',
            description: 'Dairy counter billing and Khata',
            url: '/admin/pos?source=pwa',
            icons: [{ src: '/pwa-192x192.png', sizes: '192x192' }]
          }
        ]
      },
      workbox: {
        // Precache the app shell only. Product and banner photos (≈85 MB) used
        // to be precached too, so installing the app downloaded all of them
        // up front; they are cached on first view by the images-cache rule below.
        // Icons come from includeAssets above. Listing a file twice stops the
        // whole service worker, so nothing would be saved for offline use.
        globPatterns: ['**/*.{js,css,html,ico,svg}', 'assets/{outfit,playfair-display}-latin*.woff2'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024, // 4 MB per file
        // The bare app, not index.html: that file is the homepage's own content.
        navigateFallback: '/app-shell.html',
        additionalManifestEntries: [{ url: '/app-shell.html', revision: String(Date.now()) }],
        // Large tools only staff screens use. They are saved after first use
        // (see 'app-files' below) instead of on every customer's phone.
        globIgnores: ['index.html', 'assets/{exportUtils,jspdf,html2canvas,CartesianChart,Deliveries,AIChatDashboard}*.js', 'assets/index.es-*.js'],
        navigateFallbackAllowlist: [/^(?!\/__).*/],
        runtimeCaching: [
          {
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/assets/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'app-files',
              expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365, // 1 year
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'gstatic-fonts-cache',
              expiration: {
                maxEntries: 20,
                maxAgeSeconds: 60 * 60 * 24 * 365, // 1 year
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /\.(?:png|jpg|jpeg|svg|gif|webp)$/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'images-cache-v2',
              expiration: {
                maxEntries: 120,
                maxAgeSeconds: 60 * 60 * 24 * 30, // 30 Days
              },
            },
          },
          {
            urlPattern: /\/api\/products/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'api-products-cache',
              networkTimeoutSeconds: 2,
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 5, // 5 minutes fallback so stock changes reflect quickly
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          // ── Admin Dashboard API caching (offline read access) ──────────
          {
            // /api/erp/* — analytics, orders, expenses, purchases, wastages,
            // procurements, delivery-staff, inventory
            urlPattern: /\/api\/erp\//i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'api-erp-cache',
              networkTimeoutSeconds: 10,
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 60 * 15, // 15 minutes — operational data refreshes often
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            // /api/admin/* — customers, withdrawals, settings, employees, audit-logs, wallets
            urlPattern: /\/api\/admin\//i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'api-admin-cache',
              networkTimeoutSeconds: 10,
              expiration: {
                maxEntries: 40,
                maxAgeSeconds: 60 * 60, // 1 hour — settings/employees change less often
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            // /api/subscriptions — subscription list & management
            urlPattern: /\/api\/subscriptions/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'api-subscriptions-cache',
              networkTimeoutSeconds: 10,
              expiration: {
                maxEntries: 20,
                maxAgeSeconds: 60 * 15,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            // /api/free-sample/* — free sample campaigns
            urlPattern: /\/api\/free-sample\//i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'api-free-sample-cache',
              networkTimeoutSeconds: 10,
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 30, // 30 minutes
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            // /api/service-areas — delivery area data (rarely changes)
            urlPattern: /\/api\/service-areas/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'api-service-areas-cache',
              networkTimeoutSeconds: 10,
              expiration: {
                maxEntries: 5,
                maxAgeSeconds: 60 * 60 * 24, // 24 hours
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      }
    })
  ],
  build: {
    manifest: true, // read by scripts/prerender-seo.js, then removed
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            // Match the package, not the path: this folder is itself called
            // "frontend-react". Only what every page needs is named here; the
            // rest (charts, PDF, maps) stays with the admin pages that use it.
            const name = id.split('node_modules/').pop();
            if (/^(react|react-dom|react-router|react-router-dom|scheduler)\//.test(name)) return 'vendor-react';
          }
        }
      }
    }
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5001',
        changeOrigin: true,
      },
      '/socket.io': {
        target: 'http://localhost:5001',
        ws: true,
      },
    },
  },
})
