/*
 * Copyright (c) 2026 Aura Digital Labs
 * SPDX-License-Identifier: MIT
 */

// Drawing, sound, controls and saving. Game rules live in core.js.
{
const { CELL, SLOTS, WEAPONS, slotDps } = Core, TAU = Math.PI * 2, KEY = 'orebit.save';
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
function formatDps(v) { return v < 1000 ? (v < 10 ? v.toFixed(1) : v.toFixed(0)) : fmt(v); }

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
const bits = [], fx = [], stars = [];
for (let i = 0; i < 110; i++) stars.push({ x: Math.random(), y: Math.random(), d: [0.12, 0.25, 0.45][i % 3], s: [2, 3, 4][i % 3] });
function size() { D = Math.min(devicePixelRatio || 1, 2.5); const r = $('stage').getBoundingClientRect(); W = r.width; H = r.height; cv.width = W * D; cv.height = H * D; }
new ResizeObserver(size).observe($('stage')); size();

function bit(x, y, col, v, life, s, magnet = false) { if (bits.length < 700) { const a = Math.random() * TAU, q = rand(0.3, 1) * v; bits.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, col, life, max: life, s, magnet, r: rand(0, 6), vr: rand(-6, 6) }); } }
function toast(t) { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => $('toast').classList.remove('on'), 2600); }
const blockCol = (w, c) => w.c[0];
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
      for (let i = 0; i < (e.ore ? 5 : 3); i++) bit(e.x, e.y, '#ffc96b', 28, rand(1.1, 1.45), rand(3, 5), true);
      fx.push({ t: 'credit', x: e.x, y: e.y, s: '+' + fmt(e.coins), life: .72, max: .72 });
      fx.push({ t: 'boom', x: e.x, y: e.y, r: CELL * .72, life: .18, max: .18, col: w.accent });
      if (e.ore) tone('ore', 880, 0.22, 0.4, 700, 'triangle');
      else tone('break', rand(150, 230), 0.07, 0.2, -90);
    } else if (e.t === 'spark') { bit(e.x, e.y, SHOT[0], 70, 0.18, 4); fx.push({ t: 'boom', x: e.x, y: e.y, r: CELL * .42, life: .12, max: .12, col: SHOT[0] }); }
    else if (e.t === 'boom') { fx.push({ t: 'boom', x: e.x, y: e.y, r: e.r, life: 0.32, max: 0.32, col: e.nova ? SHOT[5] : SHOT[2] }); tone('boom', e.nova ? 90 : 130, 0.2, 0.4, -70, 'sawtooth'); if (e.nova) shake = Math.max(shake, 3); }
    else if (e.t === 'rail') { fx.push({ t: 'rail', ...e, t: 'rail', life: 0.22, max: 0.22 }); tone('rail', 700, 0.14, 0.18, -560, 'sawtooth'); }
    else if (e.t === 'arc') { fx.push({ t: 'arc', pts: e.pts, life: 0.16, max: 0.16 }); tone('arc', rand(900, 1300), 0.06, 0.12, -500); }
    else if (e.t === 'complete') {
      for (let k = 0; k < 3; k++) fx.push({ t: 'boom', x: 0, y: 0, r: 150 + k * 170, life: 0.6 + k * 0.25, max: 0.6 + k * 0.25, col: w.accent });
      fx.push({ t: 'text', x: 0, y: 0, s: '+' + fmt(e.coins), life: 1.8, max: 1.8, big: 1 });
      shake = e.boss ? 16 : 10; flash = 0.5; tone('complete', 150, 0.9, 0.9, -115, 'sawtooth'); tone('complete2', 440, 0.5, 0.35, 440, 'triangle'); buzz(e.boss ? 120 : 45);
      toast(e.boss ? 'Armoured planet cleared' : 'Planet cleared'); track('planet_cleared', { planet: G.P.n, boss: e.boss });
    }
    else if (e.t === 'warpready') { toast('Warp is ready'); track('warp_ready', { planet: G.P.n }); }
    else if (e.t === 'arrive') { theme(); if (G.P.boss) toast('Boss: break through the armour ring'); save(); }
  }
  G.ev.length = 0;
}
function theme() {
  const w = world(G.P.n), r = document.documentElement.style;
  for (const k of ['panel', 'card', 'dim', 'accent']) r.setProperty('--' + k, w[k]);
}

