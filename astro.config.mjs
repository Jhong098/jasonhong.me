import { readFileSync } from 'node:fs';
import { defineConfig, fontProviders } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { parse } from 'yaml';

/** City names on the passport stamps: the only characters needed from a very large font. */
const STOPS = parse(readFileSync(new URL('./src/content/landing/stops.yaml', import.meta.url), 'utf8'));
const NATIVE_NAMES = [...new Set(STOPS.map(({ native = '' }) => native).join(''))].sort().join('');
/** Also in src/landing/diary/photos.ts, which builds the links to it. */
const DIARY_PATH = '/diary';

/** The blog posts of the trip without a page around them, for the dialog on the home page. */
const landingDiary = {
  name: 'landing-diary',
  hooks: {
    'astro:config:setup': ({ injectRoute }) => {
      injectRoute({ pattern: `${DIARY_PATH}/[post]`, entrypoint: './src/landing/diary/post.astro' });
      injectRoute({ pattern: `${DIARY_PATH}/photos/[...file]`, entrypoint: './src/landing/diary/photo.ts' });
    }
  }
};

export default defineConfig({
  site: 'https://jasonhong.me',
  integrations: [
    react(),
    mdx(),
    sitemap({ filter: (page) => !new URL(page).pathname.startsWith(`${DIARY_PATH}/`) }),
    landingDiary
  ],
  // Landing page fonts, downloaded at build time and served from /_astro/fonts. The Fontshare
  // files must never be committed: their licence forbids sharing them through a repository.
  fonts: [
    {
      provider: fontProviders.fontshare(),
      name: 'Cabinet Grotesk',
      cssVariable: '--font-display',
      weights: [800, 900],
      styles: ['normal'],
      fallbacks: ['sans-serif']
    },
    {
      provider: fontProviders.fontshare(),
      name: 'Switzer',
      cssVariable: '--font-text',
      weights: [400, 500, 600],
      styles: ['normal'],
      fallbacks: ['system-ui', 'sans-serif']
    },
    {
      provider: fontProviders.google(),
      name: 'Noto Sans TC',
      cssVariable: '--font-native',
      weights: [900],
      styles: ['normal'],
      fallbacks: ['sans-serif'],
      options: { experimental: { glyphs: [NATIVE_NAMES] } }
    }
  ],
  vite: {
    plugins: [tailwindcss()],
    // The ?stats readout, see src/landing/stats: everywhere but on the live site
    define: { LANDING_READOUT: JSON.stringify(process.env.VERCEL_ENV !== 'production') },
    resolve: {
      dedupe: ['react', 'react-dom'],
    },
  },
});
