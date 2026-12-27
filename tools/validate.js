/*
 * Copyright (c) 2026 Aura Digital Labs
 * SPDX-License-Identifier: MIT
 */

const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.join(__dirname, '..');
const read = relative => fs.readFileSync(path.join(root, relative), 'utf8');
const exists = relative => fs.existsSync(path.join(root, relative));

assert(exists('www/index.html'), 'missing web entrypoint');
assert(exists('www/platform.js'), 'missing platform bridge');
assert(exists('www/core.js'), 'missing game rules');
assert(exists('www/view.js'), 'missing game view');
assert(exists('dist/corebreaker.html'), 'missing distributable build');
assert(exists('android/settings.gradle.kts'), 'missing Android project');
assert(exists('android/app/src/main/java/com/corebreaker/app/MainActivity.java'), 'missing Android host');
assert(exists('android/app/src/main/java/com/corebreaker/app/GameBridge.java'), 'missing native bridge');
assert(exists('android/app/src/main/assets/game/index.html'), 'missing synchronized Android game asset');

const html = read('dist/corebreaker.html');
for (const token of ['CorebreakerPlatform', 'Core', 'window.Game']) assert(html.includes(token), `build missing ${token}`);
assert(!/<script src="/.test(html), 'build still references external scripts');
assert(read('android/app/src/main/assets/game/index.html') === html, 'Android game asset is out of sync with dist');

const manifest = read('android/app/src/main/AndroidManifest.xml');
assert(manifest.includes('${ADMOB_APP_ID}'), 'AdMob manifest placeholder is missing');

console.log('production validation passed');
