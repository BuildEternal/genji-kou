import { defineConfig } from 'vitest/config';

// The normal build keeps fonts and sounds as separate files, so the page script stays small and
// they load (and cache) on their own. `npm run demo` builds in "demo" mode, which inlines them as
// data URLs so the single-file offline demo carries everything.
export default defineConfig(({ mode }) => ({
  base: './',
  build: { assetsInlineLimit: mode === 'demo' ? 400_000 : 4096 },
  test: { css: { include: /\?raw$/ } }, // the stylesheet tests read the styles' text; the others do without styles
}));
