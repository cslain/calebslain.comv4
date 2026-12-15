// Tiny static server with Range support (films need it). Serves the repo root.
// Read-only: it never writes to the repo.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
  '.wav': 'audio/wav', '.glb': 'model/gltf-binary', '.txt': 'text/plain', '.xml': 'application/xml',
};

// overlay: { dir } serves /lab/* from <dir>/lab/* instead of the repo (TEST_LAB_REF, see labref.mjs); a file missing there is a 404.
export function startServer({ root, port = 0, overlay = null }) {
  const server = http.createServer((req, res) => {
    try {
      const url = new URL(req.url, 'http://x');
      let rel = decodeURIComponent(url.pathname);
      if (rel.endsWith('/')) rel += 'index.html';
      const top = overlay && rel.startsWith('/lab/') ? overlay.dir : root;
      const file = path.join(top, path.normalize(rel));
      if (!file.startsWith(top)) { res.writeHead(403).end(); return; }
      let st;
      try { st = fs.statSync(file); } catch { res.writeHead(404).end('not found'); return; }
      if (st.isDirectory()) { res.writeHead(301, { Location: rel + '/' }).end(); return; }
      const type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';
      const range = req.headers.range && /bytes=(\d*)-(\d*)/.exec(req.headers.range);
      const h = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' };
      if (range && st.size) {
        let start = range[1] === '' ? Math.max(0, st.size - +range[2]) : +range[1];
        let end = range[1] === '' || range[2] === '' ? st.size - 1 : Math.min(+range[2], st.size - 1);
        if (start > end || start >= st.size) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }).end(); return; }
        res.writeHead(206, { ...h, 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': end - start + 1 });
        if (req.method === 'HEAD') return void res.end();
        fs.createReadStream(file, { start, end }).on('error', () => res.destroy()).pipe(res);
        return;
      }
      res.writeHead(200, { ...h, 'Content-Length': st.size });
      if (req.method === 'HEAD') return void res.end();
      fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
    } catch (e) { res.writeHead(500).end(String(e)); }
  });
  return new Promise((resolve, reject) => {
    const tryListen = (p, left) => {
      server.once('error', e => (e.code === 'EADDRINUSE' && left > 0 ? tryListen(0, left - 1) : reject(e)));
      server.listen(p, '127.0.0.1', () => resolve({ server, port: server.address().port, close: () => new Promise(r => server.close(r)) }));
    };
    tryListen(port, 1);
  });
}
