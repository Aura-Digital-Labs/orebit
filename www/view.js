/*
 * Copyright (c) 2026 Aura Digital Labs
 * SPDX-License-Identifier: MIT
 */

// Drawing, sound, controls and saving. Game rules live in core.js.
{
const { CELL, SLOTS, WEAPONS } = Core, TAU = Math.PI * 2, KEY = 'orebit.save';
const $ = id => document.getElementById(id), rand = (a, b) => a + Math.random() * (b - a);
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// c = crust, crust alt, mantle, inner, deep, armour ring
const WORLDS = [
  { bg: '#080f1e', panel: '#101b32', card: '#172846', dim: '#9aaaca', accent: '#ffc96b', c: ['#789bd1', '#5c7fb6', '#405f91', '#28446f'] },
  { bg: '#09152a', panel: '#102543', card: '#19375d', dim: '#9cb9d8', accent: '#69d6c6', c: ['#7fcfc9', '#5da8af', '#40798f', '#2d5278'] },
  { bg: '#100e27', panel: '#1a1740', card: '#29215c', dim: '#b2abd3', accent: '#a993ff', c: ['#aaa0f2', '#837bd1', '#5d5aa4', '#3a3e78'] },
  { bg: '#0b182c', panel: '#122b4b', card: '#1b3e67', dim: '#a6c2de', accent: '#79a7ff', c: ['#8fc4f2', '#659ad0', '#4772ac', '#2f4f82'] },
  { bg: '#15122b', panel: '#211b49', card: '#38296c', dim: '#c0b6df', accent: '#f0ae67', c: ['#d7b46f', '#aa815b', '#765668', '#4c3c77'] },
  { bg: '#171129', panel: '#251945', card: '#3d2862', dim: '#c8afd6', accent: '#f48ba8', c: ['#dda3bd', '#a96f9d', '#754d83', '#4d3b69'] },
];
const BOSS = { bg: '#150d2a', panel: '#241447', card: '#41256d', dim: '#c7b2ea', accent: '#ff9b6f', c: ['#eadbff', '#c6b2e8', '#966fc0', '#5f3d8f'], ring: '#8d7f86' };
const world = n => Core.isBoss(n) ? BOSS : WORLDS[Math.floor((n - 1) / 3) % WORLDS.length];

const ICON = [
  '<rect x="9" y="2" width="6" height="12" rx="1.5"/><rect x="5" y="13" width="14" height="9" rx="2.5"/>',
  '<rect x="11" y="1" width="2" height="12"/><path d="M7 11h10l2 11H5z"/><rect x="8" y="4" width="8" height="2" rx="1"/>',
  '<path d="M12 1c3 3 4 6 4 9v7H8v-7c0-3 1-6 4-9z"/><path d="M8 13l-4 6h4zM16 13l4 6h-4z"/><rect x="10" y="18" width="4" height="5" rx="1"/>',
  '<rect x="7" y="1" width="3" height="16" rx="1"/><rect x="14" y="1" width="3" height="16" rx="1"/><rect x="5" y="15" width="14" height="7" rx="2"/>',
  '<path d="M14 1L5 13h6l-2 10 10-13h-6z"/>',
  '<circle cx="12" cy="12" r="5"/><path d="M12 0l2 5h-4zM12 24l2-5h-4zM0 12l5-2v4zM24 12l-5-2v4z"/>',
].map(p => `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${p}</svg>`);
const SHOT = ['#fff4e6', '#8ff5ff', '#ffb066', '#d7c8ff', '#a8fbff', '#ff9bd2'];

const SUF = ['', 'K', 'M', 'B', 'T'];
function fmt(v) {
  if (v < 1000) return String(Math.floor(v));
  const e = Math.floor(Math.log10(v) / 3 + 1e-9), m = v / Math.pow(1000, e);
  let s = SUF[e]; if (s === undefined) { const k = e - 5; s = k < 676 ? String.fromCharCode(97 + Math.floor(k / 26), 97 + k % 26) : 'e' + e * 3; }
  return (m >= 100 ? Math.floor(m) : m >= 10 ? m.toFixed(1) : m.toFixed(2)) + s;
}

// ---- saving ----
let raw = null; try { raw = localStorage.getItem(KEY); } catch (e) {}
const G = Core.create(Core.load(raw));
let wiping = false;
function save() { if (wiping) return; G.S.last = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(G.S)); } catch (e) {} }
setInterval(save, 5000);

