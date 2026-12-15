// Dev server only. No build step: the site is deployed as plain files.
//
// Vite is used as a shell. The plugin below answers every file request itself,
// straight from disk, before Vite's own HTML and import handling can touch the
// huge inline scripts. Pages are byte-for-byte what GitHub Pages serves, plus
// one tiny reload line at the very end of each .html file.
//
//   npm run dev
//   PREVIEW_PULL=0 npm run dev        (do not pull)
//   PREVIEW_INTERVAL=10 npm run dev   (pull every 10 seconds)
import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = 5173;
const PULL_ON = process.env.PREVIEW_PULL !== '0';
const PULL_SECONDS = Math.max(1, Number(process.env.PREVIEW_INTERVAL) || 5);

// Only these are watched. media/, sphere/, images/, states/, .git, node_modules are never opened.
const WATCH_DIRS = ['.', 'lab', 'lab/worx', 'data'];
const WATCH_FILE = /^(index\.html|lab\/index\.html|lab\/worx\/.+|data\/.+\.json)$/;

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp',
  '.avif': 'image/avif', '.ico': 'image/x-icon', '.mp4': 'video/mp4', '.m4v': 'video/mp4',
  '.mov': 'video/quicktime', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4',
  '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json',
  '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.woff': 'font/woff',
  '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.wasm': 'application/wasm', '.bin': 'application/octet-stream',
};

const RELOAD_SNIPPET = Buffer.from(
  "\n<script>(function(){try{var e=new EventSource('/__reload'),o=0;e.onopen=function(){o=1};" +
  "e.onmessage=function(){location.reload()};}catch(x){}})()</script>\n");

const NO_STORE = 'no-store, max-age=0';
const FRESH_TYPES = /\.(html|js|mjs|json|css)$/i;

function previewPlugin() {
  return {
    name: 'calebslain-preview',
    apply: 'serve',
    configureServer(server) {
      const clients = new Set();

      // Reload channel (server-sent events).
      server.middlewares.use((req, res, next) => {
        if (req.url !== '/__reload') return next();
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
        res.write('retry: 1000\n\n');
        clients.add(res);
        req.on('close', () => clients.delete(res));
      });
      setInterval(() => { for (const c of clients) c.write(': ping\n\n'); }, 20000).unref();

      // Static files, raw from disk, before Vite's own middleware.
      server.middlewares.use((req, res, next) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') return next();
        let rel;
        try { rel = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.statusCode = 400; return res.end(); }
        if (rel.includes('\0')) { res.statusCode = 400; return res.end(); }
        let file = path.resolve(ROOT, '.' + rel);
        if (file !== ROOT && !file.startsWith(ROOT + path.sep)) { res.statusCode = 403; return res.end(); }
        const parts = path.relative(ROOT, file).split(path.sep);
        if (parts.some((p) => p.startsWith('.') || p === 'node_modules')) { res.statusCode = 404; return res.end('Not found'); }
        let st;
        try { st = fs.statSync(file); } catch { res.statusCode = 404; return res.end('Not found'); }
        if (st.isDirectory()) {
          if (!rel.endsWith('/')) { res.writeHead(301, { Location: rel + '/' }); return res.end(); }
          file = path.join(file, 'index.html');
          try { st = fs.statSync(file); } catch { res.statusCode = 404; return res.end('Not found'); }
        }
        const ext = path.extname(file).toLowerCase();
        const headers = { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Accept-Ranges': 'bytes' };
        if (FRESH_TYPES.test(file)) headers['Cache-Control'] = NO_STORE;
        else { headers['Last-Modified'] = st.mtime.toUTCString(); headers['Cache-Control'] = 'no-cache'; }

        if (ext === '.html') {
          const body = Buffer.concat([fs.readFileSync(file), RELOAD_SNIPPET]);
          headers['Content-Length'] = body.length;
          res.writeHead(200, headers);
          return res.end(req.method === 'HEAD' ? undefined : body);
        }

        let start = 0, end = st.size - 1, status = 200;
        const range = req.headers.range;
        if (range) {
          const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
          if (m && (m[1] || m[2])) {
            if (m[1] === '') { start = Math.max(0, st.size - Number(m[2])); }
            else { start = Number(m[1]); if (m[2] !== '') end = Math.min(Number(m[2]), st.size - 1); }
            if (start > end || start >= st.size) {
              res.writeHead(416, { 'Content-Range': `bytes */${st.size}` });
              return res.end();
            }
            status = 206;
            headers['Content-Range'] = `bytes ${start}-${end}/${st.size}`;
          }
        }
        headers['Content-Length'] = end - start + 1;
        res.writeHead(status, headers);
        if (req.method === 'HEAD' || st.size === 0) return res.end();
        const stream = fs.createReadStream(file, { start, end });
        stream.on('error', () => res.destroy());
        res.on('close', () => stream.destroy());
        stream.pipe(res);
      });

      // Reload when a watched file changes on disk.
      let timer = null;
      const fire = () => {
        clearTimeout(timer);
        timer = setTimeout(() => { for (const c of clients) c.write('data: reload\n\n'); }, 150);
      };
      for (const d of WATCH_DIRS) {
        try {
          fs.watch(path.join(ROOT, d), { persistent: false }, (_ev, name) => {
            if (!name) return fire();
            const r = path.posix.join(d === '.' ? '' : d, String(name));
            if (WATCH_FILE.test(r)) fire();
          });
        } catch { /* folder missing: nothing to watch */ }
      }

      // Pull new commits from the repo.
      if (PULL_ON) startPulling(fire);
      else console.log('  Auto-pull is off (PREVIEW_PULL=0).');

      server.httpServer?.once('listening', () => {
        const port = server.httpServer.address().port;
        setTimeout(() => {
          console.log('\n  Live page: http://localhost:' + port + '/');
          console.log('  Lab:       http://localhost:' + port + '/lab/\n');
        }, 50);
      });
    },
  };
}

