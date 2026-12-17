// Packs the built web app (../app) into the Mac and Windows downloads.
// Run from app-src after `npm run build`: node desktop/pack.js <work dir> <neutralino bin dir>
// The work dir gets www/ (the app + Neutralino's small helper script) and dist/.
// Then run `npx neu build --embed-resources` in the work dir (see desktop/README.md).
const fs = require('fs');
const path = require('path');

const work = path.resolve(process.argv[2] || 'desktop-work');
const bin = path.resolve(process.argv[3] || 'bin');
const app = path.join(__dirname, '..', '..', 'app');
const www = path.join(work, 'www');
fs.rmSync(www, { recursive: true, force: true });
fs.mkdirSync(path.join(www, 'i18n'), { recursive: true });

const skip = { 'offline.appcache': 1, 'sw.js': 1, 'manifest.webmanifest': 1 };
for (const f of fs.readdirSync(app)) {
  if (skip[f] || f === 'i18n') continue;
  fs.copyFileSync(path.join(app, f), path.join(www, f));
}
for (const f of fs.readdirSync(path.join(app, 'i18n'))) fs.copyFileSync(path.join(app, 'i18n', f), path.join(www, 'i18n', f));
fs.copyFileSync(path.join(__dirname, 'neutralino.js'), path.join(www, 'neutralino.js'));

// No offline cache or web-install bits in the desktop window; load Neutralino's helpers first.
let html = fs.readFileSync(path.join(www, 'index.html'), 'utf8')
  .replace(' manifest="offline.appcache"', '')
  .replace(/<link rel="manifest"[^>]*>\n/, '')
  .replace('<script src="app.js', '<script src="/__neutralino_globals.js"></script>\n<script src="neutralino.js"></script>\n<script src="app.js');
fs.writeFileSync(path.join(www, 'index.html'), html);

fs.copyFileSync(path.join(__dirname, 'neutralino.config.json'), path.join(work, 'neutralino.config.json'));
fs.mkdirSync(path.join(work, 'bin'), { recursive: true });
for (const f of fs.readdirSync(bin)) fs.copyFileSync(path.join(bin, f), path.join(work, 'bin', f));
console.log('Ready in ' + work);
