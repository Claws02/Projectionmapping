#!/bin/sh
# Joins the parts into ../index.html, one page for the big screen and for the phones, and checks the script's syntax (needs Node).
# The noise and light helpers come from the studio's own source.
cd "$(dirname "$0")" || exit 1
set -e
S=../../source
{ cat 01_page.html; printf '<script type="text/plain" id="lib-link">\n'; cat ../vendor/trystero-nostr.min.js; printf '\n</script>\n<script>\n'; cat ../vendor/qrcode.js; printf '\n</script>\n<script id="wall-js">\n"use strict";\n'
  cat $S/03_designs.js $S/03b_show_acts.js 02_rooms.js 03_sounds.js 10_rules.js 20_picture.js 30_sound.js 40_link.js 50_room.js 60_phone.js 70_wall.js; printf '</script>\n</body>\n</html>\n'; } > ../index.html
node -e 'const s=require("fs").readFileSync("../index.html","utf8"),a="<script id=\"wall-js\">";new (require("vm").Script)(s.slice(s.indexOf(a)+a.length,s.lastIndexOf("</"+"script>")));console.log("built",Math.round(s.length/1024)+" KB")'
