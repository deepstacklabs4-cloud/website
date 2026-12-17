// Builds the web app into ../app for GitHub Pages.
// Step 1: esbuild bundles src/main.jsx (+ Preact) into one file.
// Step 2: Babel turns it into plain ES5 so Safari 9 (iOS 9.3.5) can run it.
// Step 3: acorn checks the result really is ES5.
const esbuild = require('esbuild');
const babel = require('@babel/core');
const acorn = require('acorn');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const out = path.join(__dirname, '..', 'app');
fs.mkdirSync(out, { recursive: true });

const r = esbuild.buildSync({
  entryPoints: [path.join(__dirname, 'src', 'main.jsx')],
  bundle: true, write: false, format: 'iife', target: 'es2017',
  jsxFactory: 'h', jsxFragment: 'Fragment', minify: false, legalComments: 'none',
});
let code = r.outputFiles[0].text;
code = babel.transformSync(code, {
  babelrc: false, configFile: false, compact: true, comments: false,
  sourceType: 'script',
  presets: [[require.resolve('@babel/preset-env'), { targets: { ie: '11', ios: '9' }, modules: false }]],
}).code;
const min = esbuild.transformSync(code, { minify: true, target: 'es5', legalComments: 'none' }).code;
acorn.parse(min, { ecmaVersion: 5 }); // throws if anything newer than ES5 slipped through
for (const bad of ['fetch(', '.finally(', 'Object.fromEntries']) {
  if (min.indexOf(bad) >= 0 && bad !== 'fetch(') console.warn('Warning: uses ' + bad);
}
fs.writeFileSync(path.join(out, 'app.js'), min);

// Static files.
for (const f of fs.readdirSync(path.join(__dirname, 'static'))) {
  fs.copyFileSync(path.join(__dirname, 'static', f), path.join(out, f));
}
fs.mkdirSync(path.join(out, 'i18n'), { recursive: true });
const i18nSrc = path.join(__dirname, 'i18n');
for (const f of fs.readdirSync(i18nSrc)) fs.copyFileSync(path.join(i18nSrc, f), path.join(out, 'i18n', f));

// Version stamp from the content, so offline caches update when anything changes.
const files = ['index.html', 'app.js', 'app.css', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png']
  .concat(fs.readdirSync(path.join(out, 'i18n')).map(f => 'i18n/' + f));
const hash = crypto.createHash('sha1');
files.forEach(f => hash.update(fs.readFileSync(path.join(out, f))));
const ver = hash.digest('hex').slice(0, 10);
// AppCache for old iPhones/iPods (Safari 9-10); service worker for newer browsers.
fs.writeFileSync(path.join(out, 'offline.appcache'),
  'CACHE MANIFEST\n# ' + ver + '\nCACHE:\n' + files.filter(f => f !== 'index.html').join('\n') + '\n\nNETWORK:\n*\n');
let sw = fs.readFileSync(path.join(out, 'sw.js'), 'utf8').replace('__VERSION__', ver).replace('__FILES__', JSON.stringify(['./'].concat(files)));
fs.writeFileSync(path.join(out, 'sw.js'), sw);
let html = fs.readFileSync(path.join(out, 'index.html'), 'utf8').replace(/__VERSION__/g, ver);
fs.writeFileSync(path.join(out, 'index.html'), html);
console.log('Built app/ version ' + ver + ', app.js ' + Math.round(min.length / 1024) + ' KB');
