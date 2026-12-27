/*
 * Copyright (c) 2026 Aura Digital Labs
 * SPDX-License-Identifier: MIT
 */

// Plays the real game rules with a simple bot. Usage: node tools/balance.js [minutes] [warps]
const C = require('../www/core.js');
const mins = +process.argv[2] || 60, warps = +process.argv[3] || 0;
const S = C.newState(), G = C.create(S); let t = 0, last = 0, next = 0, firstUp = 0, moves = 0, sec = G.sector, clip = 0, frames = 0, warped = 0;
const mark = [];
while (t < mins * 60) {
  G.step(1 / 30); t += 1 / 30; frames++;
  if (G.sector !== sec) { sec = G.sector; moves++; }
  if (!G.P.dead && G.P.age > 1.5 && G.ship.r < G.surface(G.ship.a, 30) + 45) clip++;
  for (const e of G.ev) if (e.t === 'complete') { mark.push([G.P.n, t, t - last, moves, G.S.slots.filter(Boolean).map(q => C.WEAPONS[q.w].id[0] + q.l).join(' '), G.S.engine]); last = t; moves = 0; }
  G.ev.length = 0;
  if (t > next) { next = t + 0.5; const s = G.S;
    for (let g = 0; g < 40; g++) {
      let done = false;
      for (let i = 0; i < 8; i++) if (!s.slots[i] && G.quote(i).ok) { G.buy(i); done = true; break; }
      if (!done) for (let w = 5; w > 0 && !done; w--) for (let i = 0; i < 8; i++) if (s.slots[i] && s.slots[i].w < w && s.coins > C.weaponCost(w) && G.equip(i, w)) { done = true; break; }
      if (!done && C.engineCost(s.engine) < s.coins * 0.3) done = G.buyEngine();
      if (!done) { let b = -1, bl = 1e9; for (let i = 0; i < 8; i++) if (s.slots[i] && s.slots[i].l < bl) { bl = s.slots[i].l; b = i; } if (G.quote(b).ok) { G.buy(b); firstUp = firstUp || t; done = true; } }
      if (!done) break;
    }
    if (warped < warps && mark.length && t - last > 240 && C.warpGain(s.planet)) { console.log('WARP at', (t / 60).toFixed(1), 'min, planet', s.planet, '+', G.warp()); warped++; last = t; }
  }
}
console.log('first upgrade', firstUp.toFixed(1) + 's');
for (const m of mark) if (m[0] < 13 || m[0] % 5 === 0) console.log(`P${m[0]}`.padEnd(5), (m[1] / 60).toFixed(1).padStart(6) + 'min', m[2].toFixed(0).padStart(5) + 's', 'moves', m[3], 'eng', m[5], m[4]);
console.log('reached', G.S.planet, 'best', G.S.best, 'dark', G.S.dark, '| frames too close to blocks', (100 * clip / frames).toFixed(2) + '%');
