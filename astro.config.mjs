// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// SITE and BASE are set by the GitHub Pages workflow (.github/workflows/deploy.yml).
// For shivaswarodaya.com later, remove BASE from the workflow (base becomes '/').
export default defineConfig({
  site: process.env.SITE || 'https://shivaswarodaya.com',
  base: process.env.BASE || '/',
  trailingSlash: 'ignore',
  // The private lesson page and the old redirect are left out of the sitemap.
  integrations: [sitemap({ filter: (page) => !/\/(learn|courses\/sadhana-practice|courses\/swara-yoga-sadhana)\/?$/.test(page) })],
});
