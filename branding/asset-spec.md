<!--
  Copyright (c) 2026 Aura Digital Labs
  SPDX-License-Identifier: MIT
-->

# Orebit asset specification

## Required production assets

| Asset | Recommended source | Output |
|---|---|---|
| App icon | `assets/orebit-mark.svg` and `exports/icons/` | PNG exports at 512, 192, 144, 96, 72, 48, and 36 pixels |
| Header mark | `assets/orebit-mark.svg` | SVG or transparent PNG |
| Store feature graphic | Generated key art using `asset-prompts.md` | 1024 x 500 PNG |
| Store screenshots | `exports/screenshots/store/` | 1920 x 1204 PNG, full gameplay frame |
| Social launch card | Generated key art using `asset-prompts.md` | 1200 x 630 PNG |
| Square social post | Generated key art using `asset-prompts.md` | 1080 x 1080 PNG |
| Store icon background | `#080F1E` or transparent | No photographic texture |

## App icon composition

Use a centered crystal-core mark with generous padding. The dark aperture should remain visible at small sizes. The icon should use Void, Orbit Cyan, Ore Gold, and Ice White. Do not place a tiny drillship, game title, or tagline inside the icon.

## Store art composition

Use the drillship in the foreground, a block-built world around a bright core in the middle distance, and open Void space around the edges for cropping. Keep the main subject inside the central 70 percent of the frame. Add typography during final layout in Figma or Canva rather than relying on generated artwork to render text accurately.

## Screenshot treatment

The final set in `exports/screenshots/store/` is captured from the real game UI with no browser chrome. Keep all gameplay text legible. Never cover the core, drillship, credits, or upgrade controls. Add captions in a separate store-layout pass if a campaign needs them.
