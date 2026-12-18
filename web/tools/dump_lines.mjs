// List the spoken lines that have no recorded clip yet: node tools/dump_lines.mjs en|ar [--all]
import fs from 'node:fs';
import { SAY } from '../js/core/i18n.js';
const lang = process.argv[2] || 'en', idx = lang === 'ar' ? 1 : 0;
const have = new Set(JSON.parse(fs.readFileSync(new URL('../assets/audio/voice-manifest.json', import.meta.url))).en && JSON.parse(fs.readFileSync(new URL('../assets/audio/voice-manifest.json', import.meta.url)))[lang]);
const out = {}; for (const k in SAY) if (process.argv.includes('--all') || !have.has(k)) out[k] = SAY[k][idx];
console.log(JSON.stringify(out, null, 1));
