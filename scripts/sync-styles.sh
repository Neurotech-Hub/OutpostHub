#!/bin/sh
# Copy the Gateway design system into gateway/, keeping the Gateway's static/
# layout so the relative font and image URLs in tokens.css still resolve.
# The Gateway is the source: change a style there, then run this script.
#
#   scripts/sync-styles.sh [path/to/Hublink-Gateway-Outpost]
set -eu

HUB="$(cd "$(dirname "$0")/.." && pwd)"
SRC="${1:-$HUB/../Hublink-Gateway-Outpost}"
STATIC="$SRC/outpost/web/static"
FILES="css/tokens.css css/base.css css/components.css css/pages.css js/chart_theme.js js/shell.js vendor/plotly/plotly-basic.min.js vendor/plotly/LICENSE"
# Images named by tokens.css and the page head. The rest stay on the Gateway.
# Favicons live in img/ (Hub artwork, not synced from the Gateway).
IMAGES="topo.webp kpi-nodes.webp kpi-transfers.webp kpi-experiments.webp"

if [ ! -f "$STATIC/css/tokens.css" ]; then
  echo "Gateway static files not found under $STATIC" >&2
  exit 1
fi

OUT="$HUB/gateway"
rm -rf "$OUT"
for file in $FILES; do
  mkdir -p "$OUT/$(dirname "$file")"
  cp "$STATIC/$file" "$OUT/$file"
done
mkdir -p "$OUT/fonts" "$OUT/img"
cp "$STATIC"/fonts/* "$OUT/fonts/"
for image in $IMAGES; do
  cp "$STATIC/img/$image" "$OUT/img/$image"
done

commit="$(git -C "$SRC" rev-parse --short HEAD 2>/dev/null || echo unknown)"
dirty=""
if [ -n "$(cd "$STATIC" && git status --porcelain -- $FILES fonts img 2>/dev/null)" ]; then
  dirty=" with uncommitted changes"
fi
cat > "$OUT/SOURCE" <<EOF
Copied from Hublink-Gateway-Outpost outpost/web/static at $commit$dirty.
Do not edit files under gateway/. Change the Gateway, then run scripts/sync-styles.sh.
EOF
echo "Synced gateway/ from $commit$dirty"
