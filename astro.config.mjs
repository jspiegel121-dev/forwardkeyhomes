// @ts-check
import { defineConfig } from 'astro/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// On GitHub Pages the deploy workflow sets SITE_URL and BASE_PATH
// (e.g. https://<user>.github.io and /forwardkeyhomes).
// Locally and on Cloudflare (forwardkeyhomes.com) the defaults apply.
const base = (process.env.BASE_PATH || '/').replace(/\/?$/, '/');

// The page markup is copied from the original site and links with root paths
// like href="/about". When the site is served from a subfolder, prefix them.
const rebaseLinks = {
  name: 'rebase-root-links',
  hooks: {
    'astro:build:done': ({ dir }) => {
      if (base === '/') return;
      const prefix = base.slice(0, -1);
      const walk = (d) =>
        fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
          e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)],
        );
      for (const file of walk(fileURLToPath(dir))) {
        if (!/\.(html|js)$/.test(file)) continue;
        const before = fs.readFileSync(file, 'utf8');
        const after = before.replace(/\b(href|src)="\/(?!\/)/g, `$1="${prefix}/`);
        if (after !== before) fs.writeFileSync(file, after);
      }
    },
  },
};

export default defineConfig({
  site: process.env.SITE_URL || 'https://forwardkeyhomes.com',
  base,
  output: 'static',
  // /about is served from about.html, matching the old URLs (no trailing slash).
  build: { format: 'file' },
  trailingSlash: 'never',
  integrations: [rebaseLinks],
});