// ---- drawing ----
const box = (x, y, w, h, r) => { cx.beginPath(); cx.roundRect(x, y, w, h, r); cx.fill(); };
function drawPlanet(w, vx0, vy0, vx1, vy1) {
  const P = G.P, grow = Math.min(1, P.age / 0.6), q = CELL;
  if (P.dead) return;
  for (const c of P.alive) {
    if (c.x < vx0 || c.x > vx1 || c.y < vy0 || c.y > vy1) { c.hit = 0; continue; }
    const hp = Math.max(0, c.hp / c.max), damage = 1 - hp, hit = Math.min(1, c.hit), x = c.x - q / 2, y = c.y - q / 2, base = blockCol(w, c);
    const fill = tint(base, '#ffffff', Math.min(.82, damage * .72 + hit * .2));
    cx.globalAlpha = grow;
    cx.fillStyle = fill; cx.fillRect(x, y, q, q);
    cx.globalAlpha = 1;
    c.hit = Math.max(0, c.hit - 0.14);
  }
  const outside = new Uint8Array(P.N * P.N), queue = [];
  const open = (i, j) => i < 0 || j < 0 || i >= P.N || j >= P.N || !P.grid[j * P.N + i] || P.grid[j * P.N + i].hp <= 0;
  const mark = (i, j) => { const k = j * P.N + i; if (i >= 0 && j >= 0 && i < P.N && j < P.N && !outside[k] && open(i, j)) { outside[k] = 1; queue.push([i, j]); } };
  for (let i = 0; i < P.N; i++) { mark(i, 0); mark(i, P.N - 1); }
  for (let j = 0; j < P.N; j++) { mark(0, j); mark(P.N - 1, j); }
  for (let h = 0; h < queue.length; h++) { const [i, j] = queue[h]; mark(i - 1, j); mark(i + 1, j); mark(i, j - 1); mark(i, j + 1); }
  cx.beginPath(); cx.strokeStyle = tint(w.c[0], '#ffffff', .72); cx.lineWidth = 1.5; cx.lineJoin = 'miter';
  for (const c of P.alive) {
    const x = c.x - q / 2, y = c.y - q / 2, edge = (i, j) => i < 0 || j < 0 || i >= P.N || j >= P.N || outside[j * P.N + i];
    if (edge(c.i - 1, c.j)) { cx.moveTo(x, y); cx.lineTo(x, y + q); }
    if (edge(c.i + 1, c.j)) { cx.moveTo(x + q, y); cx.lineTo(x + q, y + q); }
    if (edge(c.i, c.j - 1)) { cx.moveTo(x, y); cx.lineTo(x + q, y); }
    if (edge(c.i, c.j + 1)) { cx.moveTo(x, y + q); cx.lineTo(x + q, y + q); }
  }
  cx.stroke();
}
function poly(p) { cx.beginPath(); for (let i = 0; i < p.length; i += 2) cx.lineTo(p[i], p[i + 1]); cx.closePath(); cx.fill(); }
function drawShip(w) {
  const s = G.ship;
  cx.save(); cx.translate(s.x, s.y); cx.rotate(s.head); cx.scale(0.76, 0.76);
  // Low-profile Mining Beetle hull with no visible weapon mounts or exhaust.
  cx.shadowColor = 'rgba(91,228,244,.62)'; cx.shadowBlur = 14;
  cx.fillStyle = '#071422';
  poly([27, 0, 21, -7, 13, -13, 2, -16, -12, -14, -21, -8, -24, 0, -21, 8, -12, 14, 2, 16, 13, 13, 21, 7]);
  cx.shadowBlur = 0;
  cx.strokeStyle = '#b9f5f6'; cx.lineWidth = 1.7; cx.lineJoin = 'round'; cx.stroke();
  const hull = cx.createLinearGradient(-22, -14, 22, 14);
  hull.addColorStop(0, '#1e405d'); hull.addColorStop(.5, '#2b5c74'); hull.addColorStop(1, '#10273e');
  cx.fillStyle = hull;
  poly([19, 0, 13, -7, 4, -11, -9, -10, -17, -5, -17, 5, -9, 10, 4, 11, 13, 7]);
  cx.fillStyle = '#3d8390';
  poly([8, -11, 2, -14, -8, -12, -4, -7, 7, -7]);
  poly([8, 11, 2, 14, -8, 12, -4, 7, 7, 7]);
  cx.fillStyle = '#8be9ee'; cx.shadowColor = '#8be9ee'; cx.shadowBlur = 8; box(-2, -2.1, 12, 4.2, 2.1); cx.shadowBlur = 0;
  cx.fillStyle = '#163b54'; box(0, -1, 9, 2, 1);
  cx.fillStyle = '#c8e8ea'; cx.beginPath(); cx.arc(25, 0, 4.2, 0, TAU); cx.fill();
  cx.fillStyle = '#7be8ee'; cx.beginPath(); cx.arc(25, 0, 2.1, 0, TAU); cx.fill();
  cx.restore();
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
    if (b.magnet) { const dx = G.ship.x - b.x, dy = G.ship.y - b.y, d = Math.hypot(dx, dy) || 1, pull = 420 + Math.min(1200, 28000 / d); b.vx += dx / d * pull * dt; b.vy += dy / d * pull * dt; if (d < 16) b.life = Math.min(b.life, .06); }
    b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 1 - 1.3 * dt; b.vy *= 1 - 1.3 * dt; b.r += b.vr * dt;
    const s = b.s * Math.min(1, b.life / b.max * 1.8);
    cx.save(); cx.translate(b.x, b.y); cx.rotate(b.r); cx.fillStyle = b.col;
    if (b.magnet) { cx.shadowColor = b.col; cx.shadowBlur = 10; cx.beginPath(); cx.arc(0, 0, Math.max(1.5, s), 0, TAU); cx.fill(); cx.shadowBlur = 0; cx.globalAlpha = .32; cx.strokeStyle = b.col; cx.lineWidth = Math.max(1, s * .45); cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(-b.vx * .035, -b.vy * .035); cx.stroke(); }
    else cx.fillRect(-s / 2, -s / 2, s, s);
    cx.restore();
  }
  cx.lineCap = cx.lineJoin = 'round';
  for (let i = fx.length - 1; i >= 0; i--) {
    const e = fx[i], f = e.life / e.max; e.life -= dt; if (e.life <= 0) { fx.splice(i, 1); continue; }
    cx.globalAlpha = f;
    if (e.t === 'boom') { cx.strokeStyle = e.col; cx.lineWidth = 2 + 12 * f; cx.beginPath(); cx.arc(e.x, e.y, e.r * (1 - f * f), 0, TAU); cx.stroke(); }
    else if (e.t === 'rail') { cx.strokeStyle = SHOT[3]; cx.lineWidth = 7 * f; line(e.x, e.y, e.x2, e.y2); }
    else if (e.t === 'arc') { cx.strokeStyle = SHOT[4]; cx.lineWidth = 3; cx.beginPath(); e.pts.forEach((p, k) => { if (k) { const o = e.pts[k - 1]; cx.lineTo((o.x + p.x) / 2 + rand(-9, 9), (o.y + p.y) / 2 + rand(-9, 9)); } cx.lineTo(p.x, p.y); }); cx.stroke(); }
    else { cx.globalAlpha = Math.min(1, f * 2.5); cx.fillStyle = e.t === 'credit' ? '#ffc96b' : '#fff'; cx.textAlign = 'center'; cx.font = `800 ${(e.big ? 44 : e.t === 'credit' ? 12 : 19) / cam.z}px "Avenir Next",Roboto,sans-serif`; cx.fillText(e.s, e.x, e.y - (1 - f) * 24); }
    cx.globalAlpha = 1;
  }
}
function drawMap(w) {
  const P = G.P, sz = 72, x0 = W - sz / 2 - 18, y0 = 78 + sz / 2, reach = (P.C + 9) * CELL, k = sz / 2 / reach;
  cx.fillStyle = 'rgba(0,0,0,.55)'; cx.fillRect(x0 - sz / 2 - 6, y0 - sz / 2 - 6, sz + 12, sz + 12);
  cx.strokeStyle = '#7ff8ff'; cx.lineWidth = 1; cx.strokeRect(x0 - sz / 2 - 6, y0 - sz / 2 - 6, sz + 12, sz + 12);
  const p = Math.max(1, CELL * k + 0.25);
  if (!P.dead) {
    for (const c of P.alive) { cx.fillStyle = blockCol(w, c); cx.fillRect(x0 + c.x * k - p / 2, y0 + c.y * k - p / 2, p, p); }
  }
  const s = G.ship, d = Math.min(1, reach / s.r);
  cx.save(); cx.translate(x0 + s.x * k * d, y0 + s.y * k * d); cx.rotate(s.head); cx.fillStyle = '#7cf5ff'; cx.shadowColor = '#7cf5ff'; cx.shadowBlur = 6; poly([7, 0, 4, -2.6, -1, -4.2, -5, -2.2, -6, 0, -5, 2.2, -1, 4.2, 4, 2.6]); cx.restore(); cx.shadowBlur = 0;
}
function draw(dt) {
  const s = G.ship, P = G.P, w = world(P.n), base = Core.clamp(Math.min(W / 390, H / 430), 0.62, 1.5);
  // The camera is locked to the ship; only the look-ahead toward the planet eases.
  const k = Math.min(1, dt * 3), lx = Math.min(W * 0.24, 190) / base, ly = Math.min(H * 0.25, 170) / base;
  cam.ox += (-Math.cos(s.a) * lx - cam.ox) * k; cam.oy += (-Math.sin(s.a) * ly - cam.oy) * k;
  const wantOut = P.dead > 0 && P.dead < 1.35 ? 1 : 0; cam.out += (wantOut - cam.out) * Math.min(1, dt * (wantOut ? 5 : 3.2));
  const fit = Math.min(W, H) / ((s.r + 90) * 2), o = cam.out;
  cam.z = base + (Math.min(base, fit) - base) * o;
  // Keep the ship visibly moving in a small local orbit instead of pinning it to one pixel.
  const focusPhase = G.time * 0.26, focusX = Math.cos(focusPhase) * 13 / base, focusY = Math.sin(focusPhase * 1.07) * 8 / base;
  cam.x = (s.x + cam.ox + focusX) * (1 - o); cam.y = (s.y + cam.oy + focusY) * (1 - o);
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
  drawShots(); drawShip(w); drawFx(dt);
  cx.restore();
  if (flash > 0) { flash -= dt * 1.6; if (!calm.matches) { cx.globalAlpha = Math.max(0, flash); cx.fillStyle = '#fff'; cx.fillRect(0, 0, W, H); cx.globalAlpha = 1; } }
  drawMap(w);
}

