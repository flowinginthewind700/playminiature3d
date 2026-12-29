// Dependency-free static server that mirrors GitHub Pages' repository subpath.
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';

const root = resolve(process.argv[2] ?? 'site');
const port = Number(process.argv[3] ?? 5173);
const rawBase = process.argv[4] ?? '/playminiature3d/';
const base = `/${rawBase.replace(/^\/+|\/+$/g, '')}/`;
const basePath = base.slice(0, -1);
const mime = {
  '.bin': 'application/octet-stream',
  '.css': 'text/css; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.m4a': 'audio/mp4',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.ogg': 'audio/ogg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.wav': 'audio/wav',
  '.wasm': 'application/wasm',
  '.webp': 'image/webp',
};

function fail(res, status, message) {
  res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8' });
  res.end(message);
}

function parseRange(value, size) {
  if (!value) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(value);
  if (!match || (!match[1] && !match[2])) return false;
  let start;
  let end;
  if (!match[1]) {
    const suffix = Number(match[2]);
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return false;
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] ? Number(match[2]) : size - 1;
  }
  if (
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(end) ||
    start < 0 ||
    start >= size ||
    end < start
  ) {
    return false;
  }
  return { start, end: Math.min(end, size - 1) };
}

createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(
      new URL(req.url ?? '/', 'http://localhost').pathname,
    );
    if (pathname === '/' || pathname === basePath) {
      res.writeHead(302, { location: base });
      res.end();
      return;
    }
    if (!pathname.startsWith(base)) {
      fail(res, 404, 'not found');
      return;
    }

    let relative = pathname.slice(base.length);
    if (relative.includes('\0')) {
      fail(res, 400, 'bad request');
      return;
    }
    let file = resolve(root, relative || 'index.html');
    if (file !== root && !file.startsWith(root + sep)) {
      fail(res, 403, 'forbidden');
      return;
    }

    let info = await stat(file);
    if (info.isDirectory()) {
      file = resolve(file, 'index.html');
      info = await stat(file);
    }
    if (!info.isFile()) throw new Error('not a file');

    const range = parseRange(req.headers.range, info.size);
    if (range === false) {
      res.writeHead(416, { 'content-range': `bytes */${info.size}` });
      res.end();
      return;
    }
    const headers = {
      'accept-ranges': 'bytes',
      'cache-control': 'no-store',
      'content-type': mime[extname(file).toLowerCase()] ?? 'application/octet-stream',
    };
    if (range) {
      const length = range.end - range.start + 1;
      res.writeHead(206, {
        ...headers,
        'content-length': length,
        'content-range': `bytes ${range.start}-${range.end}/${info.size}`,
      });
      if (req.method === 'HEAD') {
        res.end();
      } else {
        createReadStream(file, range).pipe(res);
      }
      return;
    }

    res.writeHead(200, { ...headers, 'content-length': info.size });
    if (req.method === 'HEAD') {
      res.end();
    } else {
      createReadStream(file).pipe(res);
    }
  } catch {
    fail(res, 404, 'not found');
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`serving ${root} at http://127.0.0.1:${port}${base}`);
});
