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
├── README.md                         # this file
├── start-backend.bat                 # ① start ML :8001 + farmer :5002 + buyer :5003
├── start-app.bat                     # ② start Expo for the phone
├── seed-demo-data.bat                # ③ add the viva demo accounts and data (safe to re-run)
│
├── Backend/
│   ├── farmer-service/               # port 5002 — auth, listings, photos, orders, AI, prices, transport
│   │   ├── server.js
│   │   ├── controllers/              # vegetable, order, prediction, watchlist, weather, messages,
│   │   │                             #   transport, selling + freshness agents
│   │   ├── routes/                   # auth, vegetable, image, order, prediction, watchlist, weather,
│   │   │                             #   messages, notification, farmerProfile, transport, aiChat
│   │   ├── middleware/               # farmerAuth, requireRole, upload (photos in memory), errorHandler
│   │   ├── utils/                    # db, imageStore (photos in PostgreSQL), mailer, districtGeo, sellingRules
│   │   ├── scripts/                  # repair-env, apply-migrations, setup-email, test-email
│   │   ├── .env                      # your settings (not in git) — see .env.example
│   │   └── Dockerfile
│   ├── buyer-service/                # port 5003 — marketplace, cart, checkout, PayHere, chat
│   │   ├── server.js
│   │   ├── controllers/              # listing, match, cart, order, payment, savedFarms,
│   │   │                             #   messages, buyerProfile, notifications
│   │   ├── routes/
│   │   ├── middleware/               # buyerAuth, requireRole
│   │   └── utils/                    # db, payhere
│   ├── migrations/                   # 001 … 010 SQL (008–010 are also applied on start-up)
│   ├── shared/                       # validation + notification helpers used by both services
│   ├── seed/                         # seed_demo_data.js (used by seed-demo-data.bat)
│   └── tests/                        # functional, checkout, auth, transport, db-storage suites
│
├── Froentend/                        # React Native / Expo app
│   ├── App.js                        # navigator + providers
│   ├── config.js, ConfigContext.js   # finds the backend on your PC automatically
│   ├── Pages/                        # sign-in / sign-up / verify email / home screens
│   │   ├── Farmer/                   # listings, orders, prices, prediction, AI chat, transport …
│   │   └── Buyer/                    # browse, match, cart, payment, orders, chat …
│   ├── components/  context/  services/  utils/  theme/  constants/  i18n/
│   ├── plugins/                      # Android cleartext (HTTP to your PC)
│   ├── e2e-tests/                    # browser click-through tests
│   └── app.json, eas.json, package.json
│
├── ML Services/                      # Python FastAPI price model (see ML Services/README.md)
│   ├── predict_api.py, price_features.py, train_model.py, update_prices.py
│   ├── data/  model/  tests/
│   └── requirements.txt
│
├── docs/                             # guides
│   ├── VIVA_GUIDE.md, APK_VIVA_GUIDE.md, SETUP_GUIDE.md
│   ├── GOOGLE_AND_EMAIL_SETUP.md, TEST_CASE_DOCUMENT.md, CHANGES.md
│
└── scripts/                          # helpers you only need now and then
    ├── allow-firewall.bat            # run once as Administrator
    ├── build-apk.bat                 # build the Android APK (EAS)
    ├── create-missing-tables.bat     # create any missing tables (migrations 008–010)
    ├── setup-email.bat               # save Gmail settings for verification emails
    └── test-email.bat                # send a test email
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
psql -U postgres -d freshlanka -f "Backend/migrations/008_email_verification_google.sql" # email verification + Google sign-in (also applied automatically when farmer-service starts)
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
| `listing_images` | Vegetable photos (the image bytes themselves) | id, vegetable_id → vegetables ON DELETE CASCADE, mime_type, data (BYTEA), size_bytes, position |
| `cart_items` | Buyer's cart | buyer_id, vegetable_id, quantity, added_at — PRIMARY KEY(buyer_id, vegetable_id) |

**Migration order:** `001` → `002` → … → `010`. Migrations `008`, `009` and `010` are also applied automatically when the services start.

### Where every piece of data is stored

Everything the app saves is in **PostgreSQL** — nothing is kept only on the phone or in a folder:

| Data | Table |
|---|---|
| Accounts, profiles, email verification, Google link | `farmers`, `buyers` |
| Listings **and their photos** | `vegetables` + `listing_images` (served at `GET /api/images/:id`) |
| Cart | `cart_items` (`GET` / `PUT /cart` on the buyer-service) |
| Orders, payments, notifications, chat | `orders`, `payments`, `notifications`, `messages` |
| Watchlist, saved farms, transport | `farmer_watchlist`, `saved_farms`, `transporters`, `transport_requests` |

The phone keeps only the sign-in token (so you stay signed in) and the chosen language.
Photos that older versions saved in `farmer-service/uploads/` are copied into `listing_images`
automatically on start-up (the files are left in place).
The ML service reads its training data and trained model from files — they are the model, not user data.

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