// ---- controls ----
const set = (el, t) => { if (el.textContent !== t) el.textContent = t; };
const cards = [];
for (let i = 0; i < SLOTS; i++) {
  const b = document.createElement('article'); b.className = 'slot'; b.innerHTML = '<div class="top"><i></i><b class="reload" aria-hidden="true"></b><span><strong class="slotName"></strong><small class="dps"></small></span></div><button class="slotUpgrade"><span class="upgradeLabel">Upgrade</span><strong class="cost"></strong></button><em></em>';
  $('slots').append(b); const q = b.children, info = q[0].children[2];
  cards.push({ b, icon: q[0].children[0], reload: q[0].children[1], lv: info.querySelector('.slotName'), dps: info.querySelector('.dps'), upgrade: q[1], upgradeLabel: q[1].querySelector('.upgradeLabel'), cost: q[1].querySelector('.cost'), bar: q[2], w: -2 });
  let hold = 0;
  const go = () => {
    const r = G.buy(i); if (!r) return false;
    if (r.type === 'choice') { openWeaponChoice(i, r.options); return false; }
    if (r === 'double') { toast('Slot ' + (i + 1) + ': damage doubled'); tone('buy', 520, 0.3, 0.5, 700, 'triangle'); buzz(25); } else tone('buy', 420, 0.09, 0.35, 260, 'triangle');
    ui(); return true;
  };
  const stop = () => { clearTimeout(hold); hold = 0; };
  const upgrade = q[1];
  upgrade.addEventListener('pointerdown', e => { if (e.button) return; go(); const rep = () => { if (G.S.slots[i] && go()) hold = setTimeout(rep, 85); }; hold = setTimeout(rep, 380); });
  for (const t of ['pointerup', 'pointerleave', 'pointercancel']) upgrade.addEventListener(t, stop);
  upgrade.addEventListener('click', e => { if (e.detail === 0) go(); });
  upgrade.addEventListener('contextmenu', e => e.preventDefault());
}
let shown = G.S.coins;
function ui() {
  const S = G.S, P = G.P;
  set($('darkMatter'), fmt(S.dark));
  set($('world'), `W${P.n} · ${P.name}`);
  const remaining = P.dead ? 0 : P.alive.length, cleared = P.start ? Math.round((1 - remaining / P.start) * 100) : 100;
  $('bar').firstElementChild.style.transform = `scaleX(${cleared / 100})`;
  set($('goal'), P.dead ? 'Cleared' : `${remaining} left`);
  cards.forEach((c, i) => {
    const sl = S.slots[i], q = G.quote(i), w = sl ? sl.w : -1;
    if (c.w !== w) {
      c.w = w; c.icon.innerHTML = sl ? ICON[w] : ''; c.b.classList.toggle('empty', !sl);
      c.reload.dataset.weapon = sl ? WEAPONS[w].id : 'empty';
    }
    const reload = sl ? Core.clamp(1 - Math.max(0, G.turrets[i].cd) / WEAPONS[w].cd, 0, 1) : 0;
    c.reload.style.setProperty('--reload', (reload * 100).toFixed(1) + '%');
    c.reload.title = sl ? `${WEAPONS[w].name} reload ${Math.round(reload * 100)}%` : 'Empty weapon slot';
    set(c.lv, sl ? `${WEAPONS[w].name} · Lv ${sl.l}` : 'Open slot');
    set(c.dps, sl ? `Avg DPS ${formatDps(slotDps(i, sl.l, S.dark))}` : 'Install a weapon to start mining');
    set(c.cost, fmt(q.cost)); set(c.upgradeLabel, sl ? 'Upgrade' : 'Unlock'); c.b.classList.toggle('ok', q.ok);
    c.upgrade.setAttribute('aria-label', sl ? `Upgrade slot ${i + 1}, ${WEAPONS[w].name} level ${sl.l}, by ${q.n} for ${fmt(q.cost)}` : `Unlock weapon slot ${i + 1} for ${fmt(q.cost)}`);
    c.bar.style.width = sl ? (sl.l % 10) * 10 + '%' : 0;
  });
}

