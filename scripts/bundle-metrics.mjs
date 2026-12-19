import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const dir = fileURLToPath(new URL('../dist/assets/', import.meta.url));
const rows = readdirSync(dir).filter(name => /\.(js|css)$/.test(name)).map(name => {
  const data = readFileSync(join(dir, name));
  return { name, bytes: data.length, gzipBytes: gzipSync(data).length };
});
const summary = ext => {
  const files = rows.filter(row => row.name.endsWith(ext));
  return { count: files.length, bytes: files.reduce((n, x) => n + x.bytes, 0),
    gzipBytes: files.reduce((n, x) => n + x.gzipBytes, 0),
    largest: [...files].sort((a, b) => b.bytes - a.bytes).slice(0, 5) };
};
if (!rows.some(row => /^index-.*\.js$/.test(row.name))) throw Error('Production entry missing');
console.log('CMP_BUNDLE_METRICS ' + JSON.stringify({ sha: process.env.GITHUB_SHA ?? null,
  js: summary('.js'), css: summary('.css'), scope: 'all emitted assets; not initial transfer or page latency' }));
