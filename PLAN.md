<!--
  Copyright (c) 2026 Aura Digital Labs
  SPDX-License-Identifier: MIT
-->

# Orebit: plan and handoff

Working title; nobody has checked whether the name is free. Last updated 2026-12-27.

**The game:** a minimalist 2D idle game for Android. An autonomous drillship flies around block-built worlds and breaks them automatically. The player spends credits on weapon slots, random weapon choices, and upgrades to reach tougher cores, from world 1 to infinity.

**The goal:** publish a stable Android App Bundle on Google Play, keep the game playable offline, and add optional monetization without coupling game rules to ad or analytics providers.

## Status

| Step | State |
|---|---|
| 1. Playable version | Done |
| 2. Playtest and tune | Tuned with a simulated player. **Waiting for the owner's feedback** on ship speed, zoom and early pacing |
| 3. Production stack | Done: validation, build, platform bridge, CI, docs, and generated Android asset sync |
| 4. Android project | Scaffolded: secure WebView host, lifecycle handling, haptics, analytics boundary, ad boundary, release signing hooks |
| 5. Store materials (icon, screenshots, description, privacy policy) | Brand system and first key art drafted; screenshots and policy still needed |
| 6. Play Console account | Not started; the owner must do this |
| 7. Closed test | Not started |
| 8. Ads and purchases, then launch | Not started |

Not tested yet: a real Android phone, the sound effects (never listened to), and smoothness on a real screen.

The project is now a Git repository with a public remote and a production-oriented build path.

## What the owner asked for

- Good looking, minimalistic and simple.
- Weapons fill slots, and the ship shoots by itself.
- Planets are made of blocks and never run out.
- The ship **moves by itself to the densest part of the planet**.
- The planet **stays still**, and the **camera is pinned to the ship**.
- It should be hard to put down.

## Production stack

The runtime stays plain JavaScript so the game can run offline with no remote assets. The repository now has a production boundary around it.

- `package.json` defines repeatable web, validation, balance, and Android preparation commands.
- `www/platform.js` is the versioned browser/native integration boundary.
- `android/` is a native Android WebView host using `WebViewAssetLoader` and Java 17.
- `tools/sync-android.js` copies the generated web build into the Android asset tree.
- `tools/validate.js` checks the generated artifact and Android integration points.
- `.github/workflows/ci.yml` runs web checks and an Android debug build.
- `.github/workflows/release-android.yml` builds a signed AAB from CI secrets.
- `docs/ADS.md` defines the AdMob, consent, and analytics integration sequence.
- `docs/RELEASE.md` defines the Google Play release process.
- `docs/TEAM-WORKFLOW.md` defines team ownership and definition of done.

## Files

| File | Purpose |
|---|---|
| `www/core.js` | All rules: economy, planets, autopilot, weapons, buying, Warp, offline coins. No drawing. Also runs in Node |
| `www/view.js` | Canvas drawing, camera, sound, controls, saving |
| `www/index.html` | Page, styles, dialogs |
| `tools/build.js` | Packs `www/` into `dist/orebit.html` |
| `tools/balance.js` | A bot plays the real rules and prints the pacing |
| `tools/validate.js` | Production packaging checks |
| `tools/sync-android.js` | Copies the web artifact into Android assets |
| `tools/check.js` | Rule checks |
| `dist/orebit.html` | Built game in one file. Do not edit by hand |

Plain JavaScript and Canvas: no engine, framework, npm packages or network access.

```bash
node tools/check.js
node tools/balance.js 60
node tools/balance.js 180 3
node tools/build.js
```

`balance.js` takes minutes to simulate, then an optional number of Warps. Run the build after every change in `www/`, then open `dist/orebit.html`.

## How it works

**Ship.** The planet is split into 8 sectors. The ship leaves its sector when another has over 1.3x as many blocks and it has stayed at least 1.8 seconds. It moves in polar coordinates and keeps its distance from the nearest terrain, so it flies into craters it has opened. When under 45% of the blocks remain, it goes for the core by the shortest way in.

**Camera.** Locked to the ship, never rotates, and looks ahead toward the planet. It zooms out for the core explosion, then returns. A mini-map shows the whole planet.

