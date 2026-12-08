#!/bin/sh
# Copia la web (los ficheros de la raíz del repo) a worker/public para que el Worker también la sirva.
set -e
cd "$(dirname "$0")/.."
rm -rf worker/public && mkdir -p worker/public
cp index.html app.js i18n.js style.css sw.js manifest.webmanifest stats.html stats.js sponsors.json worker/public/
cp -r icons sponsors fondos fonts worker/public/
