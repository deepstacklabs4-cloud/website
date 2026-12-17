# Table Reads desktop downloads (Mac and Windows)

The downloads on deepstacklabs.com are this same web app inside a small native window made with
[Neutralinojs](https://neutralino.js.org) (MIT license). It uses the computer's own web view
(WebView2 on Windows, WebKit on Mac), so the files are only a few MB.

- `neutralino.config.json`: window size, fixed port 52381 (keep it fixed: the saved data belongs to
  `http://localhost:52381`, so a different port would look like an empty app), and the short list of
  native features the app may use (Save and Open windows, read/write the chosen file, open links).
- `pack.js`: copies `../app` into a Neutralino project (drops the offline cache files, adds `neutralino.js`).
- `neutralino.js`: Neutralino's client library 6.5.0 (for Windows; the Mac build swaps in 5.2.0).
- `mac/`: launcher (sets the app folder to `Contents/Resources`), `Info.plist`, icon, `lipo.py`,
  `make-dmg.sh` (ad-hoc signs with rcodesign, makes the .dmg with xorriso).
- `build-all.sh`: builds both. Windows uses Neutralino 6.5.0 with everything inside the .exe.
  Mac uses Neutralino 5.2.0 because newer Mac binaries need macOS 14; 5.2.0 runs on macOS 11 Big Sur and newer.

Binaries: `https://github.com/neutralinojs/neutralinojs/releases/download/v<version>/neutralinojs-v<version>.zip`,
client: `https://github.com/neutralinojs/neutralino.js/releases/download/v<version>/neutralino.js`.

    npm run build
    NEU65=<6.5.0 bin dir> NEU52=<5.2.0 bin dir> NEUJS52=<5.2.0 neutralino.js> NEU=<path to neu> sh desktop/build-all.sh <out dir>

The builds are not signed with an Apple Developer ID or a Windows code-signing certificate, so Mac
asks the user to confirm in System Settings → Privacy & Security, and Windows SmartScreen shows
"More info → Run anyway". Files are published as a GitHub Release on this repo and linked from the home page.
