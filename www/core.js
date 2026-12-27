/*
 * Copyright (c) 2026 Aura Digital Labs
 * SPDX-License-Identifier: MIT
 */

// Game rules: economy, planets, ship autopilot, weapons. No drawing in here.
const Core = (() => {
  const CELL = 18, HOVER = 118, HULL = 40, SECTORS = 8, SLOTS = 5, TAU = Math.PI * 2;
  const WARP_AT = 25, OFFLINE_CAP = 8 * 3600, OFFLINE_RATE = 0.5;
  // Save limits keep untrusted local progress inside the finite range of every economy curve.
  const MAX_PLANET = 1_000_000_000, MAX_LEVEL = 5_000, MAX_CURRENCY = 1e300;
  const SAVE_LIMITS = {
    coins: MAX_CURRENCY, planet: MAX_PLANET, best: MAX_PLANET,
    dark: 1e100, warps: 1_000_000_000, rate: MAX_CURRENCY, last: 8.64e15,
  };

  // hits = rough number of blocks one shot damages, used only for the power readout
  const WEAPONS = [
    { id: 'cannon',  name: 'Cannon',  cd: 0.36, dmg: 1,   hits: 1,  range: 360, text: 'Fast single shots' },
    { id: 'laser',   name: 'Laser',   cd: 0.1,  dmg: 0.5, hits: 1,  range: 320, text: 'A beam that never stops' },
    { id: 'missile', name: 'Missile', cd: 1.3,  dmg: 1.7, hits: 7,  range: 270, text: 'Homes in, then explodes' },
    { id: 'rail',    name: 'Railgun', cd: 1.7,  dmg: 3.4, hits: 8,  range: 245, text: 'Pierces straight through' },
    { id: 'tesla',   name: 'Tesla',   cd: 0.7,  dmg: 3.4, hits: 6,  range: 205, text: 'Jumps between blocks' },
    { id: 'nova',    name: 'Nova',    cd: 2.4,  dmg: 6.5, hits: 24, range: 160, text: 'Slow, enormous blast' },
  ];
  const SLOT_COST = [0, 45, 260, 1200, 5000];
  const SLOT_POWER = [1, 1.3, 1.7, 2.2, 2.8];

  // ---- economy ----
  // Past planet 300 growth eases off so numbers never overflow: planets really are endless.
  const ease = k => k <= 300 ? k : 300 + 60 * Math.log(1 + (k - 300) / 60);
  const isBoss = n => n % 10 === 0;
  const planetHp = n => 600 * (1 + Math.min(n - 1, 8) * 0.6) * Math.pow(1.31, ease(n - 1)) * (isBoss(n) ? 1.8 : 1);
  const planetCoins = n => 2100 * Math.pow(1.2, ease(n - 1)) * (isBoss(n) ? 4 : 1);
  const levelCost = (l, slot = 0) => {
    const i = Math.max(0, Math.min(SLOTS - 1, Math.floor(slot)));
    return 9 * (1 + i * 0.72) * Math.pow(1.145, l - 1);
  };
  const levelDmg = l => l * Math.pow(2, Math.floor(l / 10));
  const slotDamage = (slot, level = 1, dark = 0) => {
    const i = Math.max(0, Math.min(SLOTS - 1, Math.floor(slot)));
    return SLOT_POWER[i] * levelDmg(level) * (1 + 0.1 * dark);
  };
  const slotDps = (slot, level = 1, dark = 0) => slotDamage(slot, level, dark);
  const shotDamage = (slot, level, dark, weapon) => slotDamage(slot, level, dark) * weapon.cd / weapon.hits;
  const weaponDps = (w, level = 1, dark = 0, slot = 0) => slotDps(slot, level, dark);
  const warpGain = n => n < WARP_AT ? 0 : Math.floor(Math.pow((n - 15) / 4, 1.5));

  function newState() {
    return { v: 2, coins: 0, planet: 1, best: 1, slots: [{ w: 0, l: 1 }, ...Array(SLOTS - 1).fill(null)],
      dark: 0, warps: 0, rate: 0, last: Date.now(), mute: false, buy: 1 };
  }
  function load(raw) {
    const s = newState();
    try {
      const o = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (!o || typeof o !== 'object') return s;
      for (const [k, max] of Object.entries(SAVE_LIMITS))
        if (Number.isFinite(o[k]) && o[k] >= 0 && o[k] <= max) s[k] = o[k];
      if ([0, 1, 10].includes(o.buy)) s.buy = o.buy;
      if (s.planet > MAX_PLANET) s.planet = 1;
      if (s.best > MAX_PLANET) s.best = s.planet;
      s.planet = Math.max(1, Math.floor(s.planet)); s.best = Math.max(s.planet, Math.floor(s.best));
      s.mute = !!o.mute;
      if (Array.isArray(o.slots)) {
        const seen = new Set([0]);
        for (let i = 0; i < SLOTS; i++) {
          const q = o.slots[i];
          const level = q && Number.isFinite(q.l) ? Math.floor(q.l) : 0;
          if (!q || !Number.isInteger(q.w) || !WEAPONS[q.w] || level < 1 || level > MAX_LEVEL) continue;
          if (i === 0) {
            if (q.w === 0) s.slots[0] = { w: 0, l: level };
            continue;
          }
          if (seen.has(q.w)) continue;
          seen.add(q.w);
          s.slots[i] = { w: q.w, l: level };
        }
      }
    } catch (e) { /* unreadable save: start fresh */ }
    return s;
  }

  const rnd = seed => { let t = seed * 7919 + 13; return () => { t = (t * 1103515245 + 12345) & 0x7fffffff; return t / 0x7fffffff; }; };
  const wrap = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  function planetName(n) {
    const r = rnd(n + 40), A = ['Ka', 'Vo', 'Zy', 'Or', 'Te', 'Mu', 'Xe', 'Lu', 'Ny', 'Bra', 'Dru', 'Sol'],
      B = ['ra', 'lo', 'mi', 'thu', 'ven', 'ko', 'ri', 'da'], D = ['n', 'x', 's', 'ria', 'th', 'os', 'm', 'ne'];
    r(); const p = a => a[Math.floor(r() * a.length) % a.length];
    return p(A) + p(B) + p(D);
  }

  function makePlanet(n) {
    const r = rnd(n), boss = isBoss(n);
    const R = Math.min(30, 12 + Math.floor((n - 1) * 0.75)), pad = boss ? 5 : 0, C = R + pad, N = 2 * C + 1;
    const grid = new Array(N * N).fill(null), alive = [];
    const ph = [r() * TAU, r() * TAU, r() * TAU];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const gx = i - C, gy = j - C, d = Math.hypot(gx, gy), a = Math.atan2(gy, gx);
      const edge = R + 0.35 + (Math.sin(a * 3 + ph[0]) + Math.sin(a * 5 + ph[1]) + Math.sin(a * 9 + ph[2])) * R * 0.022;
      const ring = boss && d > R + 2.4 && d < R + 4 && Math.sin(a * 6 + ph[0]) > -0.8;
      if (d > edge && !ring) continue;
      const f = d / R;
      const c = { i, j, x: gx * CELL, y: gy * CELL, ring, hit: 0, tone: r(),
        layer: ring ? 4 : f > 0.8 ? 0 : f > 0.55 ? 1 : f > 0.3 ? 2 : 3, ore: false, hp: 0, max: 0, coins: 0,
        sec: Math.floor(((a + TAU) % TAU) / TAU * SECTORS) % SECTORS };
      grid[j * N + i] = c;
      c.k = alive.length; alive.push(c);
    }
    const hp = planetHp(n) / alive.length, coins = planetCoins(n) / alive.length;
    for (const c of alive) {
      c.ore = !c.ring && r() < 0.022;
      c.hp = c.max = hp * (c.ring ? 1.6 : c.ore ? 1.5 : 1);
      c.coins = coins * (c.ore ? 10 : 1);
    }
    return { n, boss, R, C, N, grid, alive, start: alive.length, name: planetName(n), dead: 0, age: 0 };
  }

  // ---- live game ----
  function create(state) {
    const G = { S: state, P: null, ship: { a: Math.PI / 2, r: 270, va: 0, x: 0, y: 270, head: 0, bank: 0 },
      shots: [], ev: [], turrets: [], think: 0, dwell: 0, sector: 2, goal: Math.PI / 2, orbitDir: 1, near: [], earned: 0, time: 0 };
    for (let i = 0; i < SLOTS; i++) G.turrets.push({ cd: Math.random() * 0.3, a: 0, kick: 0, tx: 0, ty: 0, beam: 0 });
    const S = () => G.S, emit = e => { if (G.ev.length < 600) G.ev.push(e); };
    const mult = () => 1 + 0.1 * S().dark;
    G.mult = mult;
    G.setPlanet = n => { G.P = makePlanet(n); G.shots.length = 0; G.think = 0; G.near = []; };
    const earn = c => { c *= mult(); S().coins += c; G.earned += c; return c; };

    const cellAt = (x, y) => {
      const P = G.P, i = Math.round(x / CELL) + P.C, j = Math.round(y / CELL) + P.C;
      if (i < 0 || j < 0 || i >= P.N || j >= P.N) return null;
      const c = P.grid[j * P.N + i];
      return c && c.hp > 0 ? c : null;
    };
    // Damages a block and returns whatever damage is left over, so strong shots carry on.
    function hit(c, d) {
      const P = G.P; if (P.dead) return 0;
      c.hit = 1;
      if (c.hp <= 0) return d;
      c.hp -= d;
      if (c.hp > 0) return 0;
      const left = -c.hp; c.hp = 0;
      const last = P.alive.pop(); if (last !== c) { P.alive[c.k] = last; last.k = c.k; }
      emit({ t: 'break', x: c.x, y: c.y, layer: c.layer, ore: c.ore, coins: earn(c.coins) });
      if (!P.alive.length) completePlanet();
      return left;
    }
    function completePlanet() {
      const P = G.P;
      P.dead = 1e-6; G.shots.length = 0;
      emit({ t: 'complete', coins: earn(planetCoins(P.n) * 0.15), boss: P.boss });
      const s = S(); s.planet = P.n + 1;
      if (s.planet > s.best) {
        s.best = s.planet;
        if (s.best === WARP_AT) emit({ t: 'warpready' });
      }
    }
    function splash(x, y, rad, d) {
      const P = G.P, m = Math.ceil(rad), ci = Math.round(x / CELL) + P.C, cj = Math.round(y / CELL) + P.C;
      for (let j = cj - m; j <= cj + m; j++) for (let i = ci - m; i <= ci + m; i++) {
        if (i < 0 || j < 0 || i >= P.N || j >= P.N || Math.hypot(i - ci, j - cj) > rad + 0.2) continue;
        const c = P.grid[j * P.N + i];
        if (!c) continue;
        if (c.hp > 0) hit(c, d);
      }
    }
    // Walks a straight line, damaging up to maxCells blocks. pierce = full damage to each.
    function ray(x, y, a, d, maxCells, pierce) {
      const st = CELL * 0.4, dx = Math.cos(a) * st, dy = Math.sin(a) * st; let n = 0, prev = null;
      for (let k = 0; k < 130; k++) {
        x += dx; y += dy;
        const c = cellAt(x, y);
        if (!c || c === prev) continue;
        prev = c;
        const left = hit(c, d); n++;
        if (G.P.dead || n >= maxCells) break;
        if (!pierce) { if (left <= 0) break; d = left; }
      }
      return { x, y };
    }

    // How far out the terrain reaches in direction a, across a corridor as wide as the hull.
    function surface(a, half) {
      const P = G.P, cx = Math.cos(a), sy = Math.sin(a), h = half + CELL / 2; let m = 0;
      for (const c of P.alive) {
        const along = c.x * cx + c.y * sy;
        if (along > m && Math.abs(c.y * cx - c.x * sy) < h) m = along;
      }
      return m;
    }
    G.surface = surface;

    function think() {
      const P = G.P, sh = G.ship, cnt = new Array(SECTORS).fill(0);
      for (const c of P.alive) cnt[c.sec]++;
      const max = Math.max(...cnt);
      if (cnt[G.sector] * 1.3 < max && G.dwell > 1.8) {
        let pick = G.sector, bd = 99;
        for (let k = 0; k < SECTORS; k++) if (cnt[k] >= max * 0.94) {
          const d = Math.abs(wrap((k + 0.5) / SECTORS * TAU - sh.a));
          if (d < bd) { bd = d; pick = k; }
        }
        G.sector = pick; G.dwell = 0;
      }
      G.goal = (G.sector + 0.5) / SECTORS * TAU;
      G.cnt = cnt;
      let dmin = 1e9;
      for (const c of P.alive) { c.d = Math.hypot(c.x - sh.x, c.y - sh.y); if (c.d < dmin) dmin = c.d; }
      G.near = P.alive.filter(c => c.d < dmin + 85);
    }
    function fly(dt) {
      const sh = G.ship, P = G.P, speed = 1.15;
      if (!P.dead) {
        const dir = G.orbitDir || Math.sign(sh.va) || 1;
        const look = Math.min(0.48, Math.abs(sh.va) * 0.85 + 0.04);
        const here = surface(sh.a, HULL), ahead = look > 0.03 ? Math.max(surface(sh.a + dir * look * 0.5, HULL), surface(sh.a + dir * look, HULL)) : here;
        const floor = (P.R + 0.5) * CELL + HOVER;
        const want = Math.max(here, ahead, floor);
        const radialRate = want > sh.r ? 240 : 150;
        const radialEase = 1 - Math.exp(-(want > sh.r ? 5.2 : 2.6) * dt);
        sh.r += clamp((want - sh.r) * radialEase, -radialRate * dt, radialRate * dt);
        if (sh.r < here + 72) sh.r += Math.min(here + 72 - sh.r, radialRate * dt);

        // Keep linear cruise speed stable as the orbit radius changes.
        const maxAngular = speed / Math.max(sh.r, 90);
        const wantedVa = dir * maxAngular;
        const angularAccel = maxAngular * 8;
        sh.va += clamp(wantedVa - sh.va, -angularAccel * dt, angularAccel * dt);
      } else {
        // Keep the ship in a slow, continuous orbit during the planet-clear transition.
        const maxAngular = speed / Math.max(sh.r, 90), wantedVa = (G.orbitDir || 1) * maxAngular;
        sh.va += clamp(wantedVa - sh.va, -maxAngular * 8 * dt, maxAngular * 8 * dt);
      }
      sh.a = wrap(sh.a + sh.va * dt);
      sh.x = Math.cos(sh.a) * sh.r; sh.y = Math.sin(sh.a) * sh.r;
      sh.bank += (clamp(sh.va * sh.r / 260, -0.75, 0.75) - sh.bank) * Math.min(1, dt * 5);
      sh.head = sh.a + Math.PI - sh.bank;
    }
    // Two columns of four turrets down the hull; +x is the bow.
    G.mount = i => {
      const sh = G.ship, lx = 18 - (i >> 1) * 12, ly = (i & 1 ? 1 : -1) * ((i >> 1) === 0 ? 8 : 11);
      const c = Math.cos(sh.head), s = Math.sin(sh.head);
      return { x: sh.x + lx * c - ly * s, y: sh.y + lx * s + ly * c };
    };
    function aim(range) {
      const P = G.P;
      const near = G.near.filter(c => c.hp > 0 && Math.hypot(c.x - G.ship.x, c.y - G.ship.y) <= range);
      if (!near.length) return null;
      let target = near[0], distance = Math.hypot(target.x - G.ship.x, target.y - G.ship.y);
      for (let i = 1; i < near.length; i++) {
        const candidate = near[i], next = Math.hypot(candidate.x - G.ship.x, candidate.y - G.ship.y);
        if (next < distance) { target = candidate; distance = next; }
      }
      return target;
    }
    const power = (slot, sl) => shotDamage(slot, sl.l, S().dark, WEAPONS[sl.w]);

    function fire(i, sl) {
      const w = WEAPONS[sl.w], tr = G.turrets[i], m = G.mount(i), d = power(i, sl);
      let c = tr.target;
      if (!c || c.hp <= 0 || Math.hypot(c.x - G.ship.x, c.y - G.ship.y) > w.range) c = tr.target = aim(w.range);
      if (!c) return;
      const a = Math.atan2(c.y - m.y, c.x - m.x);
      tr.a = a; tr.cd += w.cd; tr.kick = 1;
      const shot = (v, o) => G.shots.push({ w: w.id, x: m.x + Math.cos(a) * 9, y: m.y + Math.sin(a) * 9, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a, d, life: 3, c, ...o });
      if (w.id === 'cannon') shot(520);
      else if (w.id === 'missile') { const side = i & 1 ? 1 : -1; shot(170, { a: a + side * 0.9 }); }
      else if (w.id === 'nova') shot(210);
      else if (w.id === 'laser') {
        const e = ray(m.x, m.y, a, d, 5, false);
        tr.beam = 0.14; tr.tx = e.x; tr.ty = e.y;
      } else if (w.id === 'rail') {
        ray(m.x, m.y, a, d, 14, true);
        emit({ t: 'rail', x: m.x, y: m.y, x2: m.x + Math.cos(a) * 620, y2: m.y + Math.sin(a) * 620 });
      } else if (w.id === 'tesla') {
        const pts = [{ x: m.x, y: m.y }]; let cur = c;
        for (let k = 0; k < 6 && cur; k++) {
          pts.push({ x: cur.x, y: cur.y }); const done = cur; hit(cur, d);
          if (G.P.dead) break;
          let bd = 70, nx = null;
          for (const q of G.near) if (q.hp > 0 && q !== done && !pts.some(p => p.x === q.x && p.y === q.y)) {
            const dd = Math.hypot(q.x - done.x, q.y - done.y) + Math.random() * 30;
            if (dd < bd) { bd = dd; nx = q; }
          }
          cur = nx;
        }
        emit({ t: 'arc', pts });
      }
      emit({ t: 'fire', w: sl.w });
    }

    function moveShots(dt) {
      for (let k = G.shots.length - 1; k >= 0; k--) {
        const b = G.shots[k];
        if (b.w === 'missile') {
          const range = WEAPONS.find(q => q.id === b.w).range;
          if (!b.c || b.c.hp <= 0 || Math.hypot(b.c.x - G.ship.x, b.c.y - G.ship.y) > range) b.c = aim(range);
          if (!b.c) { G.shots.splice(k, 1); continue; }
          const want = Math.atan2(b.c.y - b.y, b.c.x - b.x);
          b.a += clamp(wrap(want - b.a), -5.5 * dt, 5.5 * dt);
          const v = Math.min(460, Math.hypot(b.vx, b.vy) + 420 * dt);
          b.vx = Math.cos(b.a) * v; b.vy = Math.sin(b.a) * v;
        }
        b.life -= dt; let gone = b.life <= 0;
        const dist = Math.hypot(b.vx, b.vy) * dt, n = Math.max(1, Math.ceil(dist / (CELL * 0.45)));
        for (let q = 0; q < n && !gone; q++) {
          b.x += b.vx * dt / n; b.y += b.vy * dt / n;
          const c = cellAt(b.x, b.y);
          if (!c) continue;
          if (b.w === 'cannon') { b.d = hit(c, b.d); emit({ t: 'spark', x: b.x, y: b.y }); if (b.d <= 0) gone = true; }
          else {
            const rad = b.w === 'nova' ? 3 : 1.5;
            emit({ t: 'boom', x: b.x, y: b.y, r: (rad + 0.6) * CELL, nova: b.w === 'nova' });
            splash(b.x, b.y, rad, b.d); gone = true;
          }
          if (G.P.dead) return;
        }
        if (gone) G.shots.splice(k, 1);
      }
    }

    G.step = dt => {
      const P = G.P; G.time += dt; P.age += dt;
      const before = G.earned;
      if (P.dead) {
        P.dead += dt; fly(dt);
        if (P.dead > 1.9) { G.setPlanet(S().planet); emit({ t: 'arrive' }); }
      } else {
        G.dwell += dt; G.think -= dt;
        if (G.think <= 0) { G.think = 0.15; think(); }
        fly(dt);
        if (P.age > 0.7) for (let i = 0; i < SLOTS; i++) {
          const sl = S().slots[i], tr = G.turrets[i];
          tr.kick = Math.max(0, tr.kick - dt * 6); tr.beam -= dt;
          if (!sl) continue;
          tr.cd -= dt;
          for (let g = 0; tr.cd <= 0 && g < 3 && !P.dead; g++) fire(i, sl);
          if (P.dead) break;
        }
        if (!P.dead) moveShots(dt);
      }
      const s = S(), k = Math.min(1, dt / 60);
      s.rate += ((G.earned - before) / dt - s.rate) * k;
    };
    G.tap = (x, y) => {
      if (G.P.dead) return false;
      const c = cellAt(x, y); if (!c) return false;
      const best = Math.max(...S().slots.map((sl, i) => sl ? power(i, sl) : 0));
      emit({ t: 'boom', x, y, r: CELL * 1.2 }); hit(c, best * 1.5); return true;
    };

    // ---- buying ----
    function unusedWeapons(s) {
      const used = new Set(s.slots.filter(Boolean).map(sl => sl.w));
      return WEAPONS.map((_, i) => i).filter(i => !used.has(i));
    }
    function shuffledWeapons(s, rng = Math.random) {
      const available = unusedWeapons(s);
      for (let i = available.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [available[i], available[j]] = [available[j], available[i]];
      }
      return available.slice(0, 2);
    }
    let pendingChoice = null;
    G.weaponOptions = (i, rng = Math.random) => {
      const s = S();
      if (!Number.isInteger(i) || i < 1 || i >= SLOTS || s.slots[i]) return [];
      return shuffledWeapons(s, rng);
    };
    G.quote = i => {
      const s = S(), sl = s.slots[i];
      if (!sl) return { n: 1, cost: SLOT_COST[i], ok: s.coins >= SLOT_COST[i] };
      let n = 0, cost = 0, l = sl.l; const want = s.buy || 400;
      while (n < want) { const c = levelCost(l + n, i); if (!s.buy && n && cost + c > s.coins) break; cost += c; n++; }
      return { n, cost, ok: s.coins >= cost };
    };
    G.buy = i => {
      const q = G.quote(i), s = S(); if (!q.ok) return null;
      if (!s.slots[i]) {
        if (pendingChoice && pendingChoice.i === i) return { type: 'choice', options: pendingChoice.options };
        const options = G.weaponOptions(i);
        if (options.length < 2) return null;
        pendingChoice = { i, options };
        return { type: 'choice', options };
      }
      s.coins -= q.cost;
      const a = Math.floor(s.slots[i].l / 10); s.slots[i].l += q.n;
      return Math.floor(s.slots[i].l / 10) > a ? 'double' : 'up';
    };
    G.chooseWeapon = (i, w) => {
      const s = S(), q = G.quote(i);
      if (!pendingChoice || pendingChoice.i !== i || !pendingChoice.options.includes(w) || !unusedWeapons(s).includes(w) || !q.ok || s.slots[i]) return false;
      s.coins -= q.cost;
      s.slots[i] = { w, l: 1 };
      pendingChoice = null;
      G.turrets[i].cd = 0.2;
      G.turrets[i].beam = 0;
      return true;
    };
    G.warp = () => {
      const s = S(), g = warpGain(s.planet); if (!g) return 0;
      const n = newState();
      G.S = Object.assign(n, { best: s.best, dark: s.dark + g, warps: s.warps + 1, mute: s.mute, buy: s.buy });
      G.setPlanet(1); return g;
    };
    G.offline = secs => secs < 60 ? 0 : S().rate * OFFLINE_RATE * Math.min(secs, OFFLINE_CAP);
    G.dps = () => S().slots.reduce((t, sl, i) => t + (sl ? slotDps(i, sl.l, S().dark) : 0), 0);
    G.setPlanet(state.planet);
    return G;
  }
  return { CELL, SLOTS, SECTORS, WEAPONS, WARP_AT, MAX_PLANET, MAX_LEVEL, create, load, newState, levelCost, levelDmg, slotDamage, slotDps, weaponDps, warpGain, isBoss, planetHp, planetCoins, makePlanet, wrap, clamp };
})();
if (typeof module !== 'undefined') module.exports = Core;
