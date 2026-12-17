#!/bin/sh
# Builds the Windows .exe and Mac .dmg from the built web app (run `npm run build` first).
# Needs: Neutralino binaries 6.5.0 in $NEU65 and 5.2.0 (macOS 11+) in $NEU52, neutralino.js 5.2.0 at $NEUJS52,
# the neu CLI (@neutralinojs/neu) as $NEU, zig (pip ziglang), rcodesign and xorriso. See README.md.
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
OUT=${1:-$HERE/../desktop-out}
VERSION=0.1.0
W=$(mktemp -d)
# Windows: Neutralino 6.5, files packed inside the .exe.
node "$HERE/pack.js" "$W/win" "$NEU65"
(cd "$W/win" && "$NEU" build --embed-resources >/dev/null)
mkdir -p "$OUT"
cp "$W/win/dist/TableReads/TableReads-win_x64.exe" "$OUT/TableReads-Windows.exe"
# Mac: Neutralino 5.2 (runs on macOS 11 Big Sur and newer), wrapped in an .app inside a .dmg.
node "$HERE/pack.js" "$W/mac" "$NEU52"
cp "$NEUJS52" "$W/mac/www/neutralino.js"
sed -i 's/"6.5.0"/"5.2.0"/g' "$W/mac/neutralino.config.json"
(cd "$W/mac" && "$NEU" build >/dev/null)
for a in x86_64 aarch64; do python3 -m ziglang cc -target $a-macos.11.0 -O2 -o "$W/launcher-$a" "$HERE/mac/launcher.c"; done
python3 "$HERE/mac/lipo.py" "$W/launcher" "$W/launcher-x86_64" "$W/launcher-aarch64"
python3 -c "from PIL import Image; Image.open('$HERE/mac/icon-1024.png').save('$W/AppIcon.icns', sizes=[(16,16),(32,32),(64,64),(128,128),(256,256),(512,512),(1024,1024)])"
"$HERE/mac/make-dmg.sh" "$W/mac/dist/TableReads" "$W/launcher" "$W/AppIcon.icns" "$VERSION" "$OUT"
rm -rf "$W"
ls -la "$OUT"
