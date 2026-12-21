// Writes sizes.json (bytes per model) for the desktop and phone sets so the page can show real download progress. Runs before every build.
import { readdirSync, statSync, writeFileSync } from 'node:fs';
for (const p of ['../public/models/', '../public/models/lite/']) { const d = new URL(p, import.meta.url), o = {}; for (const f of readdirSync(d)) if (f.endsWith('.glb')) o[f.slice(0, -4)] = statSync(new URL(f, d)).size;
  writeFileSync(new URL('sizes.json', d), JSON.stringify(o)); console.log(`${p.slice(10)}sizes.json: ${Object.keys(o).length} models, ${(Object.values(o).reduce((a, b) => a + b, 0) / 1048576).toFixed(2)} MB`); }
