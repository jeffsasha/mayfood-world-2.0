// Writes public/models/sizes.json (bytes per model) so the page can show real download progress. Runs before every build.
import { readdirSync, statSync, writeFileSync } from 'node:fs';
const d = new URL('../public/models/', import.meta.url), o = {}; for (const f of readdirSync(d)) if (f.endsWith('.glb')) o[f.slice(0, -4)] = statSync(new URL(f, d)).size;
writeFileSync(new URL('sizes.json', d), JSON.stringify(o)); console.log(`sizes.json: ${Object.keys(o).length} models, ${(Object.values(o).reduce((a, b) => a + b, 0) / 1048576).toFixed(2)} MB`);
