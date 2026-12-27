/*
 * Copyright (c) 2026 Aura Digital Labs
 * SPDX-License-Identifier: MIT
 */

// Rule checks: node tools/check.js
const C = require('../www/core.js'), A = require('assert');
let s = C.load('{bad json'); A.equal(s.planet, 1);
s = C.load({ planet: 1e6, best: 1e6, coins: 1e9, slots: [{ w: 5, l: 900 }, { w: 99, l: 1 }] }); A.equal(s.slots[1], null);
for (const n of [1, 300, 3000, 1e6, 1e9]) A.ok(Number.isFinite(C.planetHp(n) * C.planetCoins(n)), 'overflow at ' + n);
const G = C.create(C.newState());
A.equal(G.buy(0), null, 'cannot buy with no coins');
G.S.coins = 1e6; A.equal(G.equip(0, 1), false, 'locked weapon'); A.equal(G.buy(1), 'slot'); G.S.buy = 0; G.buy(0); A.ok(G.S.coins >= 0);
G.S.best = 40; G.S.coins = 1e12; const l = G.S.slots[0].l; A.ok(G.equip(0, 5)); A.equal(G.S.slots[0].l, l, 'slot keeps level');
A.equal(G.warp(), 0, 'no early warp'); G.S.planet = 40; const g = G.warp(); A.ok(g > 0 && G.S.dark === g && G.S.planet === 1 && G.S.best === 40 && G.S.coins === 0);
G.S.rate = 10; A.equal(G.offline(-5), 0); A.equal(G.offline(1e9), 10 * 0.5 * 8 * 3600);
// The autopilot must pick the densest side and leave when another is clearly denser.
const D = C.create(C.newState()); D.S.slots[0].l = 1; for (const c of D.P.alive.slice()) if (c.sec === 2 || c.sec === 3 || c.sec === 1) { c.hp = 0; } D.P.alive = D.P.alive.filter(c => c.hp > 0); D.P.alive.forEach((c, i) => c.k = i); D.P.start = D.P.alive.length;
for (let i = 0; i < 30 * 5; i++) D.step(1 / 30);
A.ok(![1, 2, 3].includes(D.sector), 'moved to a dense side');
console.log('all checks passed');
