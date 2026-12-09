import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

// Generates the PWA icons in public/ from public/icon.svg. Run: npm run icons
const fill = { background: '#2F5D7C', fit: 'contain' as const };
export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    maskable: { ...minimal2023Preset.maskable, resizeOptions: fill },
    apple: { ...minimal2023Preset.apple, resizeOptions: fill },
  },
  images: ['public/icon.svg'],
});
