// Phones and tablets get their own light path: small models, one short shader, no effect passes, no moving shadow maps.
// `?lite=1` / `?lite=0` forces it on or off for testing.
import * as THREE from 'three';
const q = new URLSearchParams(location.search).get('lite');
export const LITE = q !== null ? q !== '0' : matchMedia('(max-width: 800px), (pointer: coarse)').matches;
if (LITE) {
  // the desktop grade (saturation, AgX, contrast) folded into the material shader, so the picture needs no second pass
  const C = THREE.ShaderChunk; C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `vec3 CustomToneMapping( vec3 color ) { color += (dot(color, vec3(.3333)) - color) * -.189; color = AgXToneMapping(max(color, 0.));
    color = mix(color * 12.92, 1.055 * pow(max(color, 1e-5), vec3(.41667)) - .055, step(.0031308, color)); color = clamp((color - .5) / .9 + .5, 0., 1.); return mix(color / 12.92, pow((color + .055) / 1.055, vec3(2.4)), step(.04045, color)); }`);
  // one bilinear shadow lookup (4 taps) instead of the 17-tap soft filter
  C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace(/shadow = texture2DCompare\( shadowMap, shadowCoord\.xy, shadowCoord\.z \);/, `vec2 sq = shadowCoord.xy * shadowMapSize - .5, sf = fract(sq), sb = (floor(sq) + .5) / shadowMapSize, st = 1. / shadowMapSize;
    shadow = mix(mix(texture2DCompare(shadowMap, sb, shadowCoord.z), texture2DCompare(shadowMap, sb + vec2(st.x, 0.), shadowCoord.z), sf.x), mix(texture2DCompare(shadowMap, sb + vec2(0., st.y), shadowCoord.z), texture2DCompare(shadowMap, sb + st, shadowCoord.z), sf.x), sf.y);`);
}
// draws straight to the canvas; stands in for the effect composer
export const direct = (renderer, scene, camera, dpr) => ({ c: { multisampling: 0, setSize(w, h) { renderer.setDrawingBufferSize(w, h, dpr()); }, render() { renderer.render(scene, camera); } }, a: null, bloom: null });