// ---- sound ----
let ac = null, out = null; const heard = {};
function tone(kind, f, len, vol, slide = 0, type = 'square') {
  if (!ac || G.S.mute) return;
  const t = ac.currentTime; if (t - (heard[kind] || 0) < 0.055) return; heard[kind] = t;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(out); o.start(t); o.stop(t + len);
}
addEventListener('pointerdown', () => {
  if (!ac) try { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = 0.35;
    const lp = ac.createBiquadFilter(); lp.frequency.value = 2400; out.connect(lp).connect(ac.destination); } catch (e) {}
  if (ac && ac.state === 'suspended') ac.resume();
}, true);
const buzz = ms => { if (!G.S.mute) OrebitPlatform.haptic(ms); };
const track = (name, props) => OrebitPlatform.track(name, props);

// ---- view state ----
const cv = $('cv'), cx = cv.getContext('2d');
let W = 0, H = 0, D = 1, shake = 0, flash = 0;
const cam = { x: 0, y: 0, ox: 0, oy: 0, z: 1, out: 0 };
const bits = [], fx = [], trail = [], stars = [];
for (let i = 0; i < 110; i++) stars.push({ x: Math.random(), y: Math.random(), d: [0.12, 0.25, 0.45][i % 3], s: [2, 3, 4][i % 3] });
function size() { D = Math.min(devicePixelRatio || 1, 2.5); const r = $('stage').getBoundingClientRect(); W = r.width; H = r.height; cv.width = W * D; cv.height = H * D; }
new ResizeObserver(size).observe($('stage')); size();

function bit(x, y, col, v, life, s) { if (bits.length < 700) { const a = Math.random() * TAU, q = rand(0.3, 1) * v; bits.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, col, life, max: life, s, r: rand(0, 6), vr: rand(-6, 6) }); } }
function toast(t) { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => $('toast').classList.remove('on'), 2600); }
const blockCol = (w, c) => c.ore ? '#ffffff' : c.layer === 4 ? w.ring || '#999' : w.c[c.layer];
const colorCache = new Map();
function rgb(hex) {
  if (colorCache.has(hex)) return colorCache.get(hex);
  const n = parseInt(hex.slice(1), 16), out = { r: n >> 16 & 255, g: n >> 8 & 255, b: n & 255 };
  colorCache.set(hex, out); return out;
}
function tint(hex, target, amount) {
  const a = rgb(hex), b = rgb(target), t = Math.max(0, Math.min(1, amount));
  return `rgb(${Math.round(a.r + (b.r - a.r) * t)},${Math.round(a.g + (b.g - a.g) * t)},${Math.round(a.b + (b.b - a.b) * t)})`;
}
function shade(hex, amount) { return tint(hex, amount < 0 ? '#050b18' : '#ffffff', Math.abs(amount)); }

function events() {
  const w = world(G.P.n);
  for (const e of G.ev) {
    if (e.t === 'break') {
      const col = blockCol(w, e); for (let i = 0; i < (e.ore ? 14 : 5); i++) bit(e.x, e.y, col, e.ore ? 190 : 120, rand(0.3, 0.7), rand(3, 8));
      if (e.ore) { fx.push({ t: 'text', x: e.x, y: e.y, s: '+' + fmt(e.coins), life: 1.1, max: 1.1 }); tone('ore', 880, 0.22, 0.4, 700, 'triangle'); }
      else tone('break', rand(150, 230), 0.07, 0.2, -90);
    } else if (e.t === 'spark') bit(e.x, e.y, SHOT[0], 70, 0.18, 4);
    else if (e.t === 'boom') { fx.push({ t: 'boom', x: e.x, y: e.y, r: e.r, life: 0.32, max: 0.32, col: e.nova ? SHOT[5] : SHOT[2] }); tone('boom', e.nova ? 90 : 130, 0.2, 0.4, -70, 'sawtooth'); if (e.nova) shake = Math.max(shake, 3); }
    else if (e.t === 'rail') { fx.push({ t: 'rail', ...e, t: 'rail', life: 0.22, max: 0.22 }); tone('rail', 700, 0.14, 0.18, -560, 'sawtooth'); }
    else if (e.t === 'arc') { fx.push({ t: 'arc', pts: e.pts, life: 0.16, max: 0.16 }); tone('arc', rand(900, 1300), 0.06, 0.12, -500); }
    else if (e.t === 'burst') {
      for (const c of e.rest) if (Math.random() < 0.75) { const a = Math.atan2(c.y, c.x) + rand(-0.3, 0.3), v = rand(90, 420); if (bits.length < 1100) bits.push({ x: c.x, y: c.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, col: blockCol(w, c), life: rand(0.9, 1.8), max: 1.8, s: CELL * rand(0.5, 0.9), r: 0, vr: rand(-7, 7) }); }
      for (let k = 0; k < 3; k++) fx.push({ t: 'boom', x: 0, y: 0, r: 150 + k * 170, life: 0.6 + k * 0.25, max: 0.6 + k * 0.25, col: w.accent });
      fx.push({ t: 'text', x: 0, y: 0, s: '+' + fmt(e.coins), life: 1.8, max: 1.8, big: 1 });
      shake = e.boss ? 16 : 10; flash = 0.5; tone('burst', 150, 0.9, 0.9, -115, 'sawtooth'); tone('burst2', 440, 0.5, 0.35, 440, 'triangle'); buzz(e.boss ? 120 : 45);
    } else if (e.t === 'unlock') { toast(WEAPONS[e.w].name + ' unlocked. Open Drill tools to fit it.'); $('bGuns').classList.add('hot'); track('weapon_unlocked', { weapon: WEAPONS[e.w].id, planet: G.P.n }); }
    else if (e.t === 'warpready') { toast('Warp is ready'); track('warp_ready', { planet: G.P.n }); }
    else if (e.t === 'arrive') { theme(); if (G.P.boss) toast('Boss: break through the armour ring'); save(); }
  }
  G.ev.length = 0;
}
function theme() {
  const w = world(G.P.n), r = document.documentElement.style;
  for (const k of ['bg', 'panel', 'card', 'dim', 'accent']) r.setProperty('--' + k, w[k]);
}