let choiceSlot = -1, choiceRolling = false, choiceRollTimer = 0;
function renderWeaponChoices(options, rolling = false) {
  $('weaponChoices').innerHTML = options.map(w => `<button class="weaponChoice${rolling ? ' rolling' : ''}" data-w="${w}"${rolling ? ' disabled aria-disabled="true"' : ''}><strong>${WEAPONS[w].name}</strong></button>`).join('');
}
function openWeaponChoice(i, options) {
  choiceSlot = i; choiceRolling = true;
  const d = $('dChoice');
  renderWeaponChoices(options, true);
  d.classList.add('rolling'); d.setAttribute('aria-busy', 'true'); d.showModal();
  clearInterval(choiceRollTimer);
  const pool = WEAPONS.map((_, n) => n);
  let ticks = 0;
  choiceRollTimer = setInterval(() => {
    ticks++;
    if (ticks < 8) {
      const spin = options.map((_, n) => pool[(Math.floor(Math.random() * pool.length) + n) % pool.length]);
      renderWeaponChoices(spin, true);
      return;
    }
    clearInterval(choiceRollTimer); choiceRollTimer = 0; choiceRolling = false;
    renderWeaponChoices(options); d.classList.remove('rolling'); d.removeAttribute('aria-busy');
  }, 90);
}
$('weaponChoices').onclick = e => {
  const b = e.target.closest('button'); if (!b || choiceSlot < 0 || choiceRolling) return;
  const w = +b.dataset.w;
  if (!G.chooseWeapon(choiceSlot, w)) return;
  tone('buy', 330, 0.3, 0.5, 660, 'triangle'); buzz(25);
  track('weapon_installed', { weapon: WEAPONS[w].id, slot: choiceSlot + 1 });
  $('dChoice').close(); choiceSlot = -1; ui();
};

