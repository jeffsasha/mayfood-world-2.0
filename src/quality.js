// Quality presets. `auto` in main.js picks a starting point and only ever lowers resolution while moving.
export const QUALITY = {
  performance: { label: 'Performance', note: 'Phones and older laptops', dpr: 1, msaa: 0, ao: 'Low', aoHalf: 1, sun: 2048, dyn: 1024, top: 1024, refl: 0, tex: { std: 512, big: 512 }, aniso: 2, bloom: 0, fps: 30, detail: .8, lod: 60 },
  balanced: { label: 'Balanced', note: 'Most laptops', dpr: 1.25, msaa: 2, ao: 'Low', aoHalf: 1, sun: 4096, dyn: 2048, top: 1024, refl: 0, tex: { std: 512, big: 1024 }, aniso: 4, bloom: 0, fps: 60, detail: 1, lod: 90 },
  high: { label: 'High', note: 'Recent desktops and laptops', dpr: 1.5, msaa: 4, ao: 'Medium', aoHalf: 0, sun: 6144, dyn: 4096, top: 2048, refl: .5, tex: { std: 1024, big: 2048 }, aniso: 8, bloom: 1, fps: 60, detail: 1, lod: 130 },
  ultra: { label: 'Ultra', note: 'Dedicated or high-end graphics', dpr: 2, msaa: 4, ao: 'High', aoHalf: 0, sun: 8192, dyn: 4096, top: 2048, refl: 1, tex: { std: 1024, big: 4096 }, aniso: 16, bloom: 1, fps: 60, detail: 1, lod: 220 },
};
export function detect(mobile, renderer) {
  const saved = (() => { try { return localStorage.getItem('mf-quality'); } catch { return null; } })(); if (QUALITY[saved]) return saved; if (mobile) return 'performance';
  const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'), n = String(x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  if (/swiftshader|llvmpipe|software/i.test(n)) return 'performance'; if (/intel(?!.*arc)/i.test(n) || /Apple M1\b(?! (Pro|Max|Ultra))/i.test(n)) return 'balanced'; return 'high';
}

// what the quality buttons mean on a phone. All aim for 60 fps; they differ in sharpness only
export const PHONE = {
  performance: { dpr: 1.5, fps: 60, sun: 1024, tex: { std: 256, big: 512 }, aniso: 2 },
  balanced: { dpr: 2, fps: 60, sun: 2048, tex: { std: 256, big: 512 }, aniso: 4 },
  high: { dpr: 2.5, fps: 60, sun: 2048, tex: { std: 512, big: 1024 }, aniso: 4 },
  ultra: { dpr: 3, fps: 60, sun: 4096, tex: { std: 512, big: 1024 }, aniso: 8 },
};
