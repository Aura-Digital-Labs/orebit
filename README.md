<!--
  Copyright (c) 2026 Aura Digital Labs
  SPDX-License-Identifier: MIT
-->

# Orebit

Orebit is an offline-first idle planet-drilling game. An autonomous drillship circles block-built worlds, equips drill tools, breaks through the crust, and advances toward an endless sequence of cores. The web runtime is packaged inside a native Android host for Google Play distribution.

## Run locally

Install Node.js 20, then run the environment check and install the locked toolchain.

```bash
npm run doctor
npm ci
```

Open `dist/orebit.html` directly in a browser, or serve the folder with any static web server.

The source lives in `www/`. After editing `www/index.html`, `www/view.js`, or `www/core.js`, rebuild the distributable file.

```bash
npm test
npm run build
```

For the full production check and Android asset sync:

```bash
npm run test
npm run release:prepare
(cd android && ./gradlew assembleDebug --no-daemon)
```

Android development uses Java 17 and Android SDK API 35. The committed Gradle wrapper
downloads Gradle 8.9 and verifies its checksum. Android Studio can import the `android/`
project after the web asset preparation step.

## Project layout

- `www/core.js` contains the game rules and economy
- `www/view.js` contains the canvas renderer, controls, sound, and save handling
- `www/index.html` contains the interface and visual system
- `dist/orebit.html` is the single-file build
- `tools/check.js` runs the rule checks
- `tools/balance.js` simulates progression

## Production stack

- Zero-dependency web game runtime for fast offline play and deterministic rule checks
- Android WebView host with secure local asset loading, lifecycle handling, haptics, and platform bridge
- CI checks for web validation and Android debug builds
- Release workflow for signed Android App Bundles
- Versioned integration boundary for AdMob rewarded ads, consent, analytics, and future platform services

Read `docs/ARCHITECTURE.md`, `docs/TEAM-WORKFLOW.md`, `docs/ADS.md`, and `docs/RELEASE.md` before adding a feature.

Contributors should also read `CONTRIBUTING.md`. Generated files are checked-in release
outputs. Run `npm run release:prepare` and include both `dist/orebit.html` and
`android/app/src/main/assets/game/index.html` in the same change.

The public identity is documented in `branding/README.md`. It contains the Orebit brand guide, store listing copy, asset specifications, reusable image prompts, and source logo assets.

