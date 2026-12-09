import { defineConfig } from 'vite';
import { cloudflare } from '@cloudflare/vite-plugin';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';
import { pwaOptions } from './pwa.config.ts';

// Reader Worker. Local D1/R2 state is shared with apps/admin through ../../.wrangler/state.
export default defineConfig({
  plugins: [preact(), cloudflare({ persistState: { path: '../../.wrangler/state' } }), VitePWA(pwaOptions)],
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
});
