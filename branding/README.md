<!--
  Copyright (c) 2026 Aura Digital Labs
  SPDX-License-Identifier: MIT
-->

# Orebit brand system

This directory is the source of truth for the public identity of the game.

## Brand decision

- Product name: **Orebit**
- Descriptor: **Idle Planet Driller**
- Primary tagline: **Break the crust. Reach the core. Warp again.**
- Brand promise: an autonomous drillship turns every planet into a satisfying upgrade and discovery loop.

## Files

- `brand-guide.md` defines the name, voice, palette, typography, logo rules, and product language.
- `store-listing.md` contains the Google Play listing copy and screenshot captions.
- `asset-spec.md` defines the production deliverables and export sizes.
- `asset-prompts.md` contains reusable prompts for generating key art, store graphics, screenshots, and social assets.
- `assets/orebit-mark.svg` is the source vector mark for the app icon and UI lockups.
- `assets/orebit-lockup.svg` is the source vector mark and wordmark arrangement.
- `assets/orebit-feature-art.png` is the first generated feature-art direction for store and social layouts.
- `exports/icons/` contains the final square PNG icon exports. Android uses `android/app/src/main/res/drawable-nodpi/orebit_icon.png`.
- `exports/screenshots/store/` contains the final gameplay screenshots captured from the built app.

## Naming and compatibility

Orebit is used consistently in the player-facing product, package metadata, Android namespace, bridge names, generated artifact, and storage key. The repository no longer carries the previous product name.

Before publishing, verify the name in Google Play search, trademark databases, social handles, and the preferred domain.