function git(args) {
  return new Promise((resolve) => {
    execFile('git', args, { cwd: ROOT, timeout: 60000 }, (err, stdout, stderr) =>
      resolve({ ok: !err, out: String(stdout || '').trim(), err: String(stderr || (err && err.message) || '').trim() }));
  });
}

function startPulling(onChange) {
  let warned = '';
  let busy = false;
  const warn = (msg) => { if (msg !== warned) { warned = msg; console.log('  ' + msg); } };
  const tick = async () => {
    if (busy) return;
    busy = true;
    try {
      const dirty = await git(['status', '--porcelain', '--untracked-files=no']);
      if (dirty.ok && dirty.out) return warn('Not updating: this folder has changes of its own. Updates resume when they are gone.');
      const before = await git(['rev-parse', 'HEAD']);
      const pull = await git(['pull', '--ff-only', '--quiet']);
      if (!pull.ok) return warn('Not updating: git pull did not work (' + (pull.err.split('\n')[0] || 'unknown reason').slice(0, 120) + '). Still serving what is here.');
      warned = '';
      const after = await git(['rev-parse', 'HEAD']);
      if (before.ok && after.ok && before.out !== after.out) {
        const log = await git(['log', '--format=%h %s', before.out + '..' + after.out]);
        for (const line of log.out.split('\n').filter(Boolean).reverse()) console.log('  New: ' + line);
        onChange();
      }
    } finally { busy = false; }
  };
  setInterval(tick, PULL_SECONDS * 1000).unref();
}

export default defineConfig({
  root: ROOT,
  appType: 'custom',
  logLevel: 'warn',
  clearScreen: false,
  plugins: [previewPlugin()],
  optimizeDeps: { noDiscovery: true, include: [] },
  server: {
    host: 'localhost',
    port: PORT,
    strictPort: false,
    watch: null,
    hmr: false,
  },
});
