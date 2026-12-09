import { defineConfig } from 'vite';
import { cloudflare } from '@cloudflare/vite-plugin';
import preact from '@preact/preset-vite';

// Admin Worker. Local D1/R2 state is shared with apps/reader through ../../.wrangler/state.
export default defineConfig({
  plugins: [preact(), cloudflare({ persistState: { path: '../../.wrangler/state' } })],
  server: { port: 5174, strictPort: true },
  preview: { port: 4174, strictPort: true },
});
