<!--
  Copyright (c) 2026 Aura Digital Labs
  SPDX-License-Identifier: MIT
-->

# Architecture

Orebit uses a small, deterministic web runtime hosted in a native Android shell. This keeps the game playable offline and makes the game rules easy to test without Android or a graphics engine.

## Boundaries

- `www/core.js` is the rules and economy layer. It has no DOM or Android dependencies and runs in Node checks.
- `www/view.js` is the canvas renderer, input layer, save handling, and presentation logic.
- `www/platform.js` is the versioned platform boundary. Browser calls are safe no-ops, while Android can expose `OrebitHost`.
- `dist/orebit.html` is the generated web artifact.
- `android/app` is the Android host. It loads the generated artifact through `WebViewAssetLoader` and owns native lifecycle, haptics, analytics, and future ads.
- `tools/` contains build, validation, sync, and balance commands.

## Feature workflow

1. Add rules to `www/core.js` and keep them deterministic.
2. Add presentation and input behavior to `www/view.js`.
3. Use `OrebitPlatform` for native-only capabilities.
4. Add or update `tools/check.js` for rules and `tools/validate.js` for packaging.
5. Run `npm run release:prepare` before an Android build.

## Runtime principles

- No remote JavaScript, fonts, images, or game data are required to play.
- Local storage remains the source of the current save state.
- Native integrations are optional and should fail closed.
- Secrets, ad IDs, signing material, and service-account files stay outside the repository.
- Mutable browser diagnostics are available only when the page is opened with the deliberate
  `?debug` query parameter. Production Android navigation is restricted to bundled assets.
