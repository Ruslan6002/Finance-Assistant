set -eu
mkdir -p dist/vendor
cp app.js db.js core.js finance.js import.js preview.js *.css *.html dist/
cp node_modules/pdfjs-dist/build/pdf{,.worker}.min.mjs dist/vendor/
cp node_modules/exceljs/dist/exceljs.min.js dist/vendor/
cp node_modules/exceljs/LICENSE dist/vendor/exceljs-license.txt
cp node_modules/pdfjs-dist/LICENSE dist/vendor/pdf-license.txt
cp manifest.webmanifest icon.svg dist/
hash=$(sha256sum dist/*.{js,html,css,svg,webmanifest} dist/vendor/* sw.js | sha256sum | cut -c1-16)
sed "s/HASH/$hash/" sw.js >dist/sw.js
