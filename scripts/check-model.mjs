// Consistency checks of the model data against the drawings.
import * as B from '../src/data/building.js'; import { rackBays, interiorSolids } from '../src/model/solids.js';
let bad = 0; const ok = (n, a, b) => { const p = a === b; if (!p) bad++; console.log((p ? 'ok   ' : 'FAIL ') + n + ': ' + a + (p ? '' : ' expected ' + b)); };
const bays = rackBays(), n = (k, s) => bays.filter((b) => b.k === k && !!b.short === s).length, cap = (k) => (2 * n(k, false) + n(k, true)) * (B.RACKS[k].levels + 1);
ok('Area A bays', n('A', false), 105); ok('Area A pallets', cap('A'), 1050); ok('Area B bays', n('B', false), 48); ok('Area B pallets', cap('B'), 288);
ok('Area C full bays', n('C', false), 105); ok('Area C short bays', n('C', true), 6); ok('Area C pallets', cap('C'), 864);
ok('Grid width', B.GRID_X.at(-1), 366); ok('Grid depth', B.GRID_Y.at(-1), 185); ok('Dock doors', B.DRY_DOCKS.length + B.COLD_DOCKS.length, 14);
// racks must not pass through walls
let hit = []; const S = interiorSolids().flatMap((w) => w.s); for (const r of bays) for (const s of S) if (r.x + .1 < s.x1 && r.x + r.w - .1 > s.x0 && r.y + .1 < s.y1 && r.y + r.d - .1 > s.y0) hit.push([r.k, r.x.toFixed(1), r.y.toFixed(1), JSON.stringify(s)]);
ok('Racks clear of walls', hit.length, 0); hit.slice(0, 5).forEach((h) => console.log(h.join(' ')));
process.exit(bad ? 1 : 0);
