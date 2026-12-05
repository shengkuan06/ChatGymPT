// QA: serves dist/ with the exact headers from vercel.json (local stand-in for a Vercel preview).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve(process.env.DIR ?? 'dist'); const cfg = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
const hdrs = Object.fromEntries(cfg.headers[0].headers.map((h) => [h.key, h.value]));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png' };
http.createServer((req, res) => {
  let p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) p = path.join(root, 'index.html');
  res.writeHead(200, { ...hdrs, 'Content-Type': types[path.extname(p)] ?? 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
}).listen(Number(process.env.PORT ?? 4180), () => console.log('serving dist on 4180'));
