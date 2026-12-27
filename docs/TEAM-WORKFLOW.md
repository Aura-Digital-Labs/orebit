<!--
  Copyright (c) 2026 Aura Digital Labs
  SPDX-License-Identifier: MIT
-->

# Team workflow

## Branches and changes

- Keep `main` releasable.
- Use short task branches such as `feat/weapon-upgrades`, `fix/save-migration`, or `test/android-resume`.
- Keep commits focused and use one short sentence for each commit message.
- Open a pull request for gameplay, platform, monetization, or release changes.

## Ownership by area

- Game rules and economy: `www/core.js`
- Game presentation and controls: `www/view.js`, `www/index.html`
- Native Android lifecycle and integrations: `android/app/src/main`
- Build and packaging: `tools/`, `android/`, `.github/workflows/`
- Release and compliance: `docs/RELEASE.md`, `docs/ADS.md`

## Definition of done

- The feature has a rule check or validation coverage.
- Browser play still works without a network connection.
- `npm run test` passes.
- `npm run release:prepare` leaves the Android asset synchronized.
- Android-only behavior fails safely in the browser.
- User-facing copy, privacy implications, and release configuration are documented.
