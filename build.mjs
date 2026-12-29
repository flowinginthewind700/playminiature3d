// The source tree is already a production build. Keep every URL and filename
// intact; the application resolves its root-relative assets from the page URL.
import { cp, rm } from 'node:fs/promises';

await rm('dist', { recursive: true, force: true });
await cp('site', 'dist', { recursive: true, verbatimSymlinks: true });

console.log('copied site/ to dist/ without rewriting application files');
