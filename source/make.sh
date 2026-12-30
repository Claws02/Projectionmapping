#!/bin/sh
# Joins the parts into ../um361x-studio.html, copies it to ../index.html for GitHub Pages, and checks the script's syntax (needs Node).
cd "$(dirname "$0")" || exit 1
set -e
cat 01_head.html 0[2-9]_*.js 1[0-2]_*.js > ../um361x-studio.html
node -e 'const s=require("fs").readFileSync("../um361x-studio.html","utf8"),a="<script id=\"studio-js\">";new (require("vm").Script)(s.slice(s.indexOf(a)+a.length,s.lastIndexOf("</"+"script>")));console.log("built")'
cp ../um361x-studio.html ../index.html
