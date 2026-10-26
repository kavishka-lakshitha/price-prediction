# FreshLanka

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
- **Add / Edit / Delete Vegetable Listings** – with up to 5 photo uploads, price, quantity, harvest date, district and description.
- **Price Prediction** – AI forecast for supported vegetables (Cabbage, Carrot, Onion, Potato) across 24 districts, backed by a real ML model + live weather.
- **Market Prices** – browse predicted prices, trends (rising / falling) and demand levels.
- **AI Selling Assistant** – computes a real verdict per listing (`SELL_NOW` / `WAIT` / `FIND_BUYER`) from listing age, price trend and demand, then explains it bilingually via Claude.
- **Freshness Advisor** – flags aging listings against typical shelf-life guidelines and gives a concrete action plan.
- **Price Monitoring / Watchlist** – watch vegetable + district pairs and get alerts on 5%+ predicted moves.
- **Orders** – view incoming orders and update status (`Pending` / `Confirmed` / `Delivered` / `Cancelled`), plus real dashboard stats.
- **Messaging** – chat with buyers.
- **AI Chat (FreshBot)** – general farming assistant (disease, pests, soil, irrigation, market) answering in Sinhala + English.

### Buyer
- **Registration / Login** – JWT-based auth with business details (business reg. no, business type, volume requirement, payment method).
- **Browse Vegetables** – listing list and detail screens.
- **Simple Buyer Matching** – enter vegetable, quantity and district to get ranked real farmer listings (same-district first, then cheapest).
- **Cart & Checkout** – cart, order placement and PayHere payment integration (hash generation + webhook).
- **Orders** – place orders, view order list/detail, cancel.
- **Saved Farms** – bookmark farmers and save directly from the matching screen.
- **Messaging** – chat with farmers.
- **Profile** – view / edit buyer profile, notifications.

### Platform
- **Bilingual UI** – Sinhala / English toggle (persisted with AsyncStorage) covering the farmer dashboard, market prices and buyer matching.
- **Real ML price engine** – RandomForest model served over FastAPI, with live weather enrichment.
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
| ML service | Python, FastAPI, Uvicorn, scikit-learn (RandomForestRegressor), pandas, joblib |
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
- The **ML service** validates vegetable/district against what the model was trained on, fetches live weather from Open-Meteo when weather inputs are omitted, and returns a confidence score.
- Prices used for prediction come from real `vegetables` table rows, with a clearly-labeled fallback (`dataSource: real | limited | estimated`).
- There is also a standalone `auth-service` (`Backend/server.js`, port 5000) for registration/login; the farmer-service exposes its own `/api/auth/*` routes as well.

---

## Project Structure

```
FreshLanka New/
├── Backend/
│   ├── server.js                     # Standalone auth-service (port 5000)
│   ├── middleware/
│   ├── migrations/                   # SQL migrations (run in order)
│   │   ├── 002_novelty_features.sql  # farmer_watchlist, saved_farms
│   │   ├── 003_listing_created_at.sql# vegetables.created_at
│   │   ├── 004_orders.sql            # orders table
│   │   └── 005_messages.sql          # messages table
│   ├── auth-service/                 # (placeholder package.json)
│   ├── farmer-service/               # port 5002
│   │   ├── server.js
│   │   ├── Dockerfile
│   │   ├── .env / .env.example/
│   │   ├── controllers/              # vegetable, order, prediction, watchlist,
│   │   │                             #   weather, messages, selling/freshness agents
│   │   ├── routes/                   # auth, vegetable, order, prediction,
│   │   │                             #   watchlist, weather, messages, aiChat
│   │   ├── middleware/               # auth, farmerAuth, upload, errorHandler
│   │   ├── models/                   # Vegetable.js
│   │   ├── utils/                    # db.js, payhere.js, response.js
│   │   └── uploads/                  # uploaded listing photos
│   ├── buyer-service/                # port 5003
│   │   ├── server.js
│   │   ├── db.js
│   │   ├── .env
│   │   ├── controllers/              # listing, match, order, payment,
│   │   │                             #   savedFarms, messages, buyerProfile, notifications
│   │   ├── routes/                   # listing, match, order, payment,
│   │   │                             #   savedFarms, messages, buyer, farmer, vegetable
│   │   ├── middleware/               # buyerAuth.js
│   │   └── utils/
│   ├── package.json
│   ├── test_registration.js
│   ├── test-login.js
│   ├── test-login-with-data.js
│   └── update_db.js
│
├── Froentend/                        # React Native / Expo app
│   ├── App.js                        # Root navigator + providers
│   ├── index.js
│   ├── config.js                     # BASE_URL (buyer), FARMER_URL (farmer/ngrok)
│   ├── ConfigContext.js              # API base URL context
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
│   ├── global.css, tailwind.css, postcss.config.js
│   └── package.json
│
├── ML Services/                      # Python ML service
│   ├── predict_api.py                # FastAPI: /predict, /meta
│   ├── veg_price_model.pkl           # trained RandomForestRegressor
│   ├── feature_cols.pkl              # model feature columns
│   └── requirements.txt
│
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

psql -U postgres -d freshlanka -f "Backend/migrations/002_novelty_features.sql"
psql -U postgres -d freshlanka -f "Backend/migrations/003_listing_created_at.sql"
psql -U postgres -d freshlanka -f "Backend/migrations/004_orders.sql"
psql -U postgres -d freshlanka -f "Backend/migrations/005_messages.sql"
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

### 5. Standalone Auth Service (optional)

```bash
cd Backend
npm install
node server.js   # http://localhost:5000
```

### 6. Frontend (Expo)

```bash
cd Froentend
npm install
npx expo start -c
```

Then open in Expo Go / emulator. Update `config.js` with your backend URLs (see below).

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

# PayHere payment gateway
PAYHERE_MERCHANT_ID=your_merchant_id
PAYHERE_MERCHANT_SECRET=your_merchant_secret
PAYHERE_SANDBOX=true
```

