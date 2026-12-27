<!--
  Copyright (c) 2026 Aura Digital Labs
  SPDX-License-Identifier: MIT
-->

# Android host

The Android app is a thin, offline-first WebView host around the bundled game. It keeps game rules in the web runtime and gives the native layer a versioned boundary for haptics, analytics, rewarded ads, and future platform services.

## Build locally

1. Install Android Studio with an Android SDK for API 35 and a Java 17 runtime.
2. Run `npm run release:prepare` from the repository root.
3. Open this `android/` directory in Android Studio or run `gradle -p android assembleDebug`.

The repository does not commit a Gradle wrapper yet. Android Studio can generate one for the team’s chosen Gradle distribution, or CI can use the pinned Gradle version in `.github/workflows/ci.yml`.

## Release configuration

Release signing is supplied through Gradle properties or CI secrets. Never commit a keystore or passwords.

- `ADMOB_APP_ID`
- `RELEASE_STORE_FILE`
- `RELEASE_STORE_PASSWORD`
- `RELEASE_KEY_ALIAS`
- `RELEASE_KEY_PASSWORD`

The default AdMob value is Google’s test application ID. Replace it before any production build that includes the Mobile Ads SDK.
