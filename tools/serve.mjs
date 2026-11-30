import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const hostname = '127.0.0.1';
const port = Number(process.env.PORT || 4177);
const mime = new Map([['.png','image/png'],['.html','text/html; charset=utf-8'],['.js','text/javascript; charset=utf-8'],['.mjs','text/javascript; charset=utf-8'],['.json','application/json; charset=utf-8'],['.css','text/css; charset=utf-8']]);
// Explicit allowlist mirrors the public deployment: the single app at the
// root, old addresses that only redirect to it, the retired service worker
// (which removes itself), the app's own modules and the test fixtures.
// Anything else (package.json, tools, docs) answers 404.
const LEGACY_PAGES = ['hear3-exam','hear3-preview','hear3-library','hear3-eq-editor',
  'hear3-dual-restore','hear3-privacy','hear3-photo-privacy','hear3-diagnostics'];
const allowedFiles = new Map([
  ['/', 'index.html'],
  ['/index.html', 'index.html'],
  ['/hear3-offline-sw.js', 'hear3-offline-sw.js'],
]);
for (const page of LEGACY_PAGES) {
  allowedFiles.set('/' + page + '/', page + '/index.html');
  allowedFiles.set('/' + page + '/index.html', page + '/index.html');
}
for (const name of fs.readdirSync(path.join(ROOT, 'src/hear3'))) {
  if (/^[a-z0-9-]+\.(mjs|css)$/.test(name)) allowedFiles.set('/src/hear3/' + name, 'src/hear3/' + name);
}
allowedFiles.set('/assets/opra-logo.png', 'assets/opra-logo.png');
allowedFiles.set('/data/opra-headphones-v1.json', 'data/opra-headphones-v1.json');
allowedFiles.set('/data/licensed-headphones-v1.json', 'data/licensed-headphones-v1.json');
for (const name of fs.readdirSync(path.join(ROOT, 'tests/fixtures'))) {
  if (/^hear3-[a-z0-9-]+\.html$/.test(name)) allowedFiles.set('/tests/fixtures/' + name, 'tests/fixtures/' + name);
}
const server = http.createServer((req, res) => {
  let requested;
  try { requested = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
  catch { res.writeHead(400).end(); return; }
  const allowed = allowedFiles.get(requested);
  if (!allowed) {
    res.writeHead(404, {'content-type':'text/plain'}).end('Not found'); return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, {'allow':'GET, HEAD'}).end(); return;
  }
  fs.readFile(path.join(ROOT, allowed),(err,content)=>{
    if (err) { res.writeHead(500).end('Not available'); return; }
    res.writeHead(200,{
      'content-type': mime.get(path.extname(allowed)) || 'application/octet-stream',
      'cache-control':'no-store',
      'x-content-type-options':'nosniff',
    });
    res.end(req.method === 'HEAD' ? undefined : content);
  });
});
server.listen(port,hostname,()=>console.log('AudioCal test server http://'+hostname+':'+port));