function warpSheet() {
  const S = G.S, g = Core.warpGain(S.planet);
  $('warpText').textContent = (g ? 'Start again from world 1. You lose credits, slots and levels, then rebuild your weapon loadout with fresh choices.' : `Reach world ${Core.WARP_AT} to warp. You restart from world 1 with a permanent bonus.`) + ' Each dark matter adds 10% damage and credits.';
  $('warpGain').textContent = g ? `+${g} dark matter` : `World ${S.planet} of ${Core.WARP_AT}`; $('warpGo').disabled = !g;
  $('bSound').textContent = 'Sound: ' + (S.mute ? 'off' : 'on'); $('bReset').textContent = 'Erase all progress'; warpSheet.sure = false;
}
$('bWarp').onclick = () => { warpSheet(); $('dWarp').showModal(); };
$('warpGo').onclick = () => { const g = G.warp(); if (g) { $('dWarp').close(); theme(); flash = 0.8; shown = 0; tone('burst', 90, 1.1, 0.8, 900, 'sawtooth'); toast(`+${g} dark matter`); track('warp_completed', { darkMatter: g }); save(); ui(); } };
$('bSound').onclick = () => { G.S.mute = !G.S.mute; $('bSound').textContent = 'Sound: ' + (G.S.mute ? 'off' : 'on'); };
$('bReset').onclick = () => { if (!warpSheet.sure) { warpSheet.sure = true; $('bReset').textContent = 'Tap again to erase everything'; return; } wiping = true; try { localStorage.removeItem(KEY); } catch (e) {} location.reload(); };
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
const choiceDialog = $('dChoice');
choiceDialog.addEventListener('cancel', e => e.preventDefault());
choiceDialog.addEventListener('close', () => { clearInterval(choiceRollTimer); choiceRollTimer = 0; choiceRolling = false; choiceSlot = -1; choiceDialog.classList.remove('rolling'); choiceDialog.removeAttribute('aria-busy'); });
document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d && d.id !== 'dChoice') d.close(); }));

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
  if ((uiT -= dt) <= 0) { uiT = 0.15; ui(); }
  requestAnimationFrame(frame);
}
theme(); ui(); track('session_started', { environment: OrebitPlatform.isNative ? 'android' : 'web' }); if (raw) away(); requestAnimationFrame(frame);
if (new URLSearchParams(location.search).has('debug')) window.Game = G;
}