// ---- drawing ----
const box = (x, y, w, h, r) => { cx.beginPath(); cx.roundRect(x, y, w, h, r); cx.fill(); };
function drawPlanet(w, vx0, vy0, vx1, vy1) {
  const P = G.P, R = (P.R + 0.5) * CELL, grow = Math.min(1, P.age / 0.6), q = CELL - 1.5;
  if (P.dead) return;
  cx.fillStyle = 'rgba(255,255,255,.035)';
  for (const k of [34, 74]) { cx.beginPath(); cx.arc(0, 0, R + k * grow, 0, TAU); cx.fill(); }
  const f = P.core.hp / P.core.max, cr = (P.core.r * 2 + 1) * CELL, pulse = 1 + Math.sin(G.time * 5) * 0.05;
  cx.fillStyle = w.accent; cx.globalAlpha = 0.22; box(-cr / 2 - 7, -cr / 2 - 7, cr + 14, cr + 14, 10); cx.globalAlpha = 1;
  const cs = cr * (0.55 + 0.45 * f) * pulse, cd = Math.max(2, cs * .16);
  cx.shadowColor = w.accent; cx.shadowBlur = 18;
  cx.fillStyle = tint(w.accent, '#ffffff', .12 + (1 - f) * .2);
  poly([-cs / 2, -cs / 2 + cd, -cs / 2 + cd, -cs / 2, cs / 2 - cd, -cs / 2, cs / 2, -cs / 2 + cd,
    cs / 2, cs / 2 - cd, cs / 2 - cd, cs / 2, -cs / 2 + cd, cs / 2, -cs / 2, cs / 2 - cd]);
  cx.shadowBlur = 0;
  cx.fillStyle = tint(w.accent, '#06152b', .36 + (1 - f) * .22); box(-cs * .22, -cs * .22, cs * .44, cs * .44, 4);
  cx.fillStyle = '#f7ffff'; cx.globalAlpha = .8 + .2 * f; box(-cs / 5, -cs / 5, cs / 2.5, cs / 2.5, 4); cx.globalAlpha = 1;
  for (const c of P.alive) {
    if (c.x < vx0 || c.x > vx1 || c.y < vy0 || c.y > vy1) { c.hit = 0; continue; }
    const local = Math.max(0, Math.min(1, grow * 1.6 - (Math.hypot(c.x, c.y) / R) * 0.6));
    const hp = Math.max(0, c.hp / c.max), damage = 1 - hp, hit = Math.min(1, c.hit), s = q * local * (0.78 + 0.22 * hp);
    const x = c.x - s / 2, y = c.y - s / 2, depth = Math.max(1.5, s * .18), base = blockCol(w, c);
    const top = tint(base, '#ffffff', Math.min(.68, damage * .42 + hit * .68)), side = shade(base, -.34), edge = shade(base, -.5);
    cx.fillStyle = side; poly([x + s, y, x + s, y + s, x + s - depth, y + s + depth, x + s - depth, y + depth]);
    cx.fillStyle = edge; poly([x, y + s, x + s, y + s, x + s - depth, y + s + depth, x + depth, y + s + depth]);
    cx.fillStyle = top;
    if (hit > .04 || damage > .18) { cx.shadowColor = tint(base, '#ffffff', .8); cx.shadowBlur = 3 + 14 * Math.max(hit, damage * .35); }
    cx.fillRect(x, y, s, s);
    cx.shadowBlur = 0;
    cx.fillStyle = `rgba(255,255,255,${.08 + hit * .28})`; cx.fillRect(x, y, s, Math.max(1, s * .1));
    cx.fillStyle = `rgba(5,12,28,${.13 + (1 - hp) * .08})`; cx.fillRect(x, y + s * .78, s, s * .22);
    cx.strokeStyle = `rgba(220,241,255,${.11 + hit * .22})`; cx.lineWidth = .65; cx.strokeRect(x + .3, y + .3, s - .6, s - .6);
    if (c.tone > 0.72 && !c.ore) { cx.fillStyle = 'rgba(5,12,28,.08)'; cx.fillRect(x, y, s, s); }
    if (c.ore) { cx.fillStyle = tint('#ffc96b', '#fff7d1', hit * .7); cx.shadowColor = '#ffc96b'; cx.shadowBlur = 8 + hit * 8; cx.fillRect(x + s * .28, y + s * .28, s * .44, s * .44); cx.shadowBlur = 0; }
    c.hit = Math.max(0, c.hit - 0.14);
  }
}
function poly(p) { cx.beginPath(); for (let i = 0; i < p.length; i += 2) cx.lineTo(p[i], p[i + 1]); cx.closePath(); cx.fill(); }
function drawShip(w) {
  const s = G.ship;
  cx.save(); cx.translate(s.x, s.y); cx.rotate(s.head);
  const j = 1 + Math.sin(G.time * 40) * 0.12 + Math.abs(s.va) * 0.5;
  // The hull is a compact cursor arrow, with a stepped tail that keeps the voxel language.
  cx.shadowColor = 'rgba(111,238,255,.9)'; cx.shadowBlur = 22;
  cx.fillStyle = '#081528';
  poly([54, 0, -25, -25, -15, -7, -39, -7, -39, 7, -15, 7, -25, 25]);
  cx.shadowBlur = 0;
  cx.strokeStyle = '#e8ffff'; cx.lineWidth = 2.3; cx.lineJoin = 'round'; cx.stroke();
  cx.fillStyle = '#72e7f2';
  poly([43, 0, -21, -19, -11, -4, -29, -4, -29, 3, -8, 3, -16, 17]);
  cx.fillStyle = '#1c4667';
  poly([31, 0, -10, -11, -5, -2, -20, -2, -20, 1, -3, 1, -9, 11]);
  cx.fillStyle = '#f4ffff'; cx.shadowColor = '#b8ffff'; cx.shadowBlur = 12; cx.beginPath(); cx.arc(45, 0, 2.5, 0, TAU); cx.fill(); cx.shadowBlur = 0;
  for (const y of [-8, 8]) {
    cx.fillStyle = '#ff7b9c'; box(-47 - 10 * j, y - 1.6, 14 * j, 3.2, 1.5);
    cx.fillStyle = '#ffd5e0'; box(-46 - 5 * j, y - .7, 8 * j, 1.4, .7);
  }
  cx.fillStyle = '#5dffff'; box(-42 - 9 * j, -1.8, 12 * j, 3.6, 1.8);
  cx.restore();
  for (let i = 0; i < SLOTS; i++) {
    const m = G.mount(i), sl = G.S.slots[i], t = G.turrets[i];
    cx.save(); cx.translate(m.x, m.y);
    cx.fillStyle = sl ? '#193354' : '#536b88'; cx.beginPath(); cx.arc(0, 0, sl ? 7 : 4, 0, TAU); cx.fill();
    if (sl) {
      cx.rotate(t.a); const k = -t.kick * 3; cx.fillStyle = sl.w === 0 ? '#ffc96b' : SHOT[sl.w];
      if (sl.w === 0) box(k, -2, 14, 4, 1.5);
      else if (sl.w === 1) { box(0, -1.5, 15, 3, 1); box(5, -4, 3, 8, 1); }
      else if (sl.w === 2) { box(-3 + k, -5, 12, 4, 1.5); box(-3 + k, 1, 12, 4, 1.5); }
      else if (sl.w === 3) { box(k, -3.5, 18, 2.4, 1); box(k, 1.1, 18, 2.4, 1); }
      else if (sl.w === 4) { box(0, -1.5, 10, 3, 1); cx.beginPath(); cx.arc(11, 0, 3.6, 0, TAU); cx.fill(); }
      else { cx.beginPath(); cx.arc(2 + k, 0, 5.5, 0, TAU); cx.fill(); box(4 + k, -3, 9, 6, 2); }
    }
    cx.restore();
    if (sl && sl.w === 1 && t.beam > 0 && !G.P.dead) {
      const x = m.x + Math.cos(t.a) * 15, y = m.y + Math.sin(t.a) * 15;
      cx.lineCap = 'round'; cx.strokeStyle = SHOT[1]; cx.globalAlpha = 0.3; cx.lineWidth = 7; line(x, y, t.tx, t.ty); cx.globalAlpha = 1; cx.lineWidth = 2.5; line(x, y, t.tx, t.ty);
    }
  }
}
const line = (a, b, c, d) => { cx.beginPath(); cx.moveTo(a, b); cx.lineTo(c, d); cx.stroke(); };
function drawShots() {
  for (const b of G.shots) {
    cx.save(); cx.translate(b.x, b.y); cx.rotate(Math.atan2(b.vy, b.vx)); cx.fillStyle = SHOT[WEAPONS.findIndex(q => q.id === b.w)];
    if (b.w === 'cannon') box(-7, -2, 13, 4, 2);
    else if (b.w === 'missile') { box(-7, -3, 14, 6, 3); cx.fillStyle = '#fff'; box(-13, -1.5, 6, 3, 1.5); }
    else { cx.globalAlpha = 0.3; cx.beginPath(); cx.arc(0, 0, 15, 0, TAU); cx.fill(); cx.globalAlpha = 1; cx.beginPath(); cx.arc(0, 0, 8, 0, TAU); cx.fill(); }
    cx.restore();
  }
}
function drawFx(dt) {
  for (let i = bits.length - 1; i >= 0; i--) {
    const b = bits[i]; b.life -= dt; if (b.life <= 0) { bits.splice(i, 1); continue; }
    b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 1 - 1.3 * dt; b.vy *= 1 - 1.3 * dt; b.r += b.vr * dt;
    const s = b.s * Math.min(1, b.life / b.max * 1.8);
    cx.save(); cx.translate(b.x, b.y); cx.rotate(b.r); cx.fillStyle = b.col; cx.fillRect(-s / 2, -s / 2, s, s); cx.restore();
  }
  cx.lineCap = cx.lineJoin = 'round';
  for (let i = fx.length - 1; i >= 0; i--) {
    const e = fx[i], f = e.life / e.max; e.life -= dt; if (e.life <= 0) { fx.splice(i, 1); continue; }
    cx.globalAlpha = f;
    if (e.t === 'boom') { cx.strokeStyle = e.col; cx.lineWidth = 2 + 12 * f; cx.beginPath(); cx.arc(e.x, e.y, e.r * (1 - f * f), 0, TAU); cx.stroke(); }
    else if (e.t === 'rail') { cx.strokeStyle = SHOT[3]; cx.lineWidth = 7 * f; line(e.x, e.y, e.x2, e.y2); }
    else if (e.t === 'arc') { cx.strokeStyle = SHOT[4]; cx.lineWidth = 3; cx.beginPath(); e.pts.forEach((p, k) => { if (k) { const o = e.pts[k - 1]; cx.lineTo((o.x + p.x) / 2 + rand(-9, 9), (o.y + p.y) / 2 + rand(-9, 9)); } cx.lineTo(p.x, p.y); }); cx.stroke(); }
    else { cx.globalAlpha = Math.min(1, f * 2.5); cx.fillStyle = '#fff'; cx.textAlign = 'center'; cx.font = `800 ${(e.big ? 44 : 19) / cam.z}px "Avenir Next",Roboto,sans-serif`; cx.fillText(e.s, e.x, e.y - (1 - f) * 42); }
    cx.globalAlpha = 1;
  }
}
function drawMap(w) {
  const P = G.P, sz = 84, x0 = W - sz / 2 - 18, y0 = $('hud').firstElementChild.offsetTop + sz / 2, reach = (P.C + 9) * CELL, k = sz / 2 / reach;
  cx.fillStyle = 'rgba(0,0,0,.55)'; cx.beginPath(); cx.arc(x0, y0, sz / 2 + 6, 0, TAU); cx.fill();
  const p = Math.max(1, CELL * k + 0.25);
  if (!P.dead) {
    for (const c of P.alive) { cx.fillStyle = blockCol(w, c); cx.fillRect(x0 + c.x * k - p / 2, y0 + c.y * k - p / 2, p, p); }
    cx.fillStyle = w.accent; const r = (P.core.r + 0.5) * CELL * k; cx.fillRect(x0 - r, y0 - r, 2 * r, 2 * r);
  }
  const s = G.ship, d = Math.min(1, reach / s.r);
  cx.save(); cx.translate(x0 + s.x * k * d, y0 + s.y * k * d); cx.rotate(s.head); cx.fillStyle = '#7cf5ff'; cx.shadowColor = '#7cf5ff'; cx.shadowBlur = 6; poly([8, 0, -5, -4, -3, -1.5, -6, 3, -4, 4, -1.5, 1.5]); cx.restore(); cx.shadowBlur = 0;
}
function draw(dt) {
  const s = G.ship, P = G.P, w = world(P.n), base = Core.clamp(Math.min(W / 390, H / 430), 0.62, 1.5);
  // The camera is locked to the ship; only the look-ahead toward the planet eases.
  const k = Math.min(1, dt * 3), lx = Math.min(W * 0.24, 190) / base, ly = Math.min(H * 0.25, 170) / base;
  cam.ox += (-Math.cos(s.a) * lx - cam.ox) * k; cam.oy += (-Math.sin(s.a) * ly - cam.oy) * k;
  const wantOut = P.dead > 0 && P.dead < 1.35 ? 1 : 0; cam.out += (wantOut - cam.out) * Math.min(1, dt * (wantOut ? 5 : 3.2));
  const fit = Math.min(W, H) / ((s.r + 90) * 2), o = cam.out;
  cam.z = base + (Math.min(base, fit) - base) * o;
  cam.x = (s.x + cam.ox) * (1 - o); cam.y = (s.y + cam.oy) * (1 - o);
  cx.setTransform(D, 0, 0, D, 0, 0); cx.clearRect(0, 0, W, H);
  const nebula = cx.createRadialGradient(W * .52, H * .42, 0, W * .52, H * .42, Math.max(W, H) * .72);
  nebula.addColorStop(0, 'rgba(48,76,157,.24)'); nebula.addColorStop(.52, 'rgba(17,31,73,.12)'); nebula.addColorStop(1, 'rgba(3,8,20,0)');
  cx.fillStyle = nebula; cx.fillRect(0, 0, W, H);
  cx.fillStyle = 'rgba(186,211,255,.52)';
  for (const t of stars) { const x = (((t.x * W - cam.x * t.d * base) % W) + W) % W, y = (((t.y * H - cam.y * t.d * base) % H) + H) % H; cx.fillRect(x, y, t.s, t.s); }
  shake = calm.matches ? 0 : Math.max(0, shake - dt * 22);
  cx.save(); cx.translate(W / 2 + rand(-shake, shake), H / 2 + rand(-shake, shake)); cx.scale(cam.z, cam.z); cx.translate(-cam.x, -cam.y);
  const hw = W / 2 / cam.z + CELL, hh = H / 2 / cam.z + CELL;
  drawPlanet(w, cam.x - hw, cam.y - hh, cam.x + hw, cam.y + hh);
  trail.push({ x: s.x - Math.cos(s.head) * 62, y: s.y - Math.sin(s.head) * 62, t: 0.7 });
  cx.fillStyle = w.accent;
  for (let i = trail.length - 1; i >= 0; i--) { const t = trail[i]; t.t -= dt; if (t.t <= 0) { trail.splice(i, 1); continue; } cx.globalAlpha = t.t * 0.28; const q = 20 * t.t + 3; cx.fillRect(t.x - q / 2, t.y - q / 2, q, q); }
  cx.globalAlpha = 1;
  drawShots(); drawShip(w); drawFx(dt);
  cx.restore();
  if (flash > 0) { flash -= dt * 1.6; if (!calm.matches) { cx.globalAlpha = Math.max(0, flash); cx.fillStyle = '#fff'; cx.fillRect(0, 0, W, H); cx.globalAlpha = 1; } }
  drawMap(w);
}

