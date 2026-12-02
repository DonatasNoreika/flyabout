// Žaidimo surinkimas: game.js (+ pastatų gija) ir versijos numeris index.html faile,
// kad naršyklės po atnaujinimo visada parsisiųstų naujus failus (?v=...).
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';

const d = new Date(), p = (n) => String(n).padStart(2, '0');
const ver = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
const common = { bundle: true, format: 'iife', minify: true, target: 'es2020', legalComments: 'none' };

await build({ ...common, entryPoints: ['src/worker.js'], outfile: 'build/worker.txt' });
await build({ ...common, entryPoints: ['src/main.js'], outfile: 'game.js', loader: { '.txt': 'text' }, define: { __VERSION__: JSON.stringify(ver) } });

for (const f of ['index.html', 'test.html']) {
  let html;
  try { html = readFileSync(f, 'utf8'); } catch { continue; }
  html = html.replace(/(style\.css|game\.js)(\?v=[\w-]+)?"/g, `$1?v=${ver}"`);
  writeFileSync(f, html);
}
console.log('Versija', ver);
