<!--
  Copyright (c) 2026 Aura Digital Labs
  SPDX-License-Identifier: MIT
-->

# Corebreaker

Corebreaker is an offline-first idle mining game. An autonomous ship circles block-built planets, equips weapons, breaks through the crust, and advances toward an endless sequence of worlds. The web runtime is packaged inside a native Android host for Google Play distribution.

## Run locally

Open `dist/corebreaker.html` directly in a browser, or serve the folder with any static web server.

The source lives in `www/`. After editing `www/index.html`, `www/view.js`, or `www/core.js`, rebuild the distributable file.

```bash
node tools/check.js
node tools/build.js
```

For the full production check and Android asset sync:

```bash
npm run test
npm run release:prepare
```

## Project layout

- `www/core.js` contains the game rules and economy
- `www/view.js` contains the canvas renderer, controls, sound, and save handling
- `www/index.html` contains the interface and visual system
- `dist/corebreaker.html` is the single-file build
- `tools/check.js` runs the rule checks
- `tools/balance.js` simulates progression

## Production stack

- Zero-dependency web game runtime for fast offline play and deterministic rule checks
- Android WebView host with secure local asset loading, lifecycle handling, haptics, and platform bridge
- CI checks for web validation and Android debug builds
- Release workflow for signed Android App Bundles
- Versioned integration boundary for AdMob rewarded ads, consent, analytics, and future platform services

Read `docs/ARCHITECTURE.md`, `docs/TEAM-WORKFLOW.md`, `docs/ADS.md`, and `docs/RELEASE.md` before adding a feature.

