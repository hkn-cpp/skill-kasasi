// Yerel geliştirme sunucusu: public/ klasörü ve api/, canlıdaki başlıklarla.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import onizle from './api/onizle.js';
import repo from './api/repo.js';
const api = { '/api/onizle': onizle, '/api/repo': repo };
const { headers } = JSON.parse(await readFile('vercel.json', 'utf8'));
const tur = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  for (const h of headers[0].headers) res.setHeader(h.key, h.value);
  if (api[u.pathname]) {
    req.query = Object.fromEntries(u.searchParams);
    res.status = c => (res.statusCode = c, res);
    res.json = o => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); };
    return api[u.pathname](req, res);
  }
  try {
    const f = path.basename(u.pathname) || 'index.html';
    const veri = await readFile(path.join('public', f));
    res.setHeader('content-type', (tur[path.extname(f)] || 'text/plain') + '; charset=utf-8');
    res.end(veri);
  } catch { res.statusCode = 404; res.end('yok'); }
}).listen(4173, '127.0.0.1');
