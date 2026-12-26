#!/bin/sh
# Makes "Table Reads.app" and TableReads-Mac.dmg from a Neutralino 5.2 build.
# Usage: make-dmg.sh <neu dist dir (has TableReads-mac_universal + resources.neu)> <launcher> <AppIcon.icns> <version> <out dir>
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
DIST=$1; LAUNCHER=$2; ICNS=$3; VERSION=$4; OUT=$5
STAGE=$(mktemp -d)
APP="$STAGE/Table Reads.app"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
sed "s/__VERSION__/$VERSION/g" "$HERE/Info.plist" > "$APP/Contents/Info.plist"
printf 'APPL????' > "$APP/Contents/PkgInfo"
cp "$LAUNCHER" "$APP/Contents/MacOS/TableReads"
cp "$DIST/TableReads-mac_universal" "$APP/Contents/MacOS/TableReadsCore"
chmod 755 "$APP/Contents/MacOS/TableReads" "$APP/Contents/MacOS/TableReadsCore"
cp "$DIST/resources.neu" "$APP/Contents/Resources/resources.neu"
cp "$ICNS" "$APP/Contents/Resources/AppIcon.icns"
# Ad-hoc signature (no Apple developer account): Apple Silicon Macs need at least this.
rcodesign sign "$APP"
ln -s /Applications "$STAGE/Applications"
mkdir -p "$OUT"
rm -f "$OUT/TableReads-Mac.dmg"
xorriso -as mkisofs -V "Table Reads" -hfsplus -hfsplus-file-creator-type APPL '????' "/Table Reads.app" \
  -R -J -joliet-long -o "$OUT/TableReads-Mac.dmg" "$STAGE" 2>&1 | tail -2
rm -rf "$STAGE"
