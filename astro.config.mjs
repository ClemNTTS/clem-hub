import { defineConfig } from 'astro/config';
import preact from '@astrojs/preact';
import sitemap from '@astrojs/sitemap';

// SITE_URL / BASE_PATH permettent une prévisualisation sous un sous-chemin GitHub Pages
// (ex. SITE_URL=https://clemntts.github.io BASE_PATH=/clem-hub/).
const site = process.env.SITE_URL ?? 'https://clem-hub.fr';
const base = process.env.BASE_PATH ?? '/';

export default defineConfig({
  site,
  base,
  output: 'static',
  trailingSlash: 'always',
  integrations: [
    preact(),
    sitemap({ i18n: { defaultLocale: 'fr', locales: { fr: 'fr-FR', en: 'en' } } }),
  ],
  i18n: {
    defaultLocale: 'fr',
    locales: ['fr', 'en'],
    routing: { prefixDefaultLocale: false },
  },
  prefetch: { defaultStrategy: 'hover' },
  build: { inlineStylesheets: 'auto' },
});
