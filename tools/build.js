/*
 * Copyright (c) 2026 Aura Digital Labs
 * SPDX-License-Identifier: MIT
 */

// Packs www/ into one file you can open or send anywhere: dist/corebreaker.html
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'www/index.html'), 'utf8').replace(/<script src="(.+?)"><\/script>/g,
  (_, f) => '<script>\n' + fs.readFileSync(path.join(root, 'www', f), 'utf8') + '</script>');
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/corebreaker.html'), html);
console.log('dist/corebreaker.html', (html.length / 1024).toFixed(0) + ' KB');