// ---- controls ----
const set = (el, t) => { if (el.textContent !== t) el.textContent = t; };
const cards = [];
for (let i = 0; i < SLOTS; i++) {
  const b = document.createElement('button'); b.className = 'slot'; b.innerHTML = '<div class="top"><i></i><span></span></div><div class="cost"></div><em></em>';
  $('slots').append(b); const q = b.children;
  cards.push({ b, icon: q[0].children[0], lv: q[0].children[1], cost: q[1], bar: q[2], w: -2 });
  let hold = 0;
  const go = () => { const r = G.buy(i); if (!r) return false;
    if (r === 'double') { toast('Slot ' + (i + 1) + ': damage doubled'); tone('buy', 520, 0.3, 0.5, 700, 'triangle'); buzz(25); } else tone('buy', 420, 0.09, 0.35, 260, 'triangle');
    ui(); return true; };
  const stop = () => { clearTimeout(hold); hold = 0; };
  b.addEventListener('pointerdown', e => { if (e.button) return; go(); const rep = () => { if (G.S.slots[i] && go()) hold = setTimeout(rep, 85); }; hold = setTimeout(rep, 380); });
  for (const t of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(t, stop);
  b.addEventListener('click', e => { if (e.detail === 0) go(); });
  b.addEventListener('contextmenu', e => e.preventDefault());
}
let shown = G.S.coins;
let rackOpen = true;
function updateRackButton() {
  const b = $('bSlots'); b.setAttribute('aria-expanded', rackOpen ? 'true' : 'false'); b.textContent = rackOpen ? 'Hide rack' : 'Show rack';
  $('slotsWrap').classList.toggle('collapsed', !rackOpen);
}
$('bSlots').onclick = () => { rackOpen = !rackOpen; updateRackButton(); };
function ui() {
  const S = G.S, P = G.P;
  set($('rate'), fmt(G.dps()) + ' damage/s' + (S.dark ? ' · ' + S.dark + ' dark matter' : ''));
  set($('world'), (P.boss ? 'Armoured world ' : 'World ') + P.n + ' · ' + P.name);
  // Bar runs from a whole planet to a dead core.
  $('bar').firstElementChild.style.transform = `scaleX(${P.dead ? 0 : 0.7 * Math.max(0, (P.alive.length / P.start - 0.2) / 0.8) + 0.3 * P.core.hp / P.core.max})`;
  const nx = WEAPONS.find(q => q.at > S.best);
  set($('goal'), nx ? `${nx.name} unlocks at world ${nx.at}` : S.planet < Core.WARP_AT ? `Warp opens at world ${Core.WARP_AT}` : `Next armoured world: ${Math.ceil((P.n + 0.5) / 10) * 10}`);
  cards.forEach((c, i) => {
    const sl = S.slots[i], q = G.quote(i), w = sl ? sl.w : -1;
    if (c.w !== w) { c.w = w; c.icon.innerHTML = sl ? ICON[w] : ''; c.b.classList.toggle('empty', !sl); }
    set(c.lv, sl ? `${WEAPONS[w].name} · Lv ${sl.l}` : 'Open slot'); set(c.cost, fmt(q.cost)); c.b.classList.toggle('ok', q.ok);
    c.b.setAttribute('aria-label', sl ? `Upgrade slot ${i + 1}, ${WEAPONS[w].name} level ${sl.l}, by ${q.n} for ${fmt(q.cost)}` : `Open slot ${i + 1} for ${fmt(q.cost)}`);
    c.bar.style.width = sl ? (sl.l % 10) * 10 + '%' : 0;
  });
  const fitted = S.slots.filter(Boolean).length;
  set($('slotSummary'), `${fitted}/${SLOTS} slots fitted · tap to upgrade`);
  const two = (id, a, b, hot) => { const el = $(id), h = a + '|' + b; if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = `${a}<small>${b}</small>`; } if (hot !== undefined) el.classList.toggle('hot', hot); };
  two('bMode', 'Buy ' + (S.buy ? '×' + S.buy : 'max'), 'per tap');
  const full = S.engine >= Core.ENGINE_MAX, ec = Core.engineCost(S.engine);
  two('bEng', 'Drive ' + S.engine, full ? 'Full speed' : fmt(ec), !full && S.coins >= ec);
  const g = Core.warpGain(S.planet); two('bWarp', g ? 'Warp' : 'Menu', g ? '+' + fmt(g) : 'Options', false);
}
$('bMode').onclick = () => { G.S.buy = G.S.buy === 1 ? 10 : G.S.buy === 10 ? 0 : 1; ui(); };
  $('bEng').onclick = () => { if (G.buyEngine()) { tone('buy', 200, 0.3, 0.45, 500, 'sawtooth'); toast('Drillship moves faster'); ui(); } };

