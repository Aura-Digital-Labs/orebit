# Corebreaker

Corebreaker is a browser-based idle mining game. An autonomous ship circles block-built planets, equips weapons, breaks through the crust, and advances toward an endless sequence of worlds.

## Run locally

Open `dist/corebreaker.html` directly in a browser, or serve the folder with any static web server.

The source lives in `www/`. After editing `www/index.html`, `www/view.js`, or `www/core.js`, rebuild the distributable file.

```bash
node tools/check.js
node tools/build.js
```

## Project layout

- `www/core.js` contains the game rules and economy
- `www/view.js` contains the canvas renderer, controls, sound, and save handling
- `www/index.html` contains the interface and visual system
- `dist/corebreaker.html` is the single-file build
- `tools/check.js` runs the rule checks
- `tools/balance.js` simulates progression

