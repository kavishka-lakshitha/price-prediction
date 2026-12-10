# FreshLanka – Test Suite

All test work is in this `testing/` folder. **No project source file is changed.**
PostgreSQL is replaced by a fake (`helpers/fakePg.js`), the Claude API by a stub, and
OSRM is turned off, so no internet, no credentials and no real data are needed.
The ML tests use the real trained model. Price uploads go to a temporary file.

| Folder | What it tests | Runner |
|---|---|---|
| `unit/` | UT-001…026: shared validation, selling rules, JWT, transport cost, PayHere hash, ML features and model | Node `node:test`, pytest |
| `frontend/` | UT-027…030: `Froentend/utils/validation.js`, `advice.js` (the app has no Jest) | Node `node:test` |
| `api/` | Farmer API (HLT, AUTH, VEG, PRD, WCH, AI, TRN, DRV, ORD, IMG, WTH, PRF, MSG, NTF), buyer API (LST, MCH, CHK, PAY, CRT, SAV, BPR), ML API (MLA) | Node, pytest + FastAPI TestClient |
| `integration/` | IT-001…014: farmer API ↔ real ML service, AI, payment flow, app ↔ server rules, ML pipeline | Node, pytest |
| `live/` | Optional read-only checks against the running services | pytest (`RUN_LIVE_TESTS=1`) |
| `test_data/` | JSON payloads, real PNG, fake “.jpg”, text file, small price CSVs | – |
| `reports/` | HTML report, coverage, JUnit XML, CSVs, `Test_Cases.xlsx`, `summary.txt` | – |

## Needs
Node.js 18+ (tested on 20.19), Python 3.11, and `ML Services/.venv` (the ML service's own venv).
The first run creates `testing/.venv` and installs only pytest, pytest-cov, pytest-html and openpyxl.
The ML libraries are re-used from `ML Services/.venv` (nothing re-installed or upgraded).

All commands are run from the `testing` folder.

## 1. Run everything (installs, tests, reports, opens the HTML report)
Windows: `scripts\run_all.bat`        Linux/Mac: `bash scripts/run_all.sh`

## 2. Run one category
| Category | Windows | Linux/Mac |
|---|---|---|
| Unit | `node --test unit` and `.venv\Scripts\python -m pytest unit -v` | `node --test unit` and `.venv/bin/python -m pytest unit -v` |
| API | `node --test api` and `.venv\Scripts\python -m pytest api -v` | `node --test api` and `.venv/bin/python -m pytest api -v` |
| Integration | `node --test integration` and `.venv\Scripts\python -m pytest integration -v` | same with `.venv/bin/python` |
| Frontend | `node --test frontend` | `node --test frontend` |

## 3. Run one test by ID
Python: `.venv\Scripts\python -m pytest -k UT_024 -v`
Node: `node --test --test-name-pattern=UT_013 unit api integration frontend`

## 4. Coverage (HTML report in `reports/coverage_html/index.html`)
`.venv\Scripts\python -m pytest --cov=price_features --cov=predict_api --cov-report=html:reports/coverage_html`
`node --test --experimental-test-coverage unit api integration frontend`

## 5. Verbose live output (for a demo)
`node --test --test-reporter=spec api` and `.venv\Scripts\python -m pytest -v -s api`

## 6. Mock mode (default) and live mode
Default: everything mocked, offline. Live (read-only GETs to the running app, start `start-backend.bat` first):
Windows `set RUN_LIVE_TESTS=1` then `.venv\Scripts\python -m pytest live -v`;
Linux/Mac `RUN_LIVE_TESTS=1 .venv/bin/python -m pytest live -v`.

## 7. Rebuild the Excel file from the last results
`python scripts/generate_excel.py` (or `.venv\Scripts\python scripts\generate_excel.py`)
→ `reports/Test_Cases.xlsx` (sheets: Unit Testing, Backend API Testing, Integration Testing) and one CSV per sheet.

## Notes
* Express answers a wrong HTTP method with **404** (“No route: …”), not 405; the FastAPI ML service answers **405**. The tests check the real behaviour.
* IT-015 (phone app) and IT-016 (real PayHere sandbox) are manual and shown as “Not Run (manual)”.
