// Simulates the adaptive-resolution controller on a 60 Hz display with GPUs of different speeds.
// Run: node scripts/check-adapt.mjs
import { Adapt } from '../src/adapt.js'; import { QUALITY, PHONE } from '../src/quality.js';
const VS = 1000 / 60; let fail = 0;
function run(name, gpu, { fps = 60, Q = PHONE.balanced, offer = 60, mobile = true, secs = 300, dev = 3 } = {}) {
  const a = new Adapt(), { levels, start } = Adapt.ladder(Q, mobile, dev); a.set(levels, start, fps); let now = 0, changes = 0, last = 0; const seen = new Map(), target = () => Math.min(fps, offer, a.level.fps || 60);
  while (now < secs * 1000) { const L = a.level, T = 1000 / target(), cost = gpu(L), slots = Math.max(Math.ceil(T / VS - .01), Math.ceil(cost / VS)), iv = slots * VS; now += iv; if (a.frame(now, iv, target())) { changes++; last = now; } seen.set(a.i, (seen.get(a.i) || 0) + iv); }
  const L = a.level, fpsOut = 1000 / Math.max(1000 / target(), Math.ceil(gpu(L) / VS) * VS); return { name, final: `dpr ${L.dpr} ao ${L.ao}`, fps: +fpsOut.toFixed(1), changes, settledAt: +(last / 1000).toFixed(1) };
}
// rendering cost model: fixed part + part that scales with pixel count (390x844 css px) + ambient occlusion share
const phone = (base, perMp, ao = .3) => (L) => base + perMp * (390 * 844 * L.dpr * L.dpr / 1e6) * (1 + (L.ao ? ao : 0));
const rows = [run('fast phone', phone(2, 6)), run('mid phone (20 ms at dpr 1)', phone(6, 40)), run('slow phone (32 ms at dpr 1)', phone(8, 70)), run('very slow phone', phone(14, 120)), run('noisy mid phone', (L) => phone(6, 40)(L) * (.85 + Math.random() * .4)), run('fast phone, Ultra', phone(2, 2), { Q: PHONE.ultra }), run('fast phone, Performance', phone(2, 4), { Q: PHONE.performance }), run('Low Power Mode, 30 offered', phone(4, 8), { offer: 30 }),
  run('desktop High, fast GPU, 60 fps', (L) => 3 + 6 * L.dpr * L.dpr, { fps: 60, Q: QUALITY.high, mobile: false, dev: 2 }), run('desktop High, 1x screen', (L) => 3 + 6 * L.dpr * L.dpr, { fps: 60, Q: QUALITY.high, mobile: false, dev: 1 }), run('desktop High, weak GPU', (L) => 6 + 14 * L.dpr * L.dpr, { fps: 60, Q: QUALITY.high, mobile: false, dev: 2 })];
console.table(rows);
const r = Object.fromEntries(rows.map((x) => [x.name, x]));
const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };
ok(r['fast phone'].final === 'dpr 2 ao 1' && r['fast phone'].fps > 59, 'fast phone should reach full sharpness at 60 fps'); ok(r['fast phone, Ultra'].final === 'dpr 3 ao 1', 'Ultra reaches the full screen density'); ok(r['Low Power Mode, 30 offered'].final === 'dpr 2 ao 1', 'a 30 fps display is not mistaken for slowness');
ok(r['mid phone (20 ms at dpr 1)'].fps >= 29.9, 'mid phone holds 30 fps'); ok(rows.every((x) => x.changes <= 10), 'quality changes should settle (hysteresis)');
ok(r['desktop High, fast GPU, 60 fps'].final.startsWith('dpr 1.5'), 'desktop High keeps its resolution'); ok(r['desktop High, 1x screen'].final.startsWith('dpr 1 '), 'no supersampling past a 1x screen');
// the old rule: any average interval over 22 ms with activity on lowered resolution, so a steady 30 fps cap always fell to 0.55
{ let dpr = 1, avg = 14, n = 0; for (let f = 0; f < 3000; f++) { avg += (2 * VS - avg) * .08; if (n++ > 40) { if (avg > 22 && dpr > .55) { dpr = Math.max(.55, dpr * .86); n = 0; } } } console.log(`old rule, fast phone at a steady 30 fps: dpr ${dpr}`); }
console.log(fail ? `${fail} failed` : 'ok   adaptive resolution'); process.exit(fail ? 1 : 0);
