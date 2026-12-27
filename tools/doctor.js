/*
 * Copyright (c) 2026 Aura Digital Labs
 * SPDX-License-Identifier: MIT
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const required = [
  '.nvmrc',
  'package-lock.json',
  'android/gradlew',
  'android/gradle/wrapper/gradle-wrapper.jar',
  'android/gradle/wrapper/gradle-wrapper.properties',
];

const major = Number(process.versions.node.split('.')[0]);
if (major < 20) throw new Error(`Node.js 20 or newer is required. Found ${process.version}.`);
for (const relative of required) {
  if (!fs.existsSync(path.join(root, relative))) throw new Error(`Missing ${relative}`);
}

let npmVersion = 'unavailable';
try { npmVersion = execFileSync('npm', ['--version'], { encoding: 'utf8' }).trim(); } catch (_) {}
console.log(`Node ${process.version}`);
console.log(`npm ${npmVersion}`);
console.log('Web and Android project files are present. Run npm ci, then npm test.');
