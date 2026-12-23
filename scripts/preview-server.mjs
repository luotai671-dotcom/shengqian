import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const REDIRECTS_PATH = path.join(ROOT, 'server', 'go-redirects.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8'
};

function loadRedirects() {
  if (!fs.existsSync(REDIRECTS_PATH)) return {};
  return JSON.parse(fs.readFileSync(REDIRECTS_PATH, 'utf8'));
}

function send404(res) {
  const notFoundFile = path.join(DIST, '404.html');
  if (fs.existsSync(notFoundFile)) {
    const html = fs.readFileSync(notFoundFile);
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  } else {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found');
  }
}

export function createPreviewServer() {
  const redirects = loadRedirects();

  return http.createServer((req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
    const pathname = decodeURIComponent(reqUrl.pathname);

    // Block private server mapping files strictly
    if (
      pathname.startsWith('/server') ||
      pathname.startsWith('/functions') ||
      pathname.startsWith('/src') ||
      pathname.includes('offline-go-map') ||
      pathname.includes('go-redirects') ||
      pathname.includes('services.json')
    ) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found');
      return;
    }

    // HTTP 302 direct redirect for /go/<id>
    const goMatch = pathname.match(/^\/go\/([^/]+)\/?$/);
    if (goMatch) {
      const target = redirects[goMatch[1]];
      if (!target) {
        send404(res);
        return;
      }
      res.writeHead(302, {
        Location: target,
        'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
        'Referrer-Policy': 'no-referrer',
        'X-Robots-Tag': 'noindex, nofollow'
      });
      res.end();
      return;
    }

    // Prevent directory traversal
    const safeRel = path.normalize(pathname).replace(/^(\.\.(\/|\\|$))+/, '');
    let candidate = path.join(DIST, safeRel);

    if (!candidate.startsWith(DIST)) {
      send404(res);
      return;
    }

    if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
      candidate = path.join(candidate, 'index.html');
    } else if (!path.extname(candidate)) {
      const indexFile = path.join(candidate, 'index.html');
      if (fs.existsSync(indexFile)) {
        candidate = indexFile;
      }
    }

    if (!fs.existsSync(candidate) || !fs.statSync(candidate).isFile()) {
      send404(res);
      return;
    }

    const ext = path.extname(candidate).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType });
    fs.createReadStream(candidate).pipe(res);
  });
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  const port = Number(process.env.PORT || 4173);
  const server = createPreviewServer();
  server.listen(port, '127.0.0.1', () => {
    console.log(`[preview] 机场省钱网本地预览服务已启动：http://127.0.0.1:${port}`);
  });
}
