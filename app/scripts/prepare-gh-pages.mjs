// Post-processes the production build for GitHub Pages:
//  - .nojekyll  → stop Jekyll from dropping files and folders that start with "_"
//  - 404.html   → SPA fallback: GitHub Pages serves it for unknown paths, so deep links boot the app
import { copyFileSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const out = join(import.meta.dirname, '..', 'dist', 'transcoderng', 'browser');
const index = join(out, 'index.html');
if (!existsSync(index)) {
  console.error(`No build found at ${index}. Run "npm run build:gh-pages" first.`);
  process.exit(1);
}
copyFileSync(index, join(out, '404.html'));
writeFileSync(join(out, '.nojekyll'), '');
console.log(`GitHub Pages output ready: ${out} (added 404.html, .nojekyll)`);
