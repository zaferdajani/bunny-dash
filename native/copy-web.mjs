// Copy the game (../web) into ./www for Capacitor, without the tests and tools.
import fs from 'node:fs'; import path from 'node:path';
const src = new URL('../web/', import.meta.url).pathname, dst = new URL('./www/', import.meta.url).pathname;
fs.rmSync(dst, { recursive: true, force: true });
fs.cpSync(src, dst, { recursive: true, filter: p => !/(^|[\\/])(tests|tools|node_modules)([\\/]|$)/.test(path.relative(src, p)) });
console.log('copied web ->', dst);
