#!/bin/sh
set -eu
ROOT="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
SRC="$ROOT/src"
INFO="$SRC/appinfo/info.xml"
[ -f "$INFO" ] || { echo "ERROR: $INFO not found" >&2; exit 1; }
APP_ID="$(sed -n 's:.*<id>\([^<]*\)</id>.*:\1:p' "$INFO" | head -n 1)"
VERSION="$(sed -n 's:.*<version>\([^<]*\)</version>.*:\1:p' "$INFO" | head -n 1)"
[ -n "$APP_ID" ] || { echo "ERROR: app id not found" >&2; exit 1; }
[ -n "$VERSION" ] || { echo "ERROR: version not found" >&2; exit 1; }
command -v npm >/dev/null 2>&1 || { echo "ERROR: npm was not found" >&2; exit 1; }
command -v zip >/dev/null 2>&1 || { echo "ERROR: zip was not found" >&2; exit 1; }
command -v unzip >/dev/null 2>&1 || { echo "ERROR: unzip was not found" >&2; exit 1; }
# Každý soubor čtený instalačním skriptem musí být součástí zdrojového ZIPu.
INSTALL_FILES="scripts/custom-apps-safety.sh scripts/install-transaction.sh scripts/ensure-schema.php build/tests/php/cache.php build/tools/verify-core-install.php"
for file in $INSTALL_FILES; do
 [ -f "$ROOT/$file" ] || { echo "ERROR: missing installer dependency: $file" >&2; exit 1; }
done
python3 "$ROOT/scripts/check-appstore-metadata.py"
cd "$ROOT/build"
# 2026-12-04 / 0.30.1: run an explicit, blocking security audit.
# Registry failure or HIGH/CRITICAL findings must not produce a release.
npm ci --no-audit
npm audit --audit-level=high
npm run check
npm run build
# Release policy: canonical artifacts never contain JavaScript source maps.
if find "$SRC/js" -type f -name '*.map' -print | grep -q .; then
 echo "ERROR: release policy violation: source map found in src/js" >&2
 find "$SRC/js" -type f -name '*.map' -print >&2
 exit 1
fi
if grep -R -n -E 'sourceMappingURL[[:space:]]*=' "$SRC/js" --include='*.js' >/dev/null 2>&1; then
 echo "ERROR: release policy violation: sourceMappingURL found in runtime JS" >&2
 grep -R -n -E 'sourceMappingURL[[:space:]]*=' "$SRC/js" --include='*.js' >&2 || true
 exit 1
fi
RUNTIME_ITEMS="appinfo css img js l10n lib"
for item in $RUNTIME_ITEMS; do [ -e "$SRC/$item" ] || { echo "ERROR: missing src/$item" >&2; exit 1; }; done
STAGE="$ROOT/.build"; APP="$STAGE/$APP_ID"; SOURCE="$STAGE/hc-shared-app-core-$VERSION"; RELEASE="$ROOT/release"
rm -rf "$STAGE"; mkdir -p "$APP" "$SOURCE" "$RELEASE"
for item in $RUNTIME_ITEMS; do cp -R "$SRC/$item" "$APP/$item"; done
cp "$ROOT/LICENSE" "$APP/LICENSE"
cp "$ROOT/CHANGELOG.md" "$APP/CHANGELOG.md"
cp "$ROOT/CHANGELOG.cs.md" "$APP/CHANGELOG.cs.md"
(cd "$ROOT" && tar --exclude='__pycache__' --exclude='*.pyc' --exclude='build/node_modules' --exclude='build/examples/empty-app/node_modules' -cf - .gitignore LICENSE CHANGELOG.md CHANGELOG.cs.md README.md README_CZ.md install.sh uninstall.sh build-release.sh scripts build doc docs src assets .github) | (cd "$SOURCE" && tar -xf -)
for file in $INSTALL_FILES; do
 [ -f "$SOURCE/$file" ] || { echo "ERROR: source stage omits installer dependency: $file" >&2; exit 1; }
done
# Build into a private staging directory. A failed build must not destroy the last good release.
OUTPUT="$STAGE/output"
mkdir -p "$OUTPUT"
(
 cd "$STAGE"
 tar -czf "$OUTPUT/$APP_ID-$VERSION.tar.gz" "$APP_ID"
 zip -qr "$OUTPUT/$APP_ID-$VERSION.zip" "$APP_ID"
 zip -qr "$OUTPUT/core-$VERSION-full-source.zip" "hc-shared-app-core-$VERSION"
)
SOURCE_ZIP="$OUTPUT/core-$VERSION-full-source.zip"
RUNTIME_ZIP="$OUTPUT/$APP_ID-$VERSION.zip"
unzip -tqq "$SOURCE_ZIP"
# Packaged artifacts must also satisfy the source-map ban.
if unzip -Z1 "$SOURCE_ZIP" | grep -E '\.map$' >/dev/null; then
 echo "ERROR: release policy violation: source map found in full-source ZIP" >&2
 unzip -Z1 "$SOURCE_ZIP" | grep -E '\.map$' >&2
 exit 1
fi
if [ -f "$RUNTIME_ZIP" ] && unzip -Z1 "$RUNTIME_ZIP" | grep -E '\.map$' >/dev/null; then
 echo "ERROR: release policy violation: source map found in runtime ZIP" >&2
 unzip -Z1 "$RUNTIME_ZIP" | grep -E '\.map$' >&2
 exit 1
fi
for file in $INSTALL_FILES; do
 unzip -Z1 "$SOURCE_ZIP" | grep -Fx "hc-shared-app-core-$VERSION/$file" >/dev/null || {
  echo "ERROR: source ZIP omits installer dependency: $file" >&2; exit 1;
 }
done
python3 "$ROOT/scripts/verify-release.py" "$RUNTIME_ZIP" "$SOURCE_ZIP" "$APP_ID" "$VERSION"
# Publish atomically only after validation. Keep previous releases for rollback.
for artifact in "$OUTPUT"/*; do
 name="$(basename "$artifact")"
 cp "$artifact" "$RELEASE/.$name.tmp.$$"
 mv -f "$RELEASE/.$name.tmp.$$" "$RELEASE/$name"
done
(cd "$RELEASE" && sha256sum "$APP_ID-$VERSION.zip" "$APP_ID-$VERSION.tar.gz" "core-$VERSION-full-source.zip" > "SHA256SUMS-$VERSION.txt")
rm -rf "$STAGE"
echo "Built release/$APP_ID-$VERSION.tar.gz"
[ -f "$RELEASE/$APP_ID-$VERSION.zip" ] && echo "Built release/$APP_ID-$VERSION.zip"
[ -f "$RELEASE/core-$VERSION-full-source.zip" ] && echo "Built release/core-$VERSION-full-source.zip"
