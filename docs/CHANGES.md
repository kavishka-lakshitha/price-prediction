# FreshLanka — Price Prediction: Real ML Connection (Changes)

## What was wrong
- `Froentend/Pages/Farmer/PricePrediction.js` used a `getMockPrediction()` function
  (random numbers from the vegetable's name) — never called the real model.
- `Froentend/Pages/Farmer/Marketprices.js` (the screen actually opened from the
  dashboard's "Price Forecast" card) had a hardcoded fake vegetable array too.
- There was no backend route anywhere connecting to `ML Services/predict_api.py`.
- `FarmerHome.js` fetched from a placeholder IP (`192.168.1.100:5000`) that
  doesn't exist — dashboard predictions silently failed.
- The ML model only recognizes 4 vegetables (Cabbage, Carrot, Onion, Potato) and
  24 districts, but the UI offered 8 vegetables — passing an unknown vegetable
  produced a silently wrong (not error) prediction.

## What changed

### 1. `ML Services/predict_api.py`
- Added CORS so the Node backend can call it.
- Validates `vegetable` / `region` against what the model was actually trained
  on — returns a clear 400 error instead of a silently wrong prediction.
- `temperature`, `rainfall`, `humidity` are now optional — if not supplied,
  live weather is fetched from Open-Meteo (free, no API key) for the district,
  with a safe fallback if that call fails.
- Returns a `confidence` score (0–100) based on agreement across the forest's
  trees, instead of no confidence measure at all.
- New `GET /meta` endpoint returns the supported vegetable/region lists.
- Added `requirements.txt` pinned to the sklearn version the model was
  actually trained with (fixes the version-mismatch warning).

### 2. `Backend/farmer-service`
- New `controllers/predictionController.js` + `routes/predictionRoutes.js`,
  mounted at `/api/predictions`:
  - `GET /api/predictions/meta` — supported vegetables/regions (proxied from ML service)
  - `GET /api/predictions?vegetable=Carrot&district=Colombo` — single prediction
  - `GET /api/predictions/all?district=Colombo` — predictions for all supported vegetables
- Recent prices are pulled from your real `vegetables` table (last listings
  for that vegetable+district). If a district has too little history it falls
  back to other districts, then to a labeled "estimated" baseline — this is
  always reported back as `dataSource: "real" | "limited" | "estimated"` so
  the UI never presents a guess as guaranteed live data.
- Demand ("High"/"Medium"/"Low") is now derived from real listing counts for
  that vegetable/district vs the platform average, not randomly generated.
- Added `ML_SERVICE_URL` to `.env` (defaults to `http://localhost:8001`).

### 3. Frontend
- `PricePrediction.js` and `Marketprices.js` now fetch real data from the
  endpoints above. Vegetable choices are limited to what the model supports.
  Cards in Market Prices now navigate into the Price Prediction detail screen
  (previously that screen was unreachable from the app).
- `FarmerHome.js` dashboard now calls the real `/api/predictions/all`
  endpoint instead of a placeholder IP, and the three dashboard fetches no
  longer fail together as a group.

## How to run it locally
```bash
# 1) ML service
cd "ML Services"
pip install -r requirements.txt
uvicorn predict_api:app --port 8001

# 2) Farmer service (needs Postgres running + .env configured)
cd Backend/farmer-service
npm install
npm start        # http://localhost:5002

# 3) Buyer service
cd Backend/buyer-service
npm install
npm start        # http://localhost:5003

# 4) Frontend — update Froentend/config.js with your machine's LAN IP
cd Froentend
npm install
npx expo start
```

## Known limitations (by design, not bugs)
- Prediction only covers Cabbage, Carrot, Onion, Potato — the model wasn't
  trained on other vegetables. Add more once you have labeled training data.
- "Estimated" predictions use a placeholder baseline price until real
  listings exist for that vegetable — clearly flagged in the API response
  and the UI.
- `.env` files with real secrets are still committed in this project —
  remove them from version control before deploying (see below).

## Before you deploy tomorrow
- Rotate/remove the committed `.env` secrets (`JWT_SECRET`, `DB_PASSWORD`,
  `PAYHERE_MERCHANT_SECRET`, `ANTHROPIC_API_KEY`) — they're currently
  committed to git history.
- `Froentend/config.js` still points at a LAN IP (`192.168.43.143`) — this
  must point at your deployed backend URLs before release.

---

# Round 2 — 5 New Features (Farmer + Buyer)

## Run this first
```bash
psql -U postgres -d freshlanka -f Backend/migrations/002_novelty_features.sql
```
This creates two new tables: `farmer_watchlist` and `saved_farms`.

## 1. AI Selling Assistant Agent (farmer)
- **Real bug fixed first:** `FarmerAIChat.js` was calling the Anthropic API
  *directly from the mobile app* with a placeholder API key — this always
  failed, and shipping a real key that way would leak it to every user.
  Removed entirely; the app now only talks to your own backend.
- New `POST /api/ai/selling-advice` (farmer-service): pulls the farmer's real
  listings, gets real ML predictions for each, and asks Claude to turn that
  into a short bilingual (Sinhala + English) selling strategy. This is the
  "agent" part — DB + ML + LLM combined server-side, nothing invented.
- New "📊 Selling advice" quick-action in the AI chat screen.
- Also fixed: the AI chat screen itself was never reachable from anywhere in
  the app (registered in navigation but no button opened it) — added an
  "AI Assistant" card on the farmer dashboard.

## 2. Price Monitoring Agent (farmer)
- New `/api/watchlist` endpoints: add/list/remove watched vegetable+district
  pairs, plus `/api/watchlist/alerts` which re-runs the real prediction for
  each watched item and flags moves of 5%+ .
- ★ "Watch" button added to each card in Market Prices.
- "🔔 Price Alerts" banner added to the farmer dashboard when any watched
  item has a significant predicted move.

## 3. Simple Buyer Matching (buyer)
- New `GET /match?vegetable=&quantity=&district=` (buyer-service): searches
  real farmer listings, ranks same-district matches first, then by price.
- New screen `Pages/Buyer/BuyerMatch.js` ("Find Farmers" from the buyer
  dashboard) — pick a vegetable, optional quantity/district, get ranked
  results with a one-tap Call button and a Save Farm button.

## 4. Sinhala / English bilingual toggle
- New `Froentend/i18n/` — `translations.js` (dictionary) +
  `LanguageContext.js` (provider + `useLanguage()` hook, persisted with
  AsyncStorage). Wrapped around the whole app in `App.js`.
- Toggle button (EN/සිං) added to the farmer dashboard header.
- Applied to: farmer dashboard, Market Prices, and the new Find Farmers
  screen. The AI Selling Assistant already answers bilingually by design.
  Extending `t()` coverage to remaining screens is just adding more keys to
  `translations.js` — the plumbing is in place.

## 5. Saved Farms — fixed (bonus, was dead code)
- The buyer-service had a fully-written Saved Farms feature that could never
  have worked: it queried a `listings` table that doesn't exist (your real
  table is `vegetables`), and buyer-service had **no auth middleware at
  all**, so `req.user` was always undefined.
- Fixed the query, added `middleware/buyerAuth.js`, mounted
  `/saved-farms` (GET list, POST save, DELETE unsave). The existing
  `SavedFarms.js` screen (already built, was just calling a dead endpoint)
  now works, and the "Find Farmers" screen's ❤ button saves into it too.

## What's tested vs. not
- **Backend**: every new endpoint above was tested end-to-end against the
  real ML service (or with a mocked Postgres pool where a live DB wasn't
  available) — validated success paths, validation errors, and empty-data
  fallbacks.
- **Frontend**: all touched/new files pass a full JSX syntax check. UI
  screens have **not** been run inside Expo/a device in this environment —
  do a run-through on your machine before demoing, especially the AI chat
  flow (needs a real `ANTHROPIC_API_KEY` in `Backend/farmer-service/.env`)
  and the watch/save buttons (need `farmerId`/`buyerId`/`token` to actually
  be present in navigation params, which depends on your login flow).

---

# Round 3 — Auth flow fixes + local testing via ngrok

## Real bugs found and fixed
- `ConfigContext.js` (used by SignUp/SignIn screens) pointed at port 5000,
  where nothing runs. Backend auth actually lives on farmer-service (5002).
- Frontend called `/register/farmer`, `/login/farmer` etc. — the real
  backend routes are `/api/auth/farmer`, `/api/auth/login/farmer`, etc.
  (mismatched paths, so every register/login call 404'd).
- The farmer registration form never collected a "Farm Name" field, even
  though the backend requires one — registration would always fail
  validation. Added the field to `SignUp.js`.
- `Backend/farmer-service/package.json` was missing `pg`, `jsonwebtoken`,
  `bcryptjs`, and `express-rate-limit` even though the code uses all four
  (and had an unused `mongoose` dependency left over from an earlier
  version). Fixed the dependency list.

## Why ngrok is in here right now
On this device, requests from inside the Expo Go app (not the phone's own
browser) to a plain `http://LAN_IP:PORT` backend were being blocked —
consistent with Android's cleartext (non-HTTPS) traffic restrictions inside
app sandboxes, which don't apply to the system browser. Routing the
farmer-service through `ngrok http 5002` (free HTTPS tunnel) fixed it
immediately. Every fetch call that goes through `FARMER_URL` (and,
defensively, `BASE_URL` for the buyer side) now also sends the
`ngrok-skip-browser-warning: true` header, since ngrok's free tier
otherwise returns an HTML interstitial page instead of JSON on the first
hit — that was showing up as `JSON Parse error: Unexpected character: <`.

**This is a today-only local-testing workaround.** Free ngrok URLs change
every time you restart the ngrok process. Two ways forward:
1. Keep testing locally: whenever the ngrok URL changes, update
   `FARMER_URL` in `config.js` and the default in `ConfigContext.js` to the
   new `https://...ngrok-free.dev` URL, then `npx expo start -c`.
2. Deploy the backend for real (Render/Railway/etc.) — once it has a real
   HTTPS URL, swap that in instead and this entire class of problem
   (cleartext blocking, ngrok interstitials, LAN/firewall issues) goes away
   permanently, since it's no longer local dev traffic.

If you also test buyer-side features (Buyer Matching, Saved Farms) from a
physical phone, you'll likely hit the same issue on `BASE_URL` (port 5003)
— tunnel it the same way (`ngrok http 5003`) and update `BASE_URL`.

---

# Round 4 — Supervisor review fixes (Oct 2026)

## Machine learning (ML Services/)
- New `train_model.py`: reproducible training + evaluation. Run:
  `python train_model.py path/to/Vegetables_fruit_prices_with_climate_130000_2020_to_2025.csv`
- Retrained Random Forest (200 trees, depth 12): **no target leakage** (rolling mean uses only
  earlier weeks), **Crop Yield Impact Score removed**, time-ordered split (train 2020–2023,
  test 2024), 5 vegetables (Brinjal, Cabbage, Carrot, Onion, Potato) × 25 districts.
- Old bug fixed: Brinjal and Ampara were trained on but rejected by the API (drop_first one-hot).
- Results (2024 test): RF MAE 91.7 vs per-vegetable-district mean 109.1 vs naive 148.8.
  **Important:** the dataset is generated — an 11,500-row block repeated 11+ times. Every 2024
  test row is an exact copy of a training row; with one copy of the data only, RF (109.6) does
  not beat the overall mean (108.5). See thesis Chapter 3.3 / 6.4.
- `predict_api.py`: reads `model_meta.json`; 30-day rainfall from Open-Meteo; weather source
  reported as provided/live/fallback; "confidence" (always 40%) replaced by `expected_error`.
- `requirements.txt` updated (numpy 2.2.6 / pandas 2.2.3 work on Python 3.13). Reinstall:
  `pip install -r requirements.txt`

## Backend security and correctness
- JWT + role check on listings (create/update/delete), farmer orders, buyer orders, watchlist,
  stats and verdicts. User ids come from the token, never the body/URL. Wrong role → 403.
- No default JWT secret: services refuse to start if `JWT_SECRET` is missing in `.env`.
- Prices must be > 0 (create and update); non-image upload → 400.
- Stock is reduced when an order is placed and restored on cancellation (DB transaction).
- Order status transitions enforced: Pending → Confirmed → Delivered; Pending/Confirmed →
  Cancelled; Delivered/Cancelled are final (409 otherwise).
- ML service down → HTTP 502 (was 500 "fetch failed").
- Estimated (fallback) predictions no longer show a % change or create watchlist alerts.
- One selling rule (`farmer-service/utils/sellingRules.js`) used by the Selling Assistant and the
  "Best time" value on Market Prices / Price Prediction.
- Messages POST returns 201.
- New migrations: `001_base_schema.sql` (farmers, buyers, vegetables incl. is_organic) and
  `006_listing_constraints.sql`. Run 001 → 006 in order on a new database.

## Frontend
- Price Prediction / Market Prices: show backend advice; "Typical model error ± Rs X" instead of
  the 40% confidence bar; no change badge for estimated data; token sent on protected calls.
- New `Froentend/utils/advice.js`.

## Tests (Backend/tests/)
- `run_functional_tests.js` — 73 cases (58 original IDs + 15 new). Result: 73/73 passed.
- `test_ml_service.py` — 12 black-box ML cases, 12/12 passed.
- `test_explanations.js` — run with your ANTHROPIC_API_KEY to check Claude's explanations.

## You must do
1. Rotate the secrets that were committed (JWT_SECRET, DB_PASSWORD, PAYHERE secret,
   ANTHROPIC_API_KEY) and put the new values only in `.env` (not in git).
2. `cd "ML Services" && pip install -r requirements.txt` (new model needs these versions).
3. On a new DB run migrations 001–006. On your existing DB run only 006.
4. Run `node tests/test_explanations.js` with your key and put the results in Table 6.9.
5. Open the app on your phone and check the Sinhala toggle (TC-17 on-device check).

---

# Round 5 — Price forecasting completed and improved (Nov 2026)

## What was wrong
- The app still ran the **old model** trained on the generated dataset (`ML Services/veg_price_model.pkl`,
  5 vegetables x 25 districts). The real-data model described in the thesis (`ML_Real_Data/`) was never
  connected to the backend or the app.
- The real-data model only forecast one week ahead, gave no price range, and its training and serving
  feature code were two separate copies.
- The dataset ends on 9 Mar 2026 (v1.1.0 is the latest release), so "next week" forecasts were silently
  8 months old.

## What changed
### ML Services/ (replaced)
- New ensemble per horizon (gradient boosting with absolute-error loss + extra trees + ridge) trained on
  observed Dambulla/Pettah prices, 9 vegetables, wholesale + retail. 16 leak-free features (6 new ones).
- **Forecasts 1, 2 and 4 weeks ahead**, each with an **80% likely price range** (conformal-calibrated
  quantile models: 77–80% real coverage on the test period).
- Test Jan 2024 – Mar 2026: next-week MAE **41.8** (previous RF 42.8, naive 44.4, mean 122.7), R² 0.80;
  2 weeks 58.9 vs naive 65.2; 4 weeks **76.2 vs naive 91.4 (17% better)**. Better than naive in 2023, 2024 and 2025.
- `price_features.py`: one feature builder shared by training and the service (ML-11 proves they match).
- Data-freshness: every forecast says what week its data is from; data > 3 weeks old is flagged outdated.
- Seasonal "this time of year" pattern (month vs yearly average, usual 4-week direction, typical price).
- `update_prices.py` / `POST /prices` to add newer market prices; `GET /forecast?as_of=` back-tests.
- 16 tests (`ML Services/tests/test_ml_service.py`), 16/16 pass.

### Backend (farmer-service)
- `predictionController.js` rewritten for the new service: district -> nearest market (Dambulla/Pettah),
  wholesale/retail (`priceType`), vegetable-name aliases (e.g. "big onion" -> Onion), unknown district -> 400.
- `dataSource` is now `market` | `marketplace` | `outdated`. When market data is old, the forecast uses
  FreshLanka's own weekly listing prices (>= 8 of the last 12 weeks) if available. Outdated forecasts give no
  change, trend, alert or advice.
- Watchlist alerts and the Selling Assistant use the new fields (no alerts from outdated data).
- Functional suite updated (TC-06a–f, TC-07, TC-08d, TC-09): **75/75 passed** against real services and a
  fresh PostgreSQL database with migrations 001–006.

### App (Froentend)
- Price Forecast screen: next week + 2 + 4 weeks with ranges, 12-week chart with forecast bars, typical error,
  "this time of year" card, wholesale/retail switch, old-data notice.
- Market Prices: 9 vegetables, wholesale/retail chips, next-week range on each card, "OLD DATA" header pill
  instead of "LIVE" when market data is old.
- Sell Decisions notes updated. 8 new English + Sinhala labels (TC-17a: 74 keys, 0 missing).

## You must do
1. `cd "ML Services" && pip install -r requirements.txt` (same versions as before, plus httpx for tests).
2. Restart the ML service: `uvicorn predict_api:app --port 8001`.
3. To get current (not outdated) forecasts, add recent Dambulla/Pettah prices with
   `python update_prices.py new_prices.csv` (see `ML Services/README.md`).
4. Update thesis Chapter 3.3 / 6.4 numbers and figures from `ML Services/model/` (summary.json, fig_*.png).
5. Optional clean-up: delete the old `veg_price_model.pkl`, `feature_cols.pkl`, `model_meta.json`,
   `data/wfp_lka_vegetables.csv` in ML Services, and the `ML_Real_Data/` folder (its model is superseded).
6. Run the app on your phone once — the screens were syntax-checked but not run on a device here.

---

# Round 6 — Every function working, validation everywhere, professional UI (Nov 2026)

Found by reading every screen against the backend routes and then clicking through the whole
app in a real browser (62 automated browser checks).

## Broken functions that were fixed
| Problem | Fix |
|---|---|
| Cart showed fake "Carrot / Broccoli" demo items; called `/cart`, which doesn't exist; cart screen could not even be opened | Real cart (`context/CartContext.js`), cart button + count on Home and product page |
| Card payment typed raw card numbers into the app, called `/payment/card` (doesn't exist), and showed "success" even when it failed | Removed. Online payment now goes through PayHere's secure page with a server-signed link; the server marks Paid only after PayHere's verified notification |
| `/payments/hash` would sign **any** amount for anyone | Removed; replaced by `/payments/payhere/start` (owner + amount from DB) |
| "Payment success" screen linked to a screen that doesn't exist (`OrderTracking`) | New confirmation screen with real payment status, Pay now, Check status |
| Buyer notifications always failed: no `notifications` table; screen read a field that doesn't exist (`body`) | Migration 007 + notifications created on every order/payment event |
| Any buyer could mark any notification as read | Owner check |
| Farmers could not mark an order **Delivered**; the "Call" button did nothing | Mark Delivered, Call, Chat buttons; address + payment shown |
| "Sell or Wait?" never loaded (request sent without the login token) | Token sent |
| The buyer vegetable list ("See All") crashed on open | Missing theme exports added |
| List "+" button opened a removed screen | Adds 1 kg to the cart |
| Deleting a listing also deleted every order placed on it | Blocked while orders are open; hidden (kept) if it has history; FK now `ON DELETE RESTRICT` |
| No farmer sign-out, no farmer profile, no way to see or edit your own listings | Farmer Profile, My Listings screens |
| Login was forgotten every time the app closed; buyer "Logout" didn't clear anything | Saved session (`context/AuthContext.js`), real sign-out, expired-token handling |
| Registration returned the bcrypt password hash to the app and leaked server errors | Removed; generic error messages |
| "Continue with Google" button did nothing | Removed |
| Chat cleared the typed message even when sending failed | Message kept, error shown |
| Product page cart button covered the Back button | Layout fixed |
| Notification dot always shown on buyer home | Only when there are unread notifications |

## Validation
- Same rules in the app (`Froentend/utils/validation.js`) and server (`Backend/shared/validation.js`):
  names, email, NIC, Sri Lankan mobile, password strength, 25 districts, price, quantity,
  harvest date, address, chat length, IDs in URLs, JSON body size, photo type/size.
- Errors shown under each field (server field errors too), never as a silent failure.

## New backend endpoints
`POST /orders/checkout`, `GET /orders/checkout/:ref`, `POST /payments/payhere/start`,
`GET /payments/payhere/checkout/:ref`, `GET /payments/payhere/return|cancel`, `GET /notifications`
(+ read), farmer `GET/PUT /api/farmers/me`, `GET /api/notifications` (+ read),
buyer listing filters `?q=&category=&district=&sort=&min_price=&max_price=`.

## Tests (all passing)
ML 16 · backend functional 75 (test data updated to valid values) · checkout & payments 33
(`Backend/tests/run_checkout_tests.mjs`) · browser end-to-end 62 (`Froentend/e2e-tests/`).

## You must do
1. Run `Backend/migrations/007_checkout_notifications.sql` on your database.
2. Restart farmer-service and buyer-service.
3. For online payments, put your PayHere sandbox `PAYHERE_MERCHANT_ID` / `PAYHERE_MERCHANT_SECRET`
   and a public `PUBLIC_URL` (ngrok to port 5003) in `buyer-service/.env`. Otherwise use Cash on Delivery.
4. Optional: put `EXPO_PUBLIC_FARMER_URL` / `EXPO_PUBLIC_BUYER_URL` in `Froentend/.env` instead of editing config.js.
5. Delete unused files: `Pages/Buyer/CardPaymentScreen.js`, `Pages/Buyer/PlaceOrder.js`, `Pages/SignInFarmer.js`,
   `Pages/SignInFarmerStyle.js`, `Backend/buyer-service/routes/vegetableRoutes.js` (all replaced; now stubs or unused).
6. Read `VIVA_GUIDE.md` — architecture, security, transactions, payments, demo script, likely questions.
7. Test once on a real phone (camera upload, tel: links and PayHere open native apps).

---

# Round 7 — New 2026 market data + transport connected (9 Dec 2026)

Backup of every file changed in this round: `..\_backup_before_viva_fix_20261209\` (outside the project).

## Price forecasting — new data added and proven
- Mar – Dec 2026 Dambulla/Pettah prices added from the **Central Bank Daily Price Reports** (199 PDFs):
  `fetch_cbsl_reports.py` → `parse_cbsl_reports.py` → `update_prices.py` → `train_model.py`.
  The original dataset file is unchanged; new weeks are in `data/price_updates.csv` (1,422 weekly prices).
  Training data: 18,706 weekly prices to **7 Dec 2026** — forecasts are current, no longer "outdated".
- **New `evaluate_new_data.py`** reproduces all the evidence → `model/NEW_DATA_EVIDENCE.md`,
  `forward_test_2026.json`, `forward_test_2026_predictions.csv`, `fig_forward_test_2026.png`:
  - parser check 108/108 weekly prices equal to the published dataset (within Rs 0.50);
  - forward test (trained to 9 Mar, forecast Mar–Dec 2026, unseen): MAE 34.7 / 50.9 / 68.3 vs naive 35.5 / 52.1 / 71.9,
    80% range coverage 85%;
  - retrained model, test Jan 2024 – Dec 2026: MAE 40.1 / 56.8 / 74.4 vs naive 42.3 / 62.0 / 86.6; bootstrap CIs > 0.
- `train_model.py`: figure titles use the real last data week (was hard-coded "Mar 2026"); the model is identical.
- ML tests 16/16 pass with the new model.

## Transport — now really connects to drivers
- Cause of "no vehicles": the running farmer-service was started before the auto-seed fix; a restart adds
  the 8 starter vehicles when the table is empty (your `freshlanka` DB had 0).
- **Driver confirmation link** (new): each booking gets a secret link; the farmer sends it on WhatsApp; the
  driver taps Accept / Decline in any browser; the booking becomes Confirmed / Cancelled automatically and the
  farmer (and the buyer, for an order) is notified. Files: `controllers/driverLinkController.js`,
  `routes/driverLinkRoutes.js` (mounted at `/t`), migration `011_transport_driver_link.sql` (only ADDs columns;
  applied automatically on start; also in `scripts/apply-migrations.js`).
- **Ride apps** (new): "Or book on a ride app" — PickMe Truck (opens app/site; PickMe has no public API) and
  Uber (official universal link, route pre-filled). `utils/rideApps.js`; `RIDE_APPS=off` hides them.
- App: Find Transport (ride-app buttons, "Send on WhatsApp" with the link after booking) and My Transport
  ("Waiting for the driver · send the Accept link", "Driver accepted from the trip link").
- Tests: `run_transport_tests.js` TR-25…TR-33 added → **33/33 pass**.

## Verified (separate test database `freshlanka_vivatest` on ports 5102/5103/8101, removed afterwards — your DB was not used)
Transport 33/33 · checkout & payments 33/33 · DB storage 25/25 · ML 16/16 · functional 71/73
(the 2 failures: the ANTHROPIC_API_KEY in `farmer-service/.env` is rejected by Anthropic — "invalid x-api-key").
The old suites need `REQUIRE_EMAIL_VERIFICATION=false` on the test services.

## You must do (before the viva)
1. **Restart farmer-service** (and the ML service: `uvicorn predict_api:app --port 8001`) so the new code
   and the new model load. The vehicles and the 011 columns are added automatically on start.
2. Put a **valid ANTHROPIC_API_KEY** in `Backend/farmer-service/.env` (or AI chat/advice will show an error).
3. For a driver phone not on your Wi-Fi: set `PUBLIC_URL` (ngrok to port 5002) in `farmer-service/.env`.
4. Rebuild the APK / restart Expo so the phone gets the new Find Transport and My Transport screens.

## Round 8 — Whole app in Sinhala (සිංහල)
- **How it works:** every screen now imports `Text`, `TextInput` and `Alert` from
  `Froentend/i18n/autoTranslate.js` instead of `react-native` (only that import line changed
  in 38 files). When Sinhala is selected, these show each English text in Sinhala using
  `Froentend/i18n/siDictionary.js` (~800 texts: screens, buttons, alerts, form errors,
  server messages, districts, vegetables, months, statuses).
- **Safe by design:** only the *displayed* words change. Typed values, data sent to the
  server and all logic stay the same. A text with no translation is shown in English,
  so nothing can break. English mode is exactly the old app.
- **Switch:** the EN/සිං button is on the Open page, the Farmer home **and (new) the Buyer home**.
  The choice is saved (AsyncStorage `APP_LANGUAGE`).
- **Add a translation:** add a line `"English text": "සිංහල",` to `siDictionary.js`.
- **Checked:** all 54 files compile, Android bundle builds, clicked through the open,
  sign-in, sign-up, farmer home, buyer home and vegetable list screens in Sinhala on a
  separate test database, and switched EN ⇄ සිං both ways.
- Backup before this change: `../_backup_before_sinhala_20261209/`.
