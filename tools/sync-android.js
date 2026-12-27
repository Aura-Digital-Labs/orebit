/*
 * Copyright (c) 2026 Aura Digital Labs
 * SPDX-License-Identifier: MIT
 */

// Copies the single-file web build into the Android asset tree.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const source = path.join(root, 'dist', 'corebreaker.html');
const target = path.join(root, 'android', 'app', 'src', 'main', 'assets', 'game', 'index.html');

if (!fs.existsSync(source)) throw new Error('Missing dist/corebreaker.html. Run node tools/build.js first.');
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.copyFileSync(source, target);
console.log('android/app/src/main/assets/game/index.html', (fs.statSync(target).size / 1024).toFixed(0) + ' KB');
