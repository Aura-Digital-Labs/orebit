<!--
  Copyright (c) 2026 Aura Digital Labs
  SPDX-License-Identifier: MIT
-->

# Ads and analytics boundary

The codebase has a native integration point without shipping an ad SDK or making network calls from the game.

## Current contract

The web runtime exposes `CorebreakerPlatform.requestRewardedAd(placement)`. In a browser it returns `{ status: "unavailable" }`. Android receives the request through `GameBridge.requestRewardedAd` and currently returns the same safe result.

`GameBridge.track` is the single analytics boundary. It currently logs events in debug builds. A future provider can be added behind this method after consent and retention requirements are approved.

## Production integration sequence

1. Create separate AdMob app IDs for debug, internal testing, and production.
2. Add Google Mobile Ads SDK only in the Android host.
3. Add Google UMP consent before initializing ads in the EEA, UK, and other applicable regions.
4. Use test ad units and registered test devices during development.
5. Only resolve a rewarded-ad callback after the SDK reports a completed reward.
6. Keep ad placement names stable so analytics and experiments remain comparable.
7. Store IDs and signing values in CI secrets or local Gradle properties.

The game must remain fully playable when ads, analytics, or consent services are unavailable.
