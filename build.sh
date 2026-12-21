set -eu
mkdir -p dist/vendor
cp app.js db.js core.js finance.js import.js preview.js *.css *.html dist/
cp node_modules/pdfjs-dist/build/pdf{,.worker}.min.mjs dist/vendor/
cp node_modules/exceljs/dist/exceljs.min.js dist/vendor/
cp node_modules/exceljs/LICENSE dist/vendor/exceljs-license.txt
cp node_modules/pdfjs-dist/LICENSE dist/vendor/pdf-license.txt
