// Adaptive resolution with hysteresis. Fed only with the spacing of frames that were actually drawn back to back, so an
// intentional frame-rate cap (30 fps on phones) never reads as slowness. Thresholds are relative to the target frame time.
// Levels run from best (0) to cheapest; phones (their own light renderer) step down in resolution, then to a steady 30 fps.
export class Adapt {
  constructor() { this.levels = [{ dpr: 1, ao: 1 }]; this.i = 0; this.reset(0); this.block = []; this.hold = []; }
  set(levels, start = 0, fps = 60) { this.levels = levels; this.fps = fps; this.i = Math.min(start, levels.length - 1); this.block = levels.map(() => 0); this.hold = levels.map(() => 30000); this.reset(0); return this.levels[this.i]; }
  reset(now) { this.t = now; this.n = 0; this.ema = 0; this.miss = 0; }
  get level() { return this.levels[this.i]; }
  // interval: ms between this drawn frame and the previous one. Returns the new level when it changes, else null.
  frame(now, interval, fps = this.fps) {
    if (fps !== this.fps) { this.fps = fps; this.reset(now); } const T = 1000 / fps; if (interval > 250) return null; if (this.n++ < 8) { this.t = now; return null; } // settle after a change
    const v = Math.min(interval, T * 3); this.ema = this.ema ? this.ema + (v - this.ema) * .08 : v; this.miss += v > T * 1.35 ? 1 : -.25; this.miss = Math.max(0, this.miss);
    const span = now - this.t, I = this.i;
    if (span > 1200 && I < this.levels.length - 1 && (this.ema > T * 1.22 || this.miss > 12)) {
      this.block[I] = now + this.hold[I]; this.hold[I] = Math.min(this.hold[I] * 3, 600000); // stay off the level that failed for a while, longer each time
      this.i++; this.up = 0; this.reset(now); return this.level; }
    if (span > 4000 && I > 0 && this.ema < T * 1.08 && this.miss < 2 && now >= this.block[I - 1]) { this.i--; this.up = now; this.reset(now); return this.level; }
    return null; }
  // Desktop presets keep every effect; the desktop Performance preset gives up ambient occlusion before resolution.
  static ladder(Q, mobile, deviceDpr) {
    if (mobile) { const top = Math.min(deviceDpr || 1, Q.dpr), l = [1, .84, .68, .56].map((k) => Math.max(Math.min(1, top), +(top * k).toFixed(2))); return { levels: [...[...new Set(l)].map((dpr) => ({ dpr, ao: 1, fps: 60 })), { dpr: l[2], ao: 1, fps: 30 }, { dpr: .8, ao: 1, fps: 30 }], start: Math.min(1, new Set(l).size - 1) }; } // phones have no effects to give up: resolution first, then an even 30 fps
    if (Q.fps < 60) { const top = Math.min(deviceDpr || 1, Math.max(1.5, Q.dpr)), l = [[top, 1], [Math.min(top, 1.3), 1], [Math.min(top, 1.3), 0], [Math.min(top, 1.15), 0], [Math.min(top, 1), 0], [Math.min(top, .85), 0]];
      const out = []; for (const [dpr, ao] of l) if (!out.some((o) => o.dpr === dpr && o.ao === ao)) out.push({ dpr, ao }); return { levels: out, start: Math.min(1, out.length - 1) }; }
    const top = Math.min(Q.dpr, Math.min(deviceDpr || 1, 2)); /* as before: never above the screen's own density */ return { levels: [1, .86, .74, .62].map((k) => ({ dpr: +(top * k).toFixed(3), ao: 1 })), start: 0 };
  }
}
