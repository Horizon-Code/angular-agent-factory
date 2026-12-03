#!/usr/bin/env node
// Serves the three built levels for the smoke test: dist/<app>/browser on its own
// port, with CORS (remotes are loaded cross-origin) and an index.html fallback
// for deep links. Not a production server.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';

const LEVELS = { shell: 4200, 'alpha-shell': 4201, 'alpha-catalog': 4202 };
const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.html': 'text/html', '.css': 'text/css', '.txt': 'text/plain' };

for (const [app, port] of Object.entries(LEVELS)) {
  const root = resolve('dist', app, 'browser');
  if (!existsSync(root)) {
    console.error(`Missing ${root}: run npm run build:levels first.`);
    process.exit(1);
  }
  createServer((req, res) => {
    let path;
    try {
      path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
    } catch {
      res.statusCode = 400;
      return res.end();
    }
    let file = join(root, path);
    if (!file.startsWith(root) || !existsSync(file) || statSync(file).isDirectory()) file = join(root, 'index.html');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream');
    createReadStream(file).pipe(res);
  }).listen(port, () => console.log(`${app} → http://localhost:${port}`));
}
