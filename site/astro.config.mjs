// One static page for picocia.com.  No integrations: the build is plain HTML
// and CSS, with the fonts bundled from Fontsource.
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://picocia.com',
  trailingSlash: 'ignore',
  build: { inlineStylesheets: 'never' },
  devToolbar: { enabled: false },
});