let picked = 0;
function gunSheet() {
  const S = G.S; if (!S.slots[picked]) picked = 0;
  $('pick').innerHTML = S.slots.map((s, i) => `<button data-i="${i}" aria-label="Slot ${i + 1}" aria-pressed="${i === picked}" ${s ? '' : 'disabled'}>${s ? ICON[s.w] : ''}</button>`).join('');
  $('guns').innerHTML = WEAPONS.map((w, i) => {
    const open = S.best >= w.at, on = S.slots[picked].w === i, cost = Core.weaponCost(i), rel = w.dmg * w.hits / w.cd / (WEAPONS[0].dmg / WEAPONS[0].cd);
    return `<div class="gun">${ICON[i]}<div>${w.name}<span>${open ? w.text + (i ? `, up to ${rel.toFixed(0)}× power` : "") : 'Reach world ' + w.at}</span></div><button data-w="${i}" ${open && !on && S.coins >= cost ? '' : 'disabled'}>${on ? 'Fitted' : open ? (cost ? fmt(cost) : 'Free') : 'Locked'}</button></div>`;
  }).join('');
}
$('bGuns').onclick = () => { $('bGuns').classList.remove('hot'); gunSheet(); $('dGuns').showModal(); };
$('pick').onclick = e => { const b = e.target.closest('button'); if (b) { picked = +b.dataset.i; gunSheet(); } };
$('guns').onclick = e => { const b = e.target.closest('button'); if (b && G.equip(picked, +b.dataset.w)) { tone('buy', 330, 0.3, 0.5, 660, 'triangle'); gunSheet(); ui(); } };

