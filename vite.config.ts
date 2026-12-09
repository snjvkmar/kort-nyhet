import { defineConfig, type Plugin } from 'vite';
import { cloudflare } from '@cloudflare/vite-plugin';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';
import { pwaOptions } from './pwa.config.ts';

// vite-plugin-pwa adds the manifest link to every HTML entry; the admin must not get it.
const adminWithoutManifest: Plugin = {
  name: 'admin-without-manifest',
  enforce: 'post',
  transformIndexHtml: {
    order: 'post',
    handler: (html, ctx) =>
      ctx.path.startsWith('/admin') ? html.replace(/<link rel="manifest"[^>]*>/g, '') : html,
  },
};

export default defineConfig({
  plugins: [preact(), cloudflare(), VitePWA(pwaOptions), adminWithoutManifest],
  environments: {
    // Two HTML entries for the browser build only (not the Worker build).
    client: {
      build: {
        rolldownOptions: {
          input: { reader: 'index.html', admin: 'admin/index.html' },
        },
      },
    },
  },
});
