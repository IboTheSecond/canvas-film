// Copies the exact library files and the minimal example into site/ so the page can run them as plain scripts (no build).
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), site = path.join(root, 'site');
const files = [['lib/core.js', 'lib/core.js'], ['lib/shots.js', 'lib/shots.js'], ['examples/minimal/film.js', 'lib/film.js']];
fs.mkdirSync(path.join(site, 'lib'), { recursive: true });
for (const [from, to] of files) { fs.copyFileSync(path.join(root, from), path.join(site, to)); console.log('site/' + to); }
