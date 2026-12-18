// tiny static server for local runs and tests: node tests/serve.mjs [port] [root]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const port = +process.argv[2] || 8123, root = path.resolve(process.argv[3] || path.join(path.dirname(new URL(import.meta.url).pathname), '..'));
const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.m4a': 'audio/mp4', '.ttf': 'font/ttf', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.task': 'application/octet-stream' };
http.createServer((q, s) => {
  let p = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (p.endsWith(path.sep)) p += 'index.html';
  if (!p.startsWith(root)) { s.writeHead(403); return s.end(); }
  fs.readFile(p, (e, b) => { if (e) { s.writeHead(404); return s.end('not found'); } s.writeHead(200, { 'content-type': T[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }); s.end(b); });
}).listen(port, () => console.log('serving', root, 'on', port));