function warpSheet() {
  const S = G.S, g = Core.warpGain(S.planet);
  $('warpText').textContent = (g ? 'Start again from world 1. You lose credits, slots, levels and engine, but keep tool unlocks and gain dark matter.' : `Reach world ${Core.WARP_AT} to warp. You restart from world 1 with a permanent bonus.`) + ' Each dark matter adds 10% damage and credits.';
  $('warpGain').textContent = g ? `+${g} dark matter` : `World ${S.planet} of ${Core.WARP_AT}`; $('warpGo').disabled = !g;
  $('bSound').textContent = 'Sound: ' + (S.mute ? 'off' : 'on'); $('bReset').textContent = 'Erase all progress'; warpSheet.sure = false;
}
$('bWarp').onclick = () => { warpSheet(); $('dWarp').showModal(); };
$('warpGo').onclick = () => { const g = G.warp(); if (g) { $('dWarp').close(); theme(); flash = 0.8; shown = 0; tone('burst', 90, 1.1, 0.8, 900, 'sawtooth'); toast(`+${g} dark matter`); track('warp_completed', { darkMatter: g }); save(); ui(); } };
$('bSound').onclick = () => { G.S.mute = !G.S.mute; $('bSound').textContent = 'Sound: ' + (G.S.mute ? 'off' : 'on'); };
$('bReset').onclick = () => { if (!warpSheet.sure) { warpSheet.sure = true; $('bReset').textContent = 'Tap again to erase everything'; return; } wiping = true; try { localStorage.removeItem(KEY); } catch (e) {} location.reload(); };
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));

