import { defineConfig } from 'vite';
import { cloudflare } from '@cloudflare/vite-plugin';
import preact from '@preact/preset-vite';

export default defineConfig({
  plugins: [preact(), cloudflare()],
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
