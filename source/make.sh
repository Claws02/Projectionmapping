#!/bin/sh
# Joins the parts into ../um361x-studio.html, copies it to ../index.html for GitHub Pages, and checks the script's syntax (needs Node).
cd "$(dirname "$0")" || exit 1
set -e
cat 01_head.html 02_core.js 03_designs.js 03_environments.js 03b_show_acts.js 03c_living_acts.js 04_state.js 05_render.js 06_media.js 07_audio.js 07b_score.js 08_output.js 09_editor.js 10_stage.js 11_panels.js 11b_show.js 11c_screens.js 12_boot.js > ../um361x-studio.html
node -e 'const s=require("fs").readFileSync("../um361x-studio.html","utf8"),a="<script id=\"studio-js\">";new (require("vm").Script)(s.slice(s.indexOf(a)+a.length,s.lastIndexOf("</"+"script>")));console.log("built")'
cp ../um361x-studio.html ../index.html
