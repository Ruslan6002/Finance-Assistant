# Tasks — 0.1.0-stable
- [x] 1. Architecture, IndexedDB, account CRUD, manual journal, responsive UI.
- [x] 2. Domain calculations, ownership splits, debt, transfer matching, reconciliation and unit tests.
- [ ] 3. PDF adapters for six statement types, CSV/XLSX, preview, deduplication and fixtures.
- [x] 4. Budget, savings, taxes, vehicle, analytics and tests.
- [ ] 5. Backup/restore, offline PWA, mobile and acceptance tests, GitHub Pages publication.
Check off only verified tasks; add granular subtasks as needed. See SPEC.md.
- app.js, core.js, db.js, HTML/CSS, mobile.cjs, package.json. Chromium 375px restart and tabs passed. Next implement ownership, matching and reconciliation. Pages pending.
- Stage 2 core in finance.js, app.js and finance.test.js. Two unit scenarios and mobile passed. Separate fees only, embedded fee suggestions pending. Next build import adapters.
- Stage 3 import.js, preview.js, build.sh, lockfile, app and index. Six synthetic signed PDF text profiles and CSV overlap tests passed. Actual bank layouts and multiline records unverified. Next budget and analytics.
- app.js and finance.js: budget, analytics, vehicle and annual plan. 10 tests including full tanks and savings plus mobile passed. Unfunded commitments manual. Next validate backups and test offline deployment.
- Stage 5 app, finance, manifest, icon, service worker, HTML, build and mobile test. Chromium CSV, backup restore, rejected write and offline reload passed. Next try Pages workflow and WebKit. Preview only.
- Pages workflow prepared under .github/workflows. Build and mobile verified locally. Next verify GitHub run and public URL.
- app.js, finance.js, tests, formatted modules. 12 tests plus mobile Chromium and WebKit passed (synthetic PDF, XLSX, CSV, JSON, offline). Pages creation denied in run 50763279961. Next enable Pages Source GitHub Actions then rerun. Keep preview until statement layouts verified.
- import.js, preview.js, app.js, style, tests, README, Pages workflow. 13 unit checks plus both mobile engines passed. Stage 3 tested on synthetic formats only. Stage 5 build retained before deployment. Pages creation returned Resource not accessible by integration. Next enable GitHub Actions in Settings > Pages and rerun Finance Pages for develop. Verify public URL, bank-specific multiline samples and physical iPhone before stable.

- Pages source enabled. pages.yml reuses tested artifact from run 50763831201 for this publication only. No repeated tests. Next confirm deployment and live preview URL. Physical iPhone and bank layouts pending.

- [ ] Verify Base64 restore/export and new PWA update notification/manual check on physical iPhone, including deferred activation, offline handling and retained data.

- [ ] Verify simplified home on iPhone: account visibility, daily remaining limit, quick actions, and access to all accounts and detailed analysis. Regression tests added; CI pending.

## Active work order: 0.2.0-preview
- [ ] Execute [WORK_ORDER_0.2.0.md](WORK_ORDER_0.2.0.md), starting with audit of existing changes. Track each stage separately; retain unresolved 0.1.0 acceptance items.

- [ ] Stage 1 quick entry implemented; verify CI, Pages and physical iPhone before marking accepted. Next: account editor only after user approval.

- 0.2.0 checkpoint: stages 2–6 implementation committed in chat-0.2.0; stage-0.2.test.js added. Tests not executed yet. Real PDFs, browser/iPhone, full reconciliation and migration remain unverified. Next: run CI on development branch before merging/publishing.

- [ ] Verify sandbox isolation, restart, reset, JSON restore and return to real mode in browser before publishing.
