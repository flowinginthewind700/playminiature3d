import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, extname, join } from 'node:path';

const origin = 'https://www.playminiature3d.com';
const root = new URL('../site/', import.meta.url).pathname;
const userAgent = 'Mozilla/5.0 (static-archive capture)';
const maxFileBytes = 95 * 1024 * 1024;
const queue = [];
const queued = new Set();
const records = new Map();
const recordsByPath = new Map();

function addPath(path, reason) {
  const clean = decodeURIComponent(path)
    .replace(/^https?:\/\/[^/]+\//, '')
    .replace(/^\.?\//, '')
    .replace(/\/{2,}/g, '/');
  if (!clean || clean.startsWith('data:') || clean.includes('..')) return;
  const key = clean.split('?')[0].split('#')[0];
  let reasons = recordsByPath.get(key);
  if (!reasons) {
    reasons = new Set();
    recordsByPath.set(key, reasons);
  }
  if (reason) reasons.add(reason);
  if (!queued.has(key)) {
    queued.add(key);
    queue.push(key);
  }
}

function addRelative(fromPath, relative) {
  if (/^(?:[a-z]+:|\/\/)/i.test(relative)) return;
  const base = new URL(
    '/' + fromPath.replace(/^\/+/, ''),
    origin + '/',
  );
  const resolved = new URL(relative, base);
  if (resolved.origin !== origin) return;
  addPath(resolved.pathname, fromPath);
}

function extractReferences(path, text) {
  const direct =
    text.match(
      /(?:\.?\/)?assets\/[A-Za-z0-9_./-]+\.(?:glb|js|css|webp|jpe?g|png|mp4|m4a|ogg|wav|mp3|txt|bin|json|wasm)/g,
    ) ?? [];
  for (const value of direct) addPath(value, path);

  const relativeModules = text.match(
    /["'`]\.\/([A-Za-z0-9_./-]+\.(?:js|css|webp|jpe?g|png|mp4|m4a|ogg|wav|glb))["'`]/g,
  ) ?? [];
  for (const quoted of relativeModules) {
    const value = quoted.slice(3, -1);
    if (value.startsWith('assets/')) addPath(value, path);
    else if (path.includes('/')) addRelative(path, './' + value);
    else addPath(value, path);
  }

  if (path.endsWith('.css')) {
    for (const match of text.matchAll(/url\(([^)]+)\)/g)) {
      const raw = match[1].trim().replace(/^['"]|['"]$/g, '');
      addRelative(path, raw);
    }
  }
}

function retryDelay(attempt) {
  return new Promise((resolve) => setTimeout(resolve, 350 * 2 ** attempt));
}

async function request(url, method) {
  let lastError;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const response = await fetch(url, {
        method,
        headers: { 'user-agent': userAgent },
        signal: AbortSignal.timeout(method === 'HEAD' ? 60_000 : 240_000),
      });
      if (response.status >= 500 || response.status === 429) {
        lastError = new Error(`HTTP ${response.status}`);
        await retryDelay(attempt);
        continue;
      }
      return response;
    } catch (error) {
      lastError = error;
      await retryDelay(attempt);
    }
  }
  throw lastError;
}

function recordFor(path, bytes, status, contentType) {
  return {
    path,
    status,
    included: true,
    bytes: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex'),
    contentType,
    referencedBy: [...(recordsByPath.get(path) ?? [])].sort(),
  };
}

function scanDownloaded(path, bytes) {
  const type = extname(path).toLowerCase();
  if (
    ['.html', '.js', '.css'].includes(type) &&
    bytes.length <= 5 * 1024 * 1024
  ) {
    extractReferences(path, bytes.toString('utf8'));
  }
}

async function fetchPath(path) {
  const url = origin + '/' + path;
  const head = await request(url, 'HEAD');
  if (head.status === 404) {
    const record = {
      path,
      status: 404,
      included: false,
      referencedBy: [...(recordsByPath.get(path) ?? [])].sort(),
    };
    records.set(path, record);
    console.log(`SKIP ${path} (HTTP 404)`);
    return record;
  }
  if (!head.ok) throw new Error(`HEAD ${path}: HTTP ${head.status}`);
  const declared = Number(head.headers.get('content-length') ?? 0);
  if (declared > maxFileBytes) {
    throw new Error(
      `Refusing ${path}: ${declared} bytes exceeds GitHub's normal file limit`,
    );
  }

  const destination = join(root, path);
  try {
    const existing = await readFile(destination);
    if (existing.length > 0 && (!declared || existing.length === declared)) {
      const record = recordFor(
        path,
        existing,
        head.status,
        head.headers.get('content-type') ?? '',
      );
      records.set(path, record);
      console.log(`KEEP ${path} ${existing.length}`);
      scanDownloaded(path, existing);
      return record;
    }
  } catch {
    // No reusable local copy.
  }

  const response = await request(url, 'GET');
  if (!response.ok) throw new Error(`GET ${path}: HTTP ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > maxFileBytes) {
    throw new Error(`Downloaded ${path} is unexpectedly large (${bytes.length})`);
  }
  if (declared && declared !== bytes.length) {
    throw new Error(
      `Length mismatch for ${path}: HEAD ${declared}, GET ${bytes.length}`,
    );
  }

  await mkdir(dirname(destination), { recursive: true });
  await writeFile(destination, bytes);
  const record = recordFor(
    path,
    bytes,
    response.status,
    response.headers.get('content-type') ?? '',
  );
  records.set(path, record);
  console.log(`GET  ${path} ${bytes.length}`);
  scanDownloaded(path, bytes);
  return record;
}

function parseGlbUris(path, bytes) {
  if (
    bytes.length < 20 ||
    bytes.readUInt32LE(0) !== 0x46546c67 ||
    bytes.readUInt32LE(4) !== 2
  ) {
    return [];
  }
  const jsonLength = bytes.readUInt32LE(12);
  const jsonType = bytes.readUInt32LE(16);
  if (jsonType !== 0x4e4f534a || jsonLength + 20 > bytes.length) return [];
  const json = JSON.parse(
    bytes.subarray(20, 20 + jsonLength).toString('utf8').replace(/\0+$/, ''),
  );
  const uris = [];
  function visit(value) {
    if (!value || typeof value !== 'object') return;
    if (typeof value.uri === 'string' && !value.uri.startsWith('data:')) {
      uris.push(value.uri);
    }
    for (const child of Object.values(value)) visit(child);
  }
  visit(json);
  return [...new Set(uris)].map((uri) => {
    const resolved = new URL(uri, origin + '/' + path);
    if (resolved.origin !== origin) {
      throw new Error(`${path} references off-site URI ${uri}`);
    }
    return decodeURIComponent(resolved.pathname).replace(/^\/+/, '');
  });
}

async function runWorkers(concurrency) {
  let failure;
  async function worker() {
    while (!failure && queue.length) {
      const path = queue.shift();
      try {
        await fetchPath(path);
      } catch (error) {
        failure = error;
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  if (failure) throw failure;
}

const explicit = [
  ...[
    'canyon-cuticle.webp',
    'corolla-tissue.webp',
    'cut-banks.jpg',
    'earth-fabric.png',
    'garden-relief.webp',
    'lamina-veins.png',
    'leaf-tissue.jpg',
    'magnolia-petal.jpg',
    'pot-bisque.jpg',
    'pot-canopy.png',
    'pot-moss.jpg',
    'pot-pore.jpg',
    'ridge-understory.jpg',
    'ruin-hazel.jpg',
    'ruin-leaf.webp',
    'ruin-soil.jpg',
    'sill-compost.webp',
    'sill-linen.webp',
    'sill-oak.webp',
    'town-craft.png',
    'town-forest-rim.webp',
    'town-mountain-horizon.webp',
    'town-quarried-stone.jpg',
    'window-garden.webp',
    'wood-sorrel.png',
  ].map((name) => 'assets/surfaces/' + name),
  ...[
    'home.m4a',
    'snail-afternoon.ogg',
    'flower-coda.m4a',
    'CREDITS.txt',
  ].map((name) => 'assets/audio/score/' + name),
  ...[
    'wind.ogg',
    'birds_dawn.ogg',
    'crickets.ogg',
    'stream_brook.ogg',
    'waves_calm.ogg',
    'crowd.ogg',
    'wheel.ogg',
    'leaves.ogg',
  ].map((name) => 'assets/audio/ambience/' + name),
  ...[
    'beam',
    'latch',
    'pot',
    'metal',
    'water',
    'resolve',
    'friend',
    'light',
    'seed-gather',
    'growth',
    'goodbye',
    'snail-1',
    'snail-2',
    'leaf-1',
    'soil-1',
    'wrap',
    'gear',
    'touch',
  ].map((name) => 'assets/audio/foley/' + name + '.ogg'),
  ...[
    'steps-grass.wav',
    'steps-soil.wav',
    'steps-stone.wav',
    'steps-wood.wav',
  ].map((name) => 'assets/audio/foley/' + name),
  'assets/films/opening.mp4',
  'assets/films/return-home.mp4',
  'assets/films/return-last.jpg',
  'assets/title/snail-garden.webp',
  ...[
    'assets/buildings/street/teapot_inn.glb',
    'assets/buildings/street/teapot_inn.bc1.glb',
    'assets/buildings/street/matchbox_store.glb',
    'assets/buildings/street/matchbox_store.bc1.glb',
    'assets/buildings/street/acorn_lantern-geometry.glb',
    'assets/buildings/street/village_market-geometry.glb',
  ],
];

addPath('index.html', 'origin entry');
for (const path of explicit) addPath(path, 'runtime-assembled path');

await mkdir(root, { recursive: true });
await runWorkers(8);

let glbQueue = [...records.values()]
  .filter((record) => record.included && record.path.endsWith('.glb'))
  .map((record) => record.path);
const inspectedGlb = new Set();
while (glbQueue.length) {
  const nextGlb = [];
  for (const path of glbQueue) {
    if (inspectedGlb.has(path)) continue;
    inspectedGlb.add(path);
    const bytes = await readFile(join(root, path));
    for (const dependency of parseGlbUris(path, bytes)) {
      addPath(dependency, path);
      if (dependency.endsWith('.glb')) nextGlb.push(dependency);
    }
  }
  if (queue.length) await runWorkers(8);
  glbQueue = nextGlb;
}

const manifest = {
  version: 1,
  origin,
  capturedAt: new Date().toISOString(),
  totalIncludedBytes: [...records.values()]
    .filter((record) => record.included)
    .reduce((total, record) => total + record.bytes, 0),
  includedFiles: [...records.values()].filter((record) => record.included)
    .length,
  skippedFiles: [...records.values()].filter((record) => !record.included)
    .length,
  records: [...records.values()].sort((a, b) => a.path.localeCompare(b.path)),
};
await writeFile(
  join(root, 'capture-manifest.json'),
  JSON.stringify(manifest, null, 2) + '\n',
);
console.log(
  `captured ${manifest.includedFiles} files (${manifest.totalIncludedBytes} bytes), skipped ${manifest.skippedFiles}`,
);
