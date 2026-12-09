#!/usr/bin/env bash
# Renders one SVG to a PNG beside it, <name>.png, size by size pixels on white.
# Usage: render_svg.sh <file.svg> [size]
# Firefox refuses windows below about 200 pixels, so the shot is taken larger and cropped.
set -euo pipefail

size="${2:-96}"
svg="$(cygpath -m "$(realpath "$1")")"
png="${svg%.svg}.png"
helper="$(cygpath -m "$(dirname "$(realpath "$0")")")/render_svg.html"
temp="$(cygpath -m "${TMP:-/tmp}")"
profile="$temp/firefox_profile_render_svg"
shot="$temp/render_svg_shot.png"
window=$(( size > 200 ? size : 200 ))

mkdir -p "$profile"
echo 'user_pref("layout.css.devPixelsPerPx", "1.0");' > "$profile/user.js"

"/c/Program Files/Mozilla Firefox/firefox.exe" --headless --no-remote --profile "$(cygpath -w "$profile")" \
  --screenshot "$(cygpath -w "$shot")" --window-size="$window,$window" \
  "file:///$helper?size=$size&file=file:///$svg" > /dev/null 2>&1

python -c "import sys; from PIL import Image; Image.open(sys.argv[1]).crop((0, 0, int(sys.argv[3]), int(sys.argv[3]))).save(sys.argv[2])" "$shot" "$png" "$size"
echo "$png"