1. **Once:** right-click `scripts\allow-firewall.bat` → *Run as administrator*, and set your Wi-Fi to *Private network* in Windows settings.
2. Start PostgreSQL, then double-click `start-backend.bat` (opens ML :8001, farmer :5002, buyer :5003).
3. Double-click `start-app.bat` and scan the QR code with **Expo Go**.
4. Phone and PC must be on the **same Wi-Fi or hotspot**. The app reads your PC's IP from Expo, so it keeps working when the IP changes.
5. Check: open `http://<PC-IP>:5002/health` in the phone's browser — it should show `{"status":"ok"}`. If not, it's the firewall or a different network.

USB cable instead of Wi-Fi: `adb reverse tcp:5002 tcp:5002 && adb reverse tcp:5003 tcp:5003`, then set `EXPO_PUBLIC_FARMER_URL=http://localhost:5002` and `EXPO_PUBLIC_BUYER_URL=http://localhost:5003` in `Froentend/.env`.

APK (`eas build -p android --profile preview`): there is no Expo dev server to detect, so put your server address in `Froentend/.env` before building. Plain `http://` is allowed (`usesCleartextTraffic` is on in `android/app/src/main/AndroidManifest.xml`).

---

## Transport — find a lorry and book a pickup

Farmers tap **Find Transport** on the home screen (or **Arrange Transport** on a confirmed order) to see
lorries, mini trucks, three-wheelers and refrigerated trucks, nearest to the farm first. Each vehicle shows its
capacity, rating and an **estimated trip price** (road distance between district centres × 1.35, the empty drive
to the farm at half rate, the driver's minimum charge). The farmer can **Call** or **WhatsApp** the driver
(a ready-made message), then **Book** a pickup with pickup/delivery addresses, load and day. In **My Transport**
the booking moves Requested → Confirmed (driver agreed) → Completed, or Cancelled; **Route** opens Google Maps.
When transport for a buyer's order is confirmed, the buyer gets a notification with the vehicle and driver.

- Tables: `transporters`, `transport_requests` (migration `009_transport.sql`, also applied when farmer-service starts)
- API (farmer login): `GET /api/transport/providers`, `POST /api/transport/requests`,
  `GET /api/transport/requests`, `PATCH /api/transport/requests/:id/status`
- Sample vehicles come from `seed-demo-data.bat`; tests: `node Backend/tests/run_transport_tests.js` (24 cases)
- Drivers do not have app accounts yet: the farmer records the driver's answer. A driver app, live GPS
  tracking and adding the transport cost to checkout are the next steps.

---

## Demo Data (for the viva)

`seed-demo-data.bat` (or `node Backend/seed/seed_demo_data.js`) adds 3 farmers, 2 buyers, 9 listings,
7 orders in every status, chats, notifications, saved farms and price watchlists — through the real APIs,
so stock and notifications are exactly what the app would create. It also adds 8 transport providers and 2 transport bookings. It only adds data and is safe to run again.
PostgreSQL and both Node services must be running first. Password for every demo account: `Fresh1234`.

| Role | Name | Email |
|---|---|---|
| Farmer | Kithmal Tharinda (Nuwara Eliya) | kithmal.tharinda@demo.freshlanka.lk |
| Farmer | Hirushi Herath (Matale, organic) | hirushi.herath@demo.freshlanka.lk |
| Farmer | Malithi Induwari (Kurunegala) | malithi.induwari@demo.freshlanka.lk |
| Buyer | Theekshana Dunalajana (Supermarket, Colombo) | theekshana.dunalajana@demo.freshlanka.lk |
| Buyer | Ovini Galathure (Restaurant, Kandy) | ovini.galathure@demo.freshlanka.lk |

---

## Google Sign-In & Email Verification

Farmers and buyers can sign in with **Continue with Google**, and new email/password accounts must confirm
their email with a 6-digit code. Existing accounts are treated as verified. Setup (Gmail app password,
Google OAuth client) and how it works: **[docs/GOOGLE_AND_EMAIL_SETUP.md](docs/GOOGLE_AND_EMAIL_SETUP.md)**.

New endpoints (farmer-service): `POST /api/auth/verify-email`, `POST /api/auth/resend-verification`,
`GET /api/auth/google/config`, `GET /api/auth/google/start`, `GET /api/auth/google/callback`.

---

## Testing

Automated suites (all passing on 21 Nov 2026):

| Suite | Checks |
|---|---|
| `ML Services/tests/test_ml_service.py` | 16 — price model and API |
| `Backend/tests/run_functional_tests.js` | 73 — auth, listings, orders, prediction, security, resilience |
| `Backend/tests/run_checkout_tests.mjs` | 33 — checkout transaction, PayHere signatures, notifications, safe delete, validation |
| `Backend/tests/run_auth_verification_tests.js` | 25 — email verification codes, expiry, attempts, Google sign-in |
| `Backend/tests/run_transport_tests.js` | 24 — distance/cost, ranking, bookings, status changes |
| `Backend/tests/run_db_storage_tests.js` | 25 — photos stored in / served from PostgreSQL, fake images rejected, cart saved in the database |
| `Froentend/e2e-tests/` | 62 — real browser clicks through every farmer and buyer flow (see its README) |

```bash
# Checkout / payments / notifications (both services running)
cd Backend && node tests/run_checkout_tests.mjs
# ML service: 16 tests (ML-01 … ML-16)
cd "ML Services" && python tests/test_ml_service.py
# Whole backend: 73 functional / security / resilience cases (needs an empty test DB + all services running)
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
