# Table Reads web app

Source for https://deepstacklabs.com/app — a browser version of the Table Reads Android app.

- No accounts and no server: all data is saved in the browser (`localStorage`) in the same shape as the
  Android app's backup file (`table-reads-backup`, version 3), so backups move both ways.
- Built for old devices first: the output is plain ES5 (checked with acorn) and runs on iOS 9.3 Safari
  (2014-2015 iPod touch / iPhone 5s era) as well as current Chrome and Safari.
- Offline: AppCache (`offline.appcache`) for old Safari, a service worker (`sw.js`) for newer browsers.
- Languages: the same `i18n/*.json` files as the Android app, looked up by English wording.

## Build

```
cd app-src
npm install
npm run build     # writes ../app (commit it: GitHub Pages serves it as is)
```

`src/` is Preact + JSX. `build.js` bundles with esbuild, lowers to ES5 with Babel, minifies, checks that
the result is ES5, copies `static/` and `i18n/`, and stamps a version into the offline caches.

When the Android app changes its translations, copy `app/src/main/assets/i18n/*.json` into `app-src/i18n/`.
