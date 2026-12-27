<!--
  Copyright (c) 2026 Aura Digital Labs
  SPDX-License-Identifier: MIT
-->

# Android release process

## Local release candidate

```bash
npm ci
npm run release:prepare
gradle -p android bundleRelease --no-daemon
```

Use a Java 17 runtime, Android SDK API 35, and the Gradle version configured in CI. Configure release signing through private Gradle properties. Never commit a keystore.

## CI release

The `Android release` workflow runs on a `v*` tag or manual dispatch. Configure these repository secrets before using it:

- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`
- `ADMOB_APP_ID`

The workflow publishes an `.aab` artifact. Google Play publication stays a deliberate release step until the Play Console account, package name, signing ownership, content rating, privacy policy, and service account are configured.

## Store readiness checklist

- Confirm the final application ID in `android/app/build.gradle.kts`.
- Replace the test AdMob app ID with the production ID.
- Add the Google Mobile Ads and UMP dependencies after consent requirements are approved.
- Complete privacy policy, data safety, content rating, screenshots, icon, and closed-test requirements.
- Verify offline play, resume/pause, back navigation, save migration, and rewarded-ad failure paths on physical Android devices.