cv.addEventListener('pointerdown', e => { const r = cv.getBoundingClientRect(); G.tap((e.clientX - r.left - W / 2) / cam.z + cam.x, (e.clientY - r.top - H / 2) / cam.z + cam.y); });

// ---- time away ----
function away() {
  const secs = Math.max(0, (Date.now() - G.S.last) / 1000), c = G.offline(secs); G.S.last = Date.now();
  if (c < 1) return;
  G.S.coins += c; const m = Math.floor(secs / 60), h = Math.floor(m / 60);
  $('awayText').textContent = `Your drillship kept mining for ${h ? h + ' h ' : ''}${m % 60} min${h >= 8 ? '. Earnings stop after 8 hours.' : '.'}`;
  $('awayCoins').textContent = '+' + fmt(c); if (!$('dAway').open) $('dAway').showModal(); save();
}
addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); ac?.suspend(); } else { prev = 0; away(); ac?.resume(); } });

let prev = 0, uiT = 0;
function frame(t) {
  const dt = prev ? Core.clamp((t - prev) / 1000, 0.001, 0.05) : 1 / 60; prev = t;
  for (let n = Math.ceil(dt / 0.02), i = 0; i < n; i++) G.step(dt / n);
  events(); draw(dt);
  shown += (G.S.coins - shown) * Math.min(1, dt * 12); set($('coins'), fmt(Math.abs(G.S.coins - shown) < 1 ? G.S.coins : shown));
  if ((uiT -= dt) <= 0) { uiT = 0.15; ui(); if ($('dGuns').open && (frame.n = (frame.n || 0) + 1) % 7 === 0) gunSheet(); }
  requestAnimationFrame(frame);
}
theme(); updateRackButton(); ui(); track('session_started', { environment: OrebitPlatform.isNative ? 'android' : 'web' }); if (raw) away(); requestAnimationFrame(frame);
if (new URLSearchParams(location.search).has('debug')) window.Game = G;
}
