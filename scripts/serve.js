// Minimal static server that mimics Cloudflare Pages routing (clean URLs, trailing-slash redirects, 404.html).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.wasm': 'application/wasm', '.xml': 'application/xml', '.txt': 'text/plain', '.onnx': 'application/octet-stream', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };
export function serve(dir, port = 4173) {
  const headers = {};
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let f = path.join(dir, p);
    if (!f.startsWith(dir)) { res.writeHead(403); return res.end(); }
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) {
      if (!p.endsWith('/')) { res.writeHead(308, { Location: p + '/' }); return res.end(); }
      f = path.join(f, 'index.html');
    }
    if (!fs.existsSync(f)) { res.writeHead(404, { 'Content-Type': types['.html'] }); return res.end(fs.existsSync(path.join(dir, '404.html')) ? fs.readFileSync(path.join(dir, '404.html')) : 'Not found'); }
    const csp = headersFor();
    res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream', ...csp });
    fs.createReadStream(f).pipe(res);
  });
  function headersFor() {
    // Apply the real _headers CSP so local tests catch CSP violations.
    if (!headers.csp) { try { const m = fs.readFileSync(path.join(dir, '_headers'), 'utf8').match(/Content-Security-Policy: (.*)/); headers.csp = m ? { 'Content-Security-Policy': m[1] } : {}; } catch { headers.csp = {}; } }
    return headers.csp;
  }
  return new Promise((r) => server.listen(port, () => r(server)));
}
