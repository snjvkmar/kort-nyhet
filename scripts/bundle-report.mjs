// Production build of the browser bundles, then the 10 largest modules per JS chunk.
// Usage: npm run size. No extra dependency: a Vite plugin reads Rolldown's module info.
import { build } from 'vite';
import { gzipSync } from 'node:zlib';
const rows = [];
await build({
  logLevel: 'error',
  plugins: [{
    name: 'size-report',
    generateBundle(_, bundle) {
      if (this.environment?.name !== 'client') return;
      for (const c of Object.values(bundle)) {
        if (c.type !== 'chunk') continue;
        for (const [id, m] of Object.entries(c.modules)) {
          
          rows.push({ chunk: c.fileName.replace(/^assets\//, ''), id: id.replace(process.cwd() + '/', '').replace(/\?.*/, ''), raw: m.renderedLength, gz: gzipSync(m.code ?? '').length });
        }
      }
    },
  }],
});
const byChunk = {};
for (const r of rows) (byChunk[r.chunk] ??= []).push(r);
for (const [k, v] of Object.entries(byChunk)) {
  v.sort((a, b) => b.raw - a.raw);
  console.log(`\n${k}`);
  for (const r of v.slice(0, 10)) console.log(`  ${(r.raw / 1024).toFixed(1).padStart(6)} kB  (~${(r.gz / 1024).toFixed(1)} kB gz alone)  ${r.id}`);
}
