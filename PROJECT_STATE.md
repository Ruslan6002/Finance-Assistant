# Finance Assistant 0.1.0 preview
develop · ES modules, IndexedDB v1, integer tiyn, npm for local build dependencies. Run npm ci, node --test, serve via HTTP. Mobile tests use Playwright and optional CHROME path. No personal fixtures.

### Add transactional ledger and mobile account editor
app.js, core.js, db.js, HTML/CSS, mobile.cjs, package.json. Chromium 375px restart and tabs passed. Next implement ownership, matching and reconciliation. Pages pending.

### Calculate splits, reserves, liabilities and confirmed pairs
Stage 2 core in finance.js, app.js and finance.test.js. Two unit scenarios and mobile passed. Separate fees only, embedded fee suggestions pending. Next build import adapters.

### Bundle local PDF and spreadsheet readers with transactional preview
Stage 3 import.js, preview.js, build.sh, lockfile, app and index. Six synthetic signed PDF text profiles and CSV overlap tests passed. Actual bank layouts and multiline records unverified. Next budget and analytics.

### Add budget, vehicle history and financial reports
app.js and finance.js: budget, analytics, vehicle and annual plan. 10 tests including full tanks and savings plus mobile passed. Unfunded commitments manual. Next validate backups and test offline deployment.

### Validate JSON restore and cache the complete offline build
Stage 5 app, finance, manifest, icon, service worker, HTML, build and mobile test. Chromium CSV, backup restore, rejected write and offline reload passed. Next try Pages workflow and WebKit. Preview only.

### Deploy tested preview from develop to GitHub Pages
Pages workflow prepared under .github/workflows. Build and mobile verified locally. Next verify GitHub run and public URL.

### Verify fee-aware matching and offline WebKit acceptance
app.js, finance.js, tests, formatted modules. 12 tests plus mobile Chromium and WebKit passed (synthetic PDF, XLSX, CSV, JSON, offline). Pages creation denied in run 50763279961. Next enable Pages Source GitHub Actions then rerun. Keep preview until statement layouts verified.

### Keep edited imports idempotent and retain a downloadable build
import.js, preview.js, app.js, style, tests, README, Pages workflow. 13 unit checks plus both mobile engines passed. Stage 3 tested on synthetic formats only. Stage 5 build retained before deployment. Pages creation returned Resource not accessible by integration. Next enable GitHub Actions in Settings > Pages and rerun Finance Pages for develop. Verify public URL, bank-specific multiline samples and physical iPhone before stable.

- Pages source enabled. pages.yml reuses tested artifact from run 50763831201 for this publication only. No repeated tests. Next confirm deployment and live preview URL. Physical iPhone and bank layouts pending.

- Added Base64 UTF-8 restore and export in app.js; shared JSON validation and transactional restore. Publication via develop push; CI and physical iPhone verification pending. No user data committed.

- PWA update prompt and manual check added in app.js/sw.js; checks on launch, foreground, online and every 15 minutes while visible; opt-in activation, defer while editor open. IndexedDB untouched. CI and on-device update transition pending; verify from old installed build, cancel/retry, offline error and data retention.

- Simplified home in app.js/style.css: free personal balance, income/expense, remaining daily limit, visible card balances. Account visibility is non-destructive (auto/show/hide). Detailed budget and unclassified operations moved to Analysis; transfer/import available in Operations. Added homeAccounts() and two regression tests in finance.test.js. Default hides empty, archived, business and deposit/reserve accounts; quick entry defaults to visible account with largest balance. Financial formulas and IndexedDB unchanged. CI and physical iPhone UI verification pending.

- Next active work order: WORK_ORDER_0.2.0.md (READY). UX simplification, account editing, bank import/reconciliation, category search, budget and acceptance tests. Specification committed; implementation not yet started under this order. Resume on develop and verify current CI before changes.

- Stage 1 (0.2.0-preview.1): compact income/expense form on home, positive amount validation, active account selection, optional date/owner/comment, existing full editor retained. No schema or calculation changes. CI required before Pages deployment; physical iPhone acceptance pending. Stop after deployment for user feedback; next stage account editor.

- 0.2.0 checkpoint: stages 2–6 implementation committed in chat-0.2.0; stage-0.2.test.js added. Tests not executed yet. Real PDFs, browser/iPhone, full reconciliation and migration remain unverified. Next: run CI on development branch before merging/publishing.

- Sandbox preview: separate IndexedDB database selected by URL mode; settings toggle, persistent banner, reset restricted to sandbox, existing JSON restore for copying. No financial formulas changed. Browser isolation and deployment not yet verified; virtual date and one-click copy deferred.
