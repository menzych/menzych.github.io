const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 3000;
const ROOT = __dirname;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function getLegacyRedirect(urlObj) {
  const p = urlObj.pathname;
  const search = urlObj.search || '';

  if (/^\/(?:htmls|css|js|assets)(?:\/|$)/i.test(p)) return null;

  if (p === '/' || /^\/index(?:\.html)?\/?$/i.test(p)) {
    return `/htmls/${search}`;
  }

  const simplePage = p.match(/^\/(projects|repo|releases)(?:\.html)?\/?$/i);
  if (simplePage) {
    return `/htmls/${simplePage[1].toLowerCase()}${search}`;
  }

  if (/^\/github\.html\/?$/i.test(p)) {
    return `/htmls/github${search}`;
  }
  if (/^\/github(?:\/(?:org\/)?[\w.-]+)?\/?$/i.test(p)) {
    return `/htmls${p}${search}`;
  }

  return null;
}

function resolveStaticFile(pathname) {
  if (/^\/htmls\/github(?:\/(?:org\/)?[\w.-]+)?\/?$/i.test(pathname)) {
    return path.join(ROOT, 'htmls', 'github.html');
  }
  const htmlsPage = pathname.match(/^\/htmls\/(projects|repo|releases|github|index)(?:\.html)?\/?$/i);
  if (htmlsPage) {
    return path.join(ROOT, 'htmls', `${htmlsPage[1].toLowerCase()}.html`);
  }
  if (/^\/htmls\/?$/i.test(pathname)) {
    return path.join(ROOT, 'htmls', 'index.html');
  }

  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch (e) {
    return null;
  }

  const safeRel = decoded.replace(/^\/+/, '');
  const fullPath = path.resolve(ROOT, safeRel);
  if (!fullPath.startsWith(ROOT)) return null;

  if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
    return fullPath;
  }

  return null;
}

const server = http.createServer((req, res) => {
  const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

  const redirectTo = getLegacyRedirect(urlObj);
  if (redirectTo) {
    res.writeHead(302, { Location: redirectTo });
    res.end();
    return;
  }

  const filePath = resolveStaticFile(urlObj.pathname);
  if (filePath) {
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
    return;
  }

  const notFoundPath = path.join(ROOT, '404.html');
  if (fs.existsSync(notFoundPath)) {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    fs.createReadStream(notFoundPath).pipe(res);
  } else {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found');
  }
});

server.listen(PORT, () => {
  console.log(`menzych.sitec.ci dev server running at http://localhost:${PORT}/htmls/`);
});
