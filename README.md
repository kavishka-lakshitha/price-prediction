# FreshLanka kavishka

FreshLanka is a farm-to-table platform connecting Sri Lankan farmers directly with buyers (retailers, hotels, restaurants, households). It combines a React Native / Expo mobile app, three Node.js/Express backend services, a PostgreSQL database, and a Python FastAPI machine-learning service that predicts vegetable prices. An AI assistant (Claude) gives farmers bilingual (Sinhala + English) selling and freshness advice.

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Setup & Installation](#setup--installation)
- [Environment Variables](#environment-variables)
- [Database Schema & Migrations](#database-schema--migrations)
- [API Reference](#api-reference)
- [Running the App](#running-the-app)
- [Testing](#testing)
- [Local Development with ngrok](#local-development-with-ngrok)
- [Known Limitations](#known-limitations)
- [Security Notes](#security-notes)
- [Roadmap](#roadmap)

---

## Features

### Farmer
- **Registration / Login** – JWT-based auth with farm details (NIC, farm name, land size, farming practice, surplus capacity).
- **Add / Edit / Remove Vegetable Listings** – up to 5 photos, price, quantity, harvest date, district, description; every field validated inline. **My Listings** shows stock and open orders, with Edit, Mark sold out and Remove (a listing with open orders can't be removed; one with past orders is hidden so order history is kept).
- **Profile** – edit farm details, change password, sign out.
- **Notifications** – new orders, cancellations and payments, plus price alerts from the watchlist.
- **Price Forecast** – next-week, 2-week and 4-week price forecasts with an 80% likely price range for 9 vegetables (Beans, Brinjal, Cabbage, Carrot, Onion, Potato, Pumpkin, Snake Gourd, Tomato), wholesale or retail, from a model trained on observed Dambulla/Pettah market prices (2016–2026). Each district is served by its nearest market.
- **Market Prices** – all 9 vegetables with last market price, next-week forecast and range, 12-week sparkline, trend and demand; wholesale/retail toggle.
- **AI Selling Assistant** – computes a real verdict per listing (`SELL_NOW` / `WAIT` / `FIND_BUYER`) from listing age, price trend and demand, then explains it bilingually via Claude.
- **Freshness Advisor** – flags aging listings against typical shelf-life guidelines and gives a concrete action plan.
- **Price Monitoring / Watchlist** – watch vegetable + district pairs and get alerts on 5%+ predicted moves.
- **Orders** – incoming orders with buyer, delivery address and payment status; Confirm → Mark Delivered, or Cancel (stock returned, buyer notified); call or chat with the buyer.
- **Messaging** – chat with buyers.
- **AI Chat (FreshBot)** – general farming assistant (disease, pests, soil, irrigation, market) answering in Sinhala + English.

### Buyer
- **Registration / Login** – JWT-based auth with business details (business reg. no, business type, volume requirement, payment method).
- **Browse Vegetables** – search and list (only active listings with stock), detail screen with stock-limited quantity.
- **Simple Buyer Matching** – enter vegetable, quantity and district to get ranked real farmer listings (same-district first, then cheapest).
- **Cart & Checkout** – cart kept on the phone per buyer; checkout places every item in **one database transaction** (prices and stock read from the database). Pay by **Cash on Delivery** or **PayHere** (server-signed checkout page; the payment is marked Paid only after PayHere's signed notification).
- **Orders** – order list/detail with payment and delivery details, cancel while Pending/Confirmed, complete an unpaid PayHere payment.
- **Saved Farms** – bookmark farmers and save directly from the matching screen.
- **Messaging** – chat with farmers.
- **Profile & Notifications** – edit profile / password (validated), sign out; notifications for order updates and payments.

### Platform
- **Bilingual UI** – Sinhala / English toggle (persisted with AsyncStorage) covering the farmer dashboard, market prices and buyer matching.
- **Real ML price engine** – ensemble (gradient boosting + extra trees + ridge) served over FastAPI; beats the naive "same as last week" forecast at every horizon on 2024–2026 test data; seasonal "this time of year" patterns; data-freshness checks.
- **Saved login** – the session (JWT) is kept on the phone until sign-out or expiry; an expired/invalid token sends the user back to the start screen.
- **Validation everywhere** – the same rules in the app (`Froentend/utils/validation.js`) and on the server (`Backend/shared/validation.js`); inline error messages under each field.
- **Agent pattern** – deterministic decisions computed in code from real data; the LLM only explains them (never invents numbers).

---

## Tech Stack

| Layer | Technology |
|---|---|
| Mobile app | React Native 0.81, Expo SDK 54, React 19, React Navigation (native-stack) |
| Styling | NativeWind (Tailwind for RN), Tailwind CSS, global.css |
| State / storage | React Context (ConfigContext, LanguageContext), AsyncStorage |
| Auth service | Node.js, Express, PostgreSQL, bcryptjs, jsonwebtoken, express-rate-limit |
| Farmer service | Node.js, Express 5, PostgreSQL (`pg`), Multer (uploads), JWT |
| Buyer service | Node.js, Express 4, PostgreSQL (`pg`), JWT, PayHere payments |
| ML service | Python, FastAPI, Uvicorn, scikit-learn 1.7.2 (HistGradientBoosting, ExtraTrees, Ridge, quantile models), pandas, joblib |
| AI / LLM | Anthropic Claude (via backend proxy), Open-Meteo (weather, no API key) |
| Database | PostgreSQL |
| Tooling | Expo CLI, Docker (farmer-service), ngrok (local testing) |

---

## Architecture

```
┌──────────────────────┐
│  Expo Mobile App     │  React Native (Froentend/)
│  (farmer + buyer)    │
└──────────┬───────────┘
           │ REST (JSON over HTTPS)
     ┌─────┼───────────────────────────┐
     │                                  │
┌────▼────────────┐          ┌──────────▼─────────┐
│  farmer-service │          │   buyer-service    │
│  :5002          │          │   :5003            │
│  auth, listings │          │  listings, match,  │
│  orders, msgs   │          │  cart, orders,     │
│  predictions    │          │  payments, msgs    │
│  watchlist, AI  │          │  saved farms       │
└───┬─────┬───┬───┘          └──────────┬─────────┘
    │     │   │                          │
    │     │   └──────► Anthropic Claude (AI advice/chat)
    │     └──────────► ML service :8001 (FastAPI price model)
    │                          │
    └──────────┬───────────────┘
               ▼
        ┌─────────────────┐
        │  PostgreSQL      │  farmers, buyers, vegetables,
        │  (freshlanka)    │  orders, messages, watchlist,
        └─────────────────┘  saved_farms
```

- The **mobile app never talks to Anthropic directly** — all AI calls are proxied through `farmer-service`, keeping the API key server-side.
- The **ML service** validates vegetable/market/price type, forecasts 1/2/4 weeks ahead with an 80% price range, and reports how old its market data is. If the market data is more than 3 weeks old, the backend uses FreshLanka's own weekly listing prices when there are enough of them; otherwise the forecast is labelled outdated and gives no trend/alert/advice. See `ML Services/README.md`.
- Prices used for prediction come from real `vegetables` table rows, with a clearly-labeled fallback (`dataSource: real | limited | estimated`).

---

## Project Structure

```
FreshLanka New/
├── Backend/
│   ├── migrations/                   # SQL migrations (run in order)
│   │   ├── 002_novelty_features.sql  # farmer_watchlist, saved_farms
│   │   ├── 003_listing_created_at.sql# vegetables.created_at
│   │   ├── 004_orders.sql            # orders table
│   │   └── 005_messages.sql          # messages table
│   ├── farmer-service/               # port 5002
│   │   ├── server.js
│   │   ├── Dockerfile
│   │   ├── .env
│   │   ├── controllers/              # vegetable, order, prediction, watchlist,
│   │   │                             #   weather, messages, selling/freshness agents
│   │   ├── routes/                   # auth, vegetable, order, prediction,
│   │   │                             #   watchlist, weather, messages, aiChat
│   │   ├── middleware/               # authMiddleware, farmerAuth, requireRole, upload, errorHandler
│   │   ├── utils/                    # db.js, sellingRules.js
│   │   └── uploads/                  # uploaded listing photos
│   ├── buyer-service/                # port 5003
│   │   ├── server.js
│   │   ├── .env
│   │   ├── controllers/              # listing, match, order, payment,
│   │   │                             #   savedFarms, messages, buyerProfile, notifications
│   │   ├── routes/                   # listing, match, order, payment,
│   │   │                             #   savedFarms, messages, buyer, notifications
│   │   ├── middleware/               # buyerAuth.js
│   │   └── utils/
│   ├── shared/                       # validation, notifications helpers
│   └── tests/                        # functional + checkout test suites
│
├── Froentend/                        # React Native / Expo app
│   ├── App.js                        # Root navigator + providers
│   ├── index.js
│   ├── config.js                     # finds the backend automatically (or from .env)
│   ├── ConfigContext.js              # gives screens the farmer URL
│   ├── .env.example                  # only needed for APK / ngrok / cloud
│   ├── i18n/
│   │   ├── LanguageContext.js        # provider + useLanguage() hook
│   │   └── translations.js           # en / si dictionary
│   ├── Pages/
│   │   ├── OpenPage.js, Home.js, SignUp.js,
│   │   ├── SignInFarmer*.js, SignInBuyer.js, ForgotPassword.js
│   │   ├── FarmerHome.js + FarmerHomeStyles.js
│   │   ├── Farmer/                   # Addvegetable, Vieworders, Marketprices,
│   │   │                             #   PricePrediction, FarmerAIChat, SellDecisions,
│   │   │                             #   FarmerNotifications, FarmerChatList/Screen
│   │   └── Buyer/                    # Buyerhome, BuyerMatch, VegetableList,
│   │                                 #   VegetableDetail, Cartscreen, PlaceOrder,
│   │                                 #   Payment/CardPayment, MyOrders, OrderDetail,
│   │                                 #   SavedFarms, BuyerProfile, EditProfile,
│   │                                 #   Notifications, ChatList/Screen
│   ├── assets/
│   ├── app.json, babel.config.js, metro.config.js
│   └── package.json
│
├── ML Services/                      # Python ML service (see ML Services/README.md)
│   ├── predict_api.py                # FastAPI: /forecast, /forecast/all, /predict, /meta, /prices
│   ├── price_features.py             # shared feature builder (training = serving)
│   ├── train_model.py                # training + evaluation + figures
│   ├── update_prices.py              # add newer market prices from a CSV
│   ├── data/                         # vegetablesSriLanka weekly prices (+ price_updates.csv)
│   ├── model/                        # forecast_models.joblib, model_meta.json, results, figures
│   ├── tests/test_ml_service.py      # ML-01 … ML-16
│   └── requirements.txt
│
├── start-backend.bat                 # starts ML + farmer + buyer services
├── start-app.bat                     # starts Expo for the phone
├── allow-firewall.bat                # run once as Administrator
├── SETUP_GUIDE.md
├── CHANGES.md
└── .gitignore
```

---

## Prerequisites

- **Node.js** >= 18
- **npm**
- **PostgreSQL** >= 13 (running locally or remote)
- **Python** >= 3.9 (for the ML service)
- **Expo Go** app on a phone, or an Android emulator / iOS simulator
- (Optional) **ngrok** for exposing local backends to a physical device
- (Optional) **Docker** for containerizing the farmer-service

---

## Setup & Installation

### 1. Database

Create the database and run the migrations in order:

```bash
psql -U postgres -c "CREATE DATABASE freshlanka;"

psql -U postgres -d freshlanka -f "Backend/migrations/001_base_schema.sql"
psql -U postgres -d freshlanka -f "Backend/migrations/002_novelty_features.sql"
psql -U postgres -d freshlanka -f "Backend/migrations/003_listing_created_at.sql"
psql -U postgres -d freshlanka -f "Backend/migrations/004_orders.sql"
psql -U postgres -d freshlanka -f "Backend/migrations/005_messages.sql"
psql -U postgres -d freshlanka -f "Backend/migrations/006_listing_constraints.sql"
psql -U postgres -d freshlanka -f "Backend/migrations/007_checkout_notifications.sql"   # checkout, payments, notifications
```

> `farmers`, `buyers` and `vegetables` are core tables. Columns expected:
> - `farmers`: id, first_name, last_name, nic, mobile, email, district, farm_name, land_size, farming_practice, surplus_capacity, password
> - `buyers`: id, first_name, last_name, business_name, business_reg_no, business_type, mobile, email, district, volume_requirement, payment_method, password
> - `vegetables`: id, farmer_id, name, category, price, quantity, harvest_date, district, description, photos (JSONB), created_at

### 2. ML Service (FastAPI)

```bash
cd "ML Services"
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn predict_api:app --port 8001
```

Verify: `GET http://localhost:8001/meta`

### 3. Farmer Service

```bash
cd Backend/farmer-service
npm install
npm start        # http://localhost:5002
```

### 4. Buyer Service

```bash
cd Backend/buyer-service
npm install
npm start        # http://localhost:5003
```

### 5. Frontend (Expo)

```bash
cd Froentend
npm install
npx expo start -c
```

Then scan the QR code with Expo Go on your Android phone. No IP address to edit — see **Running on your Android phone** below.

---

## Environment Variables

### `Backend/farmer-service/.env`

```env
FARMER_PORT=5002

DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=your_password
DB_NAME=freshlanka

JWT_SECRET=your_jwt_secret

# Anthropic API key — used server-side only, never shipped to the app
ANTHROPIC_API_KEY=sk-ant-...

# FastAPI price-prediction service
ML_SERVICE_URL=http://localhost:8001
```

### `Backend/buyer-service/.env`

```env
BUYER_PORT=5003

DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=your_password
DB_NAME=freshlanka

JWT_SECRET=your_jwt_secret

# PayHere payment gateway (sandbox account: https://sandbox.payhere.lk)
PAYHERE_MERCHANT_ID=your_merchant_id
PAYHERE_MERCHANT_SECRET=your_merchant_secret
PAYHERE_SANDBOX=true
# Address PayHere's servers can reach for the payment notification (e.g. an ngrok https URL
# to port 5003). Without it, online payments stay "Unpaid" because PayHere cannot reach a LAN IP.
PUBLIC_URL=https://your-tunnel.ngrok-free.app
```

Without `PAYHERE_MERCHANT_ID` / `PAYHERE_MERCHANT_SECRET` the app still works: the PayHere option shows a clear message and buyers use Cash on Delivery.

### `Froentend/.env` (server addresses for the app)

```env
EXPO_PUBLIC_FARMER_URL=http://192.168.1.10:5002
EXPO_PUBLIC_BUYER_URL=http://192.168.1.10:5003
```

Optional. During development the app uses your PC's IP automatically (taken from the Expo dev server), so you normally don't need this file. Set these only for an APK build or an ngrok / cloud backend, then restart with `npx expo start -c`.

---

## Database Schema & Migrations

| Table | Purpose | Key columns |
|---|---|---|
| `farmers` | Farmer accounts | id, nic, email, farm_name, password (bcrypt) |
| `buyers` | Buyer accounts | id, email, business_reg_no, password (bcrypt) |
| `vegetables` | Listings | id, farmer_id, name, price, quantity, district, harvest_date, photos (JSONB), created_at |
| `orders` | Orders | id, buyer_id, farmer_id, vegetable_id, quantity, price_per_kg, total_price, status, created_at |
| `messages` | Farmer ↔ buyer chat | id, sender_id/type, receiver_id/type, content, order_id, is_read, created_at |
| `farmer_watchlist` | Price alerts | id, farmer_id, vegetable, district, UNIQUE(farmer_id, vegetable, district) |
| `saved_farms` | Buyer bookmarks | id, buyer_id, farmer_id, UNIQUE(buyer_id, farmer_id) |

**Migration order:** `002` → `003` → `004` → `005`.

---

## API Reference

### Farmer Service — `http://localhost:5002`

**Auth** (`/api/auth`)
| Method | Path | Description |
|---|---|---|
| POST | `/api/auth/farmer` | Register farmer |
| POST | `/api/auth/buyer` | Register buyer |
| POST | `/api/auth/login/farmer` | Farmer login (rate-limited) |
| POST | `/api/auth/login/buyer` | Buyer login (rate-limited) |

**Vegetables** (`/api/vegetables`)
| Method | Path | Description |
|---|---|---|
| POST | `/api/vegetables` | Add listing (multipart, up to 5 `photos`) |
| GET | `/api/vegetables?farmer_id=` | List (optionally by farmer) |
| GET | `/api/vegetables/:id` | Get one |
| PUT | `/api/vegetables/:id` | Update |
| DELETE | `/api/vegetables/:id` | Delete (removes photos from disk) |

**Predictions** (`/api/predictions`)
| Method | Path | Description |
|---|---|---|
| GET | `/api/predictions/meta` | Supported vegetables / regions |
| GET | `/api/predictions?vegetable=Carrot&district=Colombo` | Single prediction |
| GET | `/api/predictions/all?district=Colombo` | Predictions for all supported vegetables |

**Profile & notifications** (JWT)

| Method | Path | Description |
|---|---|---|
| GET / PUT | `/api/farmers/me` | View / edit own profile, change password |
| GET | `/api/notifications` | New orders, cancellations, payments |
| PATCH | `/api/notifications/:id/read`, `/api/notifications/read-all` | Mark as read |

**Watchlist** (`/api/watchlist`)
| Method | Path | Description |
|---|---|---|
| GET | `/api/watchlist?farmerId=` | List watched items |
| POST | `/api/watchlist` | Add watch |
| DELETE | `/api/watchlist/:id` | Remove watch |
| GET | `/api/watchlist/alerts?farmerId=` | 5%+ predicted move alerts |

**Orders** (`/orders`)
| Method | Path | Description |
|---|---|---|
| GET | `/orders/farmer/:farmerId?limit=&status=` | Farmer's orders |
| PATCH | `/orders/:id/status` | Update status |
| GET | `/farmers/:farmerId/stats` | Dashboard totals |

**Messages** (`/messages`) — JWT protected
| Method | Path | Description |
|---|---|---|
| GET | `/messages/:farmerId` | Conversations |
| GET | `/messages/buyer/:buyerId` | Messages with a buyer |
| POST | `/messages` | Send message |

**Weather** (`/api/weather`) — `GET /api/weather?district=`

**AI** (`/api`)
| Method | Path | Description |
|---|---|---|
| POST | `/api/ai/chat` | FreshBot chat (JWT, rate-limited) |
| GET | `/api/ai/verdicts?farmerId=&district=` | Sell/Wait/FindBuyer badges (no LLM) |
| POST | `/api/ai/selling-advice` | Bilingual selling strategy |
| POST | `/api/ai/freshness-advice` | Bilingual freshness action plan |

**Health:** `GET /health`

### Buyer Service — `http://localhost:5003`

| Method | Path | Description |
|---|---|---|
| GET | `/listings/vegetables?q=&category=&district=&sort=&min_price=&max_price=` | Browse active listings with stock |
| GET | `/listings/vegetables/:id` | Listing detail |
| GET | `/match?vegetable=&quantity=&district=` | Ranked farmer matches |
| POST | `/orders/checkout` | Place a whole cart in one transaction `{items:[{vegetable_id,quantity}], delivery_address, contact_mobile, payment_method: COD\|PayHere, note}` |
| GET | `/orders/checkout/:ref` | Orders + payment status of one checkout |
| POST | `/orders` | Place a single item (older app versions) |
| GET | `/orders/buyer/:buyerId` | Buyer's orders |
| GET | `/orders/:id` | Order detail |
| PATCH | `/orders/:id/cancel` | Cancel order |
| GET | `/buyers/:buyerId/stats` | Buyer stats |
| POST | `/payments/payhere/start` | Signed, 30-minute PayHere link for an unpaid checkout (JWT) |
| GET | `/payments/payhere/checkout/:ref` | Page that posts the signed form to PayHere |
| POST | `/payments/notify` | PayHere server notification — `md5sig` and amount verified before marking Paid |
| GET | `/notifications` · PATCH `/notifications/:id/read` · PATCH `/notifications/mark-all-read` | Buyer notifications (JWT) |
| GET | `/saved-farms/buyer/:id` | Saved farms (JWT) |
| POST | `/saved-farms` | Save farm (JWT) |
| DELETE | `/saved-farms/:farmer_id` | Unsave farm (JWT) |
| GET/POST | `/messages/*` | Messaging |

**Health:** `GET /health`

### ML Service — `http://localhost:8001`

| Method | Path | Description |
|---|---|---|
| GET | `/` | Service status |
| GET | `/meta` | Vegetables, markets, price types, district → market map, accuracy |
| GET | `/forecast?vegetable=Carrot&market=Dambulla&price_type=Wholesale` | 1/2/4-week forecast with 80% range, last 12 weeks, seasonal pattern, data age |
| GET | `/forecast/all?market=Pettah&price_type=Retail` | All 9 vegetables |
| POST | `/predict` | Forecast from a supplied weekly price history (FreshLanka listings) |
| POST | `/prices` | Add newer observed prices (header `X-Admin-Key`) |

Farmer-service wraps this as `GET /api/predictions?vegetable=&district=&priceType=` and `GET /api/predictions/all?district=&priceType=`, returning `predictedPrice`, `predictedLow/High`, `forecasts[]`, `dataSource` (`market` | `marketplace` | `outdated`), `dataAsOf`, `seasonal`, `trend`, `demand`, `advice`. Full details: `ML Services/README.md`.


## Running the App

Start everything in this order:

```bash
# 1) ML service
cd "ML Services" && uvicorn predict_api:app --port 8001

# 2) Farmer service
cd Backend/farmer-service && npm start      # :5002

# 3) Buyer service
cd Backend/buyer-service && npm start       # :5003

# 4) Frontend
cd Froentend && npx expo start -c
```

The AI features require a valid `ANTHROPIC_API_KEY` in `Backend/farmer-service/.env`.

### Running on your Android phone (Windows)

1. **Once:** right-click `allow-firewall.bat` → *Run as administrator*, and set your Wi-Fi to *Private network* in Windows settings.
2. Start PostgreSQL, then double-click `start-backend.bat` (opens ML :8001, farmer :5002, buyer :5003).
3. Double-click `start-app.bat` and scan the QR code with **Expo Go**.
4. Phone and PC must be on the **same Wi-Fi or hotspot**. The app reads your PC's IP from Expo, so it keeps working when the IP changes.
5. Check: open `http://<PC-IP>:5002/health` in the phone's browser — it should show `{"status":"ok"}`. If not, it's the firewall or a different network.

USB cable instead of Wi-Fi: `adb reverse tcp:5002 tcp:5002 && adb reverse tcp:5003 tcp:5003`, then set `EXPO_PUBLIC_FARMER_URL=http://localhost:5002` and `EXPO_PUBLIC_BUYER_URL=http://localhost:5003` in `Froentend/.env`.

APK (`eas build -p android --profile preview`): there is no Expo dev server to detect, so put your server address in `Froentend/.env` before building. Plain `http://` is allowed (`usesCleartextTraffic` is on in `android/app/src/main/AndroidManifest.xml`).

---

## Testing

The `Backend/` folder contains helper scripts:

```bash
cd Backend
node test_registration.js
node test-login.js
node test-login-with-data.js
node update_db.js
```

Automated suites (all passing on 21 Nov 2026):

| Suite | Checks |
|---|---|
| `ML Services/tests/test_ml_service.py` | 16 — price model and API |
| `Backend/tests/run_functional_tests.js` | 75 — auth, listings, orders, prediction, security, resilience |
| `Backend/tests/run_checkout_tests.mjs` | 33 — checkout transaction, PayHere signatures, notifications, safe delete, validation |
| `Froentend/e2e-tests/` | 62 — real browser clicks through every farmer and buyer flow (see its README) |

```bash
# Checkout / payments / notifications (both services running)
cd Backend && node tests/run_checkout_tests.mjs
# ML service: 16 tests (ML-01 … ML-16)
cd "ML Services" && python tests/test_ml_service.py
# Whole backend: 75 functional / security / resilience cases (needs an empty test DB + all services running)
cd Backend && node tests/run_functional_tests.js
```

---

## Local Development with ngrok

On some Android devices, requests from inside Expo Go to a plain `http://LAN_IP:PORT` backend are blocked by cleartext-traffic restrictions. Routing the backend through an HTTPS tunnel fixes it:

```bash
ngrok http 5002   # farmer-service
ngrok http 5003   # buyer-service (if testing buyer features on a phone)
```

Then update `FARMER_URL` / `BASE_URL` in `Froentend/config.js` with the new `https://...ngrok-free.dev` URL and restart with `npx expo start -c`.

Fetch calls also send the `ngrok-skip-browser-warning: true` header, since ngrok's free tier otherwise returns an HTML interstitial instead of JSON. Free ngrok URLs change each restart — a real HTTPS deployment removes this class of problems entirely.

---

## Known Limitations

- **Prediction coverage** – 9 vegetables at 2 markets (Dambulla, Pettah); other vegetables return a clear error. Districts are mapped to the nearest of the two markets.
- **Data freshness** – the published dataset ends 9 Mar 2026. Until newer prices are added (`ML Services/update_prices.py` or `POST /prices`), forecasts are flagged `outdated` unless FreshLanka has ≥ 8 weeks of listing prices for that vegetable.
- **Accuracy** – next-week prices are close to a random walk: the model is 6% better than "same as last week" next week and 17% better 4 weeks ahead; ranges are wide for volatile vegetables.
- **Freshness shelf-life** – shelf-life numbers are general guidelines, not lab-measured guarantees.
- **Wait advice** – the ML model returns a single-point prediction, so "wait ~2 days" is a recommended re-check window, not a guaranteed better price.

---

## Security Notes

- **Never commit real `.env` secrets.** `.env` files in this project have historically contained real values (`JWT_SECRET`, `DB_PASSWORD`, `PAYHERE_MERCHANT_SECRET`, `ANTHROPIC_API_KEY`). Rotate any exposed keys and add `.env` to `.gitignore` before deploying.
- The mobile app must **never** hold the Anthropic API key — all AI calls go through `farmer-service`.
- Tighten the ML service CORS `allow_origins` away from `"*"` for production.
- Point `Froentend/config.js` at real deployed HTTPS URLs (not LAN IPs / temporary ngrok tunnels) before release.

---

## Roadmap

- [ ] Automatic weekly import of HARTI / CBSL market prices (keeps forecasts current)
- [ ] Expand the model to more vegetables and markets as data becomes available
- [ ] Extend bilingual `t()` coverage to remaining screens
- [ ] Deploy backend services to real HTTPS hosting (Render / Railway / etc.)
- [ ] Run the test suites automatically on every change (CI)
- [ ] Email/SMS delivery for password-reset codes (currently shown in development mode)

---

## License

ISC (per the service `package.json` files).