### `Backend/.env` (standalone auth-service)

```env
DB_USER=postgres
DB_HOST=localhost
DB_NAME=freshlanka
DB_PASSWORD=your_password
DB_PORT=5432
JWT_SECRET=your_jwt_secret
PORT=5000
```

### `Froentend/config.js`

```js
export const BASE_URL   = "http://<LAN_IP>:5003";       // buyer service
export const FARMER_URL = "https://<your-tunnel>.ngrok-free.dev"; // farmer service
```

`ConfigContext.js` holds the same defaults used by the sign-in / sign-up screens.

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
| GET | `/listings/vegetables` | Browse listings |
| GET | `/listings/vegetables/:id` | Listing detail |
| GET | `/match?vegetable=&quantity=&district=` | Ranked farmer matches |
| POST | `/orders` | Place order |
| GET | `/orders/buyer/:buyerId` | Buyer's orders |
| GET | `/orders/:id` | Order detail |
| PATCH | `/orders/:id/cancel` | Cancel order |
| GET | `/buyers/:buyerId/stats` | Buyer stats |
| POST | `/payments/hash` | Generate PayHere hash |
| POST | `/payments/notify` | PayHere webhook |
| GET | `/saved-farms/buyer/:id` | Saved farms (JWT) |
| POST | `/saved-farms` | Save farm (JWT) |
| DELETE | `/saved-farms/:farmer_id` | Unsave farm (JWT) |
| GET/POST | `/messages/*` | Messaging |

**Health:** `GET /health`

### ML Service — `http://localhost:8001`

| Method | Path | Description |
|---|---|---|
| GET | `/` | Service status |
| GET | `/meta` | Supported vegetables & regions |
| POST | `/predict` | Predict price |

`POST /predict` body:

```json
{
  "vegetable": "Carrot",
  "region": "Colombo",
  "date": "2026-10-12",
  "recent_prices": [210, 215, 220, 218, 225],
  "temperature": null,
  "rainfall": null,
  "humidity": null,
  "crop_yield_score": null
}
```

Response:

```json
{
  "predicted_price": 232.41,
  "confidence": 88.3,
  "used_weather": { "temperature": 28.4, "rainfall": 0, "humidity": 79, "source": "live_or_fallback" }
}
```

Weather fields are optional; when omitted, live weather is fetched from Open-Meteo for the district's coordinates, with a seasonal fallback if the call fails.

### Auth Service — `http://localhost:5000`

| Method | Path | Description |
|---|---|---|
| POST | `/register/farmer` | Register farmer |
| POST | `/register/buyer` | Register buyer |
| POST | `/login/farmer` | Farmer login |
| POST | `/login/buyer` | Buyer login |
| GET | `/health` | Health check |

---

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

There is no automated test suite / linter configured — verify endpoints manually (e.g. `curl` / Postman) and run the app in Expo.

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

- **Prediction coverage** – the model is trained on **Cabbage, Carrot, Onion, Potato** and 24 districts. Other vegetables are not supported and return a clear error rather than a wrong prediction.
- **Estimated prices** – when a vegetable has no real listings yet, a labeled baseline price is used and flagged as `dataSource: "estimated"`.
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

- [ ] Expand ML model to more vegetables (needs labeled training data)
- [ ] Real crop-yield data instead of the neutral placeholder score
- [ ] Extend bilingual `t()` coverage to remaining screens
- [ ] Deploy backend services to real HTTPS hosting (Render / Railway / etc.)
- [ ] Add automated tests and a lint pipeline
- [ ] Productionize PayHere webhook DB updates

---

## License

ISC (per the service `package.json` files).
