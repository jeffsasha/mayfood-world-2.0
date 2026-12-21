import * as THREE from 'three'; import { ZONES } from './data/building.js'; import { SPOTS } from './walk.js'; import { ANGLES } from './angles.js';
const $ = (s) => document.querySelector(s), X = (x) => x - 183, Z = (y) => 92.5 - y;
const I = { rot: 'M20.5 12c0 2.2-3.8 4-8.5 4s-8.5-1.8-8.5-4 3.8-4 8.5-4c2.2 0 4.2.4 5.7 1M15 6.4l2.9 2.5-3.2 1.7M12 3v18', light: 'M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.5 1.5M17.2 17.2l1.5 1.5M18.7 5.3l-1.5 1.5M6.8 17.2l-1.5 1.5', reset: 'M4 12a8 8 0 1 0 2.6-5.9M4 4v4.5h4.5', full: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', close: 'M6 6l12 12M18 6L6 18' };
const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${I[k]}"/></svg>`;
export class UI {
  constructor(app) {
    this.app = app;
    $('#modes').innerHTML = Object.entries(app.MODES).map(([k, m]) => `<button data-m="${k}">${m.label}</button>`).join(''); $('#modes').onclick = (e) => { const b = e.target.closest('button'); if (b) app.setMode(b.dataset.m); };
    const t = (id, icon, label) => `<button id="${id}" aria-label="${label}" title="${label}">${svg(icon)}</button>`; $('#tools').innerHTML = t('t-rot', 'rot', 'Auto rotate') + t('t-panel', 'light', 'Light and graphics') + t('t-reset', 'reset', 'Reset view') + t('t-full', 'full', 'Full screen');
    if (!document.documentElement.requestFullscreen) $('#t-full').remove(); else $('#t-full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {});
    $('#t-rot').onclick = () => app.setRotate(!app.orbit.enabled, true); $('#t-reset').onclick = () => app.reset(); $('#t-panel').onclick = () => { const p = $('#panel'); p.hidden = !p.hidden; if (!p.hidden && app.mobile) app.select(null); $('#t-panel').setAttribute('aria-pressed', !p.hidden); };
    const sl = (id, l, a, b, s) => `<label class="sl"><span>${l}</span><output id="o-${id}"></output><input type="range" id="${id}" min="${a}" max="${b}" step="${s}"></label>`;
    $('#panel').innerHTML = `<h2>Light</h2><div id="envs">${Object.entries(app.PRESETS).map(([k, p]) => `<button data-e="${k}">${p.label}</button>`).join('')}</div>${sl('li', 'Interior lights', 0, 2, .05)}<h2>Graphics</h2><div id="qual">${Object.entries(app.QUALITY).map(([k, p]) => `<button data-q="${k}" title="${p.note}">${p.label}</button>`).join('')}</div>`;
    $('#qual').onclick = (e) => { if (e.target.dataset.q) app.setQuality(e.target.dataset.q, true); };
    $('#envs').onclick = (e) => { if (e.target.dataset.e) app.setPreset(e.target.dataset.e); };
    $('#li').oninput = (e) => { app.setInterior(+e.target.value); this.sync(); };
    $('#spots').innerHTML = Object.entries(SPOTS).map(([k, s]) => `<button data-s="${k}">${s[0]}</button>`).join(''); $('#spots').onclick = (e) => { const s = e.target.dataset.s; if (s) { app.walk.start(s); app.invalidate(); this.sync(); } };
    $('#angles').innerHTML = Object.entries(ANGLES).map(([k, a]) => `<button data-a="${k}">${a.label}</button>`).join(''); $('#angles').onclick = (e) => { const k = e.target.dataset.a; if (k) app.angles.go(k); };
    const j = $('#joy'), kn = j.firstElementChild; let id = null; const mv = (e) => { const r = j.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; const l = Math.max(1, Math.hypot(x, y)); x /= l; y /= l; app.walk.joy = [x, y]; kn.style.transform = `translate(${x * 34}px,${y * 34}px)`; }, end = () => { id = null; app.walk.joy = [0, 0]; kn.style.transform = ''; }; j.onpointerdown = (e) => { id = e.pointerId; j.setPointerCapture(id); mv(e); }; j.onpointermove = (e) => { if (e.pointerId === id) mv(e); }; j.onpointerup = j.onpointercancel = end;
    addEventListener('keydown', (e) => { if (e.key === 'Escape') app.select(null); });
    // labels, priority order
    const L = $('#labels'), add = (cls, html, p, o = {}) => { const el = document.createElement(o.id ? 'button' : 'span'); el.className = 'lb ' + cls; el.innerHTML = html; if (o.id) el.onclick = () => app.focus(o.id); L.append(el); return { el, p: new THREE.Vector3(...p), cls, ...o }; };
    this.L = [...ZONES.filter((z) => z.major || z.temp || z.ext).map((z) => add('zone', `<b>${z.name}</b>${z.temp ? `<i>${z.temp}</i>` : z.cap ? `<i>${z.cap}</i>` : ''}`, [X(z.at[0]), z.ext ? -2 : z.h + 1, Z(z.at[1])], { id: z.id, major: z.major }))];
    this.L.sort((a, b) => !!b.major - !!a.major); this.v = new THREE.Vector3();
  }
  sync() {
    const a = this.app, s = a.s; document.querySelectorAll('#modes button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.m === a.mode)); document.querySelectorAll('#envs button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.e === a.preset)); document.querySelector('#modes [aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); $('#note').textContent = a.mode === 'walk' ? (a.mobile ? 'Drag to look, use the pad to walk' : 'Drag to look. W A S D to walk, Shift to move faster') : a.mode === 'cutaway' && ANGLES[a.angles?.k]?.note ? ANGLES[a.angles.k].note : a.mode === 'cutaway' ? (() => { const c = [['front', 'street'], ['side1', 'west'], ['rear', 'dock'], ['side9', 'east']].filter(([k]) => s[k] < 10).map((q) => q[1]); return c.length ? `Roof removed, ${c.length > 1 ? c.slice(0, -1).join(', ') + ' and ' + c.at(-1) : c[0]} wall${c.length > 1 ? 's' : ''} cut at 3 ft` : 'Roof removed'; })() : a.MODES[a.mode].note;
    const set = (id, v, t) => { $('#' + id).value = v; $('#o-' + id).textContent = t; }; set('li', a.interior, Math.round(a.interior * 100) + '%');
    $('#t-rot').setAttribute('aria-pressed', a.orbit.enabled); document.querySelectorAll('#qual button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.q === a.quality)); $('#walkui').hidden = a.mode !== 'walk'; $('#angles').hidden = a.mode !== 'cutaway'; document.querySelectorAll('#angles button').forEach((b) => { const on = b.dataset.a === a.angles?.k; if (on && b.getAttribute('aria-pressed') !== 'true') b.scrollIntoView({ block: 'nearest', inline: 'center' }); b.setAttribute('aria-pressed', on); }); document.querySelectorAll('#spots button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.s === a.walk.spot));
  }
  zone(z) { const c = $('#card'); c.hidden = !z; if (!z) return; c.innerHTML = `<button class="x" aria-label="Close">${svg('close')}</button>${z.no ? `<p class="no">${/^\d/.test(z.no) ? 'Room ' : ''}${z.no}</p>` : ''}<h2>${z.name}</h2>${z.temp || z.cap ? `<p class="big">${z.temp || z.cap}</p>` : ''}<p>${z.text}</p>${z.facts?.length ? `<dl>${z.facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>` : ''}<p class="src">${z.src}</p>`; c.querySelector('.x').onclick = () => this.app.select(null); }
  labels(cam, [w, h]) {
    const a = this.app, on = a.s.labels && (a.angles.k === 'overview' || a.angles.k === 'zone'), top = a.mobile ? 104 : 60, used = [], v = this.v;
    for (const l of this.L) {
      let show = on && !(a.mobile && !l.major);
      if (show) { v.copy(l.p).project(cam); const x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h; show = v.z < 1 && x > 20 && x < w - 20 && y > top && y < h - 90; if (show) { l.w ||= l.el.offsetWidth || 60; l.h ||= l.el.offsetHeight || 20; const r = [x - l.w / 2 - 5, y - l.h / 2 - 3, x + l.w / 2 + 5, y + l.h / 2 + 3]; if ((a.mobile && (r[0] < 0 || r[2] > w)) || used.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])) show = false; else { used.push(r); l.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`; } } }
      l.el.classList.toggle('on', show);
    }
  }
}
