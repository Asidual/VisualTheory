import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import { unified } from '@astrojs/markdown-remark';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

// SITE_URL / BASE_PATH make a future deploy (e.g. GitHub Pages in a sub-folder) a config change only.
const site = process.env.SITE_URL ?? 'http://localhost:4321';
const base = process.env.BASE_PATH ?? '/';

export default defineConfig({
  site,
  base,
  output: 'static',
  trailingSlash: 'always',
  integrations: [react(), mdx()],
  vite: {
    build: {
      // The only chunk above Vite's 500 kB default is three.js (Surface3D, ~575 kB, ~140 kB gzip), loaded on demand
      // when a lab opens its 3D view; CodeMirror (~470 kB) loads when an exercise needs the editor. Anything bigger
      // than this limit is new and should be looked at.
      chunkSizeWarningLimit: 600,
    },
  },
  markdown: {
    processor: unified({ remarkPlugins: [remarkMath], rehypePlugins: [rehypeKatex] }),
  },
  i18n: {
    locales: ['it', 'en'],
    defaultLocale: 'it',
    routing: { prefixDefaultLocale: true, redirectToDefaultLocale: false },
  },
});
