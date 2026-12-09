import type { VitePWAOptions } from 'vite-plugin-pwa';

const day = 24 * 60 * 60;

/** vite-plugin-pwa options for the reader. The admin is never precached or handled. */
export const pwaOptions: Partial<VitePWAOptions> = {
  registerType: 'prompt',
  injectRegister: false, // registered from src/reader/pwa.tsx, so admin never registers
  includeManifestIcons: false, // icons are already in the glob below
  manifest: {
    name: 'Kort Nyhet',
    short_name: 'Kort Nyhet',
    lang: 'nb',
    display: 'standalone',
    start_url: '/',
    scope: '/',
    orientation: 'portrait',
    theme_color: '#2F5D7C',
    background_color: '#F7F5F0',
    icons: [
      { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
      { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
      { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  },
  workbox: {
    globPatterns: ['**/*.{js,css,html,woff2,svg,png,ico}'],
    // Admin entry and its chunks stay out of the precache.
    globIgnores: ['admin/**', 'assets/admin-*'],
    // Workers static assets redirect /index.html to /, so precache and fall back to / itself.
    manifestTransforms: [
      async (entries) => ({
        manifest: entries.map((e) => (e.url === 'index.html' ? { ...e, url: '/' } : e)),
      }),
    ],
    navigateFallback: '/',
    navigateFallbackDenylist: [/^\/admin/, /^\/api\//, /^\/img\//],
    runtimeCaching: [
      {
        urlPattern: ({ url, sameOrigin }) =>
          sameOrigin && (url.pathname === '/api/feed' || url.pathname === '/api/categories'),
        handler: 'NetworkFirst',
        options: {
          cacheName: 'api',
          networkTimeoutSeconds: 3,
          expiration: { maxEntries: 10, maxAgeSeconds: day },
          cacheableResponse: { statuses: [200] },
        },
      },
      {
        urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/img/'),
        handler: 'CacheFirst',
        options: {
          cacheName: 'img',
          expiration: { maxEntries: 200, maxAgeSeconds: 7 * day },
          cacheableResponse: { statuses: [200] },
        },
      },
    ],
  },
};