**Planets.** The radius grows from 6 to 20 blocks. Destroying the core ends the planet and pays for every remaining block plus a 15% bonus. Ore blocks (about 2%) pay 10x. Every 10th planet is a boss with an armour ring, 1.8x health and 4x coins. Growth eases off after planet 300 so numbers never overflow.

**Weapons.** The first slot starts with a Cannon. Each paid slot unlock offers two random weapons that are not already installed. Levels belong to the slot, and damage doubles every 10 levels.

| Weapon | Availability | Behaviour |
|---|---|---|
| Cannon | Starter weapon | Fast single shots |
| Laser | Random slot choice | Continuous beam |
| Missile | Random slot choice | Homing, small explosion |
| Railgun | Random slot choice | Pierces in a line |
| Tesla | Random slot choice | Jumps between blocks |
| Nova | Random slot choice | Slow, large explosion |

**Other systems**
- 5 weapon slots, with four paid unlocks. Each unlock presents two unused weapons.
- Tapping a visible block deals a small extra hit.
- Warp, from planet 25: restart from planet 1, rebuild the weapon loadout with fresh choices, and gain dark matter. Each dark matter adds 10% damage and coins.
- Offline coins: 50% of the recent earning rate, for up to 8 hours.
- Saves to `localStorage` under `orebit.save`. Keep old saves loading when the format changes; `Core.load` validates them.

**Where to tune**

| To change | Look in |
|---|---|
| Ship speed | `speed` in `fly()`, `core.js` |
| Distance from the planet | `HOVER`, `core.js` |
| Zoom and look-ahead | `base`, `lx`, `ly` in `draw()`, `view.js` |
| Difficulty and income | `planetHp`, `planetCoins`, `levelCost`, `SLOT_COST`, `core.js` |

## Pacing now

From the bot, which upgrades instantly, so real players will be slower.

| Moment | Time |
|---|---|
| First upgrade | 13 s |
| First planet destroyed | 27 s |
| Planet 10 | 2.3 min |
| Planet 25, Warp opens | about 10 min |
| Slows sharply, so Warp pays off | about 30 min, near planet 60 |

## Keeping players

- Built: fast first upgrade, a visible next goal, strong feedback, ore surprises, bosses, offline coins, Warp.
- Ideas, not agreed or built: daily gift, achievements, ship skins.
- Recommended against: punished streaks, fake countdowns, forced ads.

## Next steps

1. **Get the owner's feedback** and tune the feel.
2. **Android build.** Install Android Studio, Java 17, and API 35. Run `npm run release:prepare`, open `android/`, and build on a physical device.
3. **App ID.** The owner must choose the final application ID before the first Play upload. Update `android/app/build.gradle.kts` before release signing.
4. **Store materials.** Create the icon set, screenshots, store description, privacy policy page, data safety answers, and content rating.
5. **Play Console.** Create the publisher account, complete identity and testing requirements, and confirm the current target Android version and policy requirements on Google Play Console.
6. **Monetization.** Add Google Mobile Ads and UMP behind `GameBridge`, use test devices first, and keep the no-network browser path fully playable. Start with optional rewarded ads after consent and analytics review.

## Constraints

- **Company laptop.** The owner wants to use only software on its authorized list.
  - Listed: Node.js, npm, VS Code, Git, Chrome, Android Studio, Gradle, Temurin JDK, Flutter, Gimp, Blender, Audacity, Figma, Canva.
  - Not listed: Unity, Godot, GDevelop, Unreal, Capacitor, Play Console, AdMob, Firebase.
  - Prohibited: Oracle Java, Docker Desktop, Anaconda.
- **Open questions for the owner:** whether a personal paid project is allowed on this laptop, who owns the work, and whether the unlisted services are allowed. A personal computer avoids most of this. Use personal accounts for publishing and payments.
- **Commits:** contributors use focused task branches and pull requests. Commit messages are
  short plain-text sentences. Repository authorship and licensing follow the project
  contribution policy.
- **Owner-only actions:** accounts, passwords, payments, ID checks and accepting terms.

## Known quirks

- macOS blocked a local Python web server from reading this folder. Open the built file directly instead.
- The Claude app's preview pane does not load separate script files, so use `dist/orebit.html` there. It also redraws slowly; judge smoothness in Chrome.
- Debug diagnostics are available only with the deliberate `?debug` query parameter.
  Production Android navigation is restricted to bundled assets and production telemetry is
  disabled until consent is implemented.
