# FreshLanka — Viva Guide

A one-place explanation of how FreshLanka works, why it was built this way, and where
each piece lives in the code, with a demo script and likely examiner questions.

---

## 1. The system in one minute

FreshLanka connects Sri Lankan farmers directly with buyers (shops, hotels, supermarkets).
Farmers list vegetables and get price forecasts and selling advice; buyers search, order,
and pay (cash on delivery or online with PayHere).

```
 Mobile app (React Native / Expo)
 ├─ Farmer screens ──────────────► farmer-service  :5002  (Node.js + Express)
 │                                  auth, listings, farmer orders, chat, AI,
 │                                  predictions, watchlist, notifications, profile
 │                                        │  HTTP
 │                                        ▼
 │                                  ML service  :8001  (Python FastAPI, scikit-learn)
 │                                  price forecasts 1/2/4 weeks ahead
 └─ Buyer screens ───────────────► buyer-service   :5003  (Node.js + Express)
                                    marketplace, cart checkout, PayHere payments,
                                    buyer orders, matching, saved farms, chat, notifications
          both services ───────────► PostgreSQL (one database, 9 tables)
```

**Why two Node services?** Each user group has its own service, so a fault or heavy load on
one side does not take down the other, and each service only exposes what its users need.
They share one database (so an order is one row that both sides read) and one folder of
shared code (`Backend/shared/`) for validation and notifications.

---

## 2. Where everything is

| Feature | App screen(s) | API | Backend code | Tables |
|---|---|---|---|---|
| Sign up / sign in / reset password | `SignUp.js`, `SignInScreen.js`, `ForgotPassword.js` | `/api/auth/*` | `farmer-service/routes/authRoutes.js` | farmers, buyers |
| Saved login, sign-out, expiry | `context/AuthContext.js`, `App.js` | — | `middleware/requireRole.js` (JWT check) | — |
| Farmer listings | `Farmer/Addvegetable.js`, `Farmer/MyListings.js` | `/api/vegetables` | `controllers/vegetableController.js` | vegetables |
| Farmer orders | `Farmer/Vieworders.js` | `/orders/farmer/:id`, `/orders/:id/status` | `farmer-service/controllers/orderController.js` | orders |
| Farmer profile | `Farmer/FarmerProfile.js` | `/api/farmers/me` | `routes/farmerProfileRoutes.js` | farmers |
| Price forecast | `Farmer/Marketprices.js`, `Farmer/PricePrediction.js` | `/api/predictions` | `controllers/predictionController.js` → `ML Services/predict_api.py` | (ML data files) |
| Sell or wait / AI chat | `Farmer/SellDecisions.js`, `Farmer/FarmerAIChat.js` | `/api/ai/*` | `routes/aiChat.js`, `utils/sellingRules.js` | vegetables |
| Marketplace | `Buyer/Buyerhome.js`, `VegetableList.js`, `VegetableDetail.js` | `/listings/vegetables` | `buyer-service/controllers/listingController.js` | vegetables, farmers |
| Cart | `Buyer/Cartscreen.js`, `context/CartContext.js` | — (kept on the phone) | — | — |
| Checkout | `Buyer/PaymentScreen.js` (route "Checkout") | `POST /orders/checkout` | `buyer-service/controllers/orderController.js` | orders, vegetables |
| Online payment | `Buyer/Paymentsuccessscreen.js` | `/payments/payhere/*`, `/payments/notify` | `controllers/paymentController.js` | orders, payments |
| Buyer orders | `Buyer/MyOrders.js`, `OrderDetail.js` | `/orders/buyer/:id`, `/orders/:id`, `/orders/:id/cancel` | buyer `orderController.js` | orders |
| Notifications | `Buyer/Notifications.js`, `Farmer/FarmerNotifications.js` | `/notifications`, `/api/notifications` | `shared/notify.js`, `shared/notificationsHandlers.js` | notifications |
| Chat | `Buyer/ChatScreen.js`, `Farmer/FarmerChatScreen.js` | `/messages` | `messagesController.js` (both services) | messages |
| Find farmers / saved farms | `Buyer/BuyerMatch.js`, `SavedFarms.js` | `/match`, `/saved-farms` | `matchController.js`, `savedFarmsController.js` | saved_farms |

Shared app code: `services/api.js` (every network call), `utils/validation.js` (input rules),
`components/feedback.js` (messages, confirm dialogs, form fields), `components/ui.js`, `theme/`.

---

## 3. Validation — two layers, same rules

**Rule:** the app checks input so the user gets an instant, friendly message under the field;
the server checks again because a request can come from anywhere (Postman, a modified app).

- App rules: `Froentend/utils/validation.js` · Server rules: `Backend/shared/validation.js` (same rules).
- The server returns `400` with `{ error, fields: { email: "…", phone: "…" } }`; the app shows
  each message under the matching field.

| Input | Rule |
|---|---|
| Name | letters only (English, Sinhala, Tamil), 2–50 |
| Email | valid format, ≤ 100, stored lower-case |
| NIC | old `#########V/X` or new 12 digits |
| Mobile | Sri Lankan `07XXXXXXXX` (also accepts `7XXXXXXXX`, `+947XXXXXXXX`; stored as `07…`) |
| Password | 8–72 characters, letters **and** numbers, bcrypt-hashed |
| District | one of the 25 districts |
| Price | Rs 1 – 100,000 per kg |
| Quantity | 0.01 – 100,000 kg, max 2 decimals |
| Harvest date | real date, `YYYY-MM-DD`, not in the future, within 60 days |
| Delivery address | 10–300 characters |
| Chat message | 1–1000 characters (also a database CHECK constraint) |
| IDs in URLs | positive integers — `/orders/abc` returns 400, not a database error |
| Request body | JSON only, ≤ 100 KB; photos ≤ 5 MB, jpg/png/webp, max 5 |

---

## 4. Security (what to say when asked "is it secure?")

1. **Passwords** are hashed with **bcrypt** (never stored or returned in plain text; the
   registration response no longer includes the hash).
2. **JWT** on every protected route; the token says who you are **and your role** — a buyer
   token cannot call farmer endpoints (`requireRole.js`).
3. **The user id always comes from the verified token**, never from the URL or body. Every
   query also filters by owner (`WHERE id = $1 AND farmer_id = $2`), so you can't read or
   change someone else's order, listing or notification.
4. **SQL injection**: every query is parameterised (`$1, $2`).
5. **Rate limits** on login (10 / 15 min) and password reset; same message for "no such email"
   and "wrong password", so accounts can't be guessed.
6. **Error hiding**: the server logs the real error but sends the app a plain message — no SQL
   or stack traces leak.
7. **Payments**: the app never sees card numbers (PCI-DSS). The PayHere hash uses the merchant
   secret, which only the server has. The payment link is HMAC-signed and expires in
   30 minutes. A payment is marked Paid only when PayHere's notification has a correct `md5sig`
   **and** the amount matches the database.
8. **Session expiry**: a token rejected by the server (expired or tampered) signs the user out
   and returns them to the start screen.

---

## 5. Data integrity — checkout in one transaction

`POST /orders/checkout` (`buyer-service/controllers/orderController.js`, `createOrders`):

```
BEGIN
  SELECT … FROM vegetables WHERE id = ANY(cart ids) ORDER BY id FOR UPDATE   -- lock rows
  for each item: listing still active?  enough stock?        -- else ROLLBACK, 409 + details
  price = price from the DATABASE (the app's price is only a preview)
  UPDATE vegetables SET quantity = quantity - qty
  INSERT INTO orders (…, checkout_ref, payment_method, payment_status='Unpaid', delivery_address…)
COMMIT          -- all items or none
then: notify each farmer + the buyer
```

- **`FOR UPDATE`** stops two buyers buying the same last kilograms at the same moment.
- Locking **in id order** prevents deadlocks when two carts share listings.
- If stock changed since the item was added, the app gets `409` with which items and how much
  is left; the cart updates itself and explains.
- **Cancelling** (buyer or farmer) puts the stock back in the same transaction.
- **Order status rules**: Pending → Confirmed → Delivered, or Pending/Confirmed → Cancelled;
  anything else returns 409.
- **Removing a listing**: blocked while it has open orders; hidden (`is_active = false`) if it
  has past orders, so history is never lost. The `orders → vegetables` foreign key is
  `ON DELETE RESTRICT` (migration 007) as a final guard.
- Database CHECK constraints back up the API: price > 0, stock ≥ 0, valid statuses, quantity > 0.

---

## 6. Online payment (PayHere) step by step

```
App                      buyer-service                         PayHere
 │ POST /orders/checkout ─►  orders created (Unpaid)
 │ POST /payhere/start   ─►  checks owner + unpaid, total from DB
 │ ◄── signed 30-min link
 │ opens link in browser ─►  GET /payhere/checkout/:ref  (verifies HMAC)
 │                           builds form + MD5 hash (merchant secret) ──► PayHere secure page
 │                                                                         buyer pays
 │                           POST /payments/notify  ◄────────────────── server-to-server
 │                           verify md5sig + amount → orders Paid, notify farmers + buyer
 │ "Check payment status" ─► GET /orders/checkout/:ref → Paid ✓
```

For a live demo PayHere must reach `/payments/notify`, so `PUBLIC_URL` must be a public
address (e.g. ngrok). Without it, choose Cash on Delivery, which needs no gateway.

---

## 7. Notifications

`Backend/shared/notify.js` writes a row in `notifications` **after** the order transaction
commits. It never throws, because a failed notification must not undo an order.

| Event | Who is told |
|---|---|
| Checkout | each farmer ("New order received"), the buyer ("Order placed") |
| Farmer confirms / delivers / cancels | buyer |
| Buyer cancels | farmer (stock returned; refund note if it was paid) |
| PayHere payment verified | buyer and each farmer |

Price alerts are worked out live from the farmer's watchlist and the forecast (5%+ moves).

---

## 8. Price forecasting (short version)

Ensemble of gradient boosting, extra trees and ridge regression, trained on real
Dambulla/Pettah weekly prices (Aug 2016 – **7 Dec 2026**). It forecasts 1, 2 and 4 weeks ahead with an 80%
price range, and was tested on Jan 2024 – Dec 2026 data it never saw: MAE Rs 40.1 / 56.8 / 74.4 per kg,
**5% / 8% / 14% better than "same as last week"** (bootstrap 95% CIs all above zero).

**New data (say this if asked "is your data old?").** The published dataset stopped on 9 Mar 2026.
I added Mar–Dec 2026 prices from the **Central Bank Daily Price Reports** — the same source the dataset
used — with my own scripts (download → read PDF → weekly average → retrain). Proof it is correct:
for the weeks in both, 108/108 prices match the dataset within Rs 0.50. **Forward test:** a model trained
only up to March forecast all of Mar–Dec 2026 (never seen): MAE 34.7 / 50.9 / 68.3, beat naive at every
horizon, and its 80% range held the real price 85% of the time. Evidence: `ML Services/model/NEW_DATA_EVIDENCE.md`
and `fig_forward_test_2026.png`. Full details: `ML Services/README.md`.

## 8b. Transport (Find Transport → driver confirmation link → ride apps)

1. Farmer searches vehicles near the farm (road km from OpenStreetMap/OSRM, cost = rate × km, min charge).
2. **Book** → the app makes a booking with a **secret driver link** (192-bit token, like a password-reset link).
3. Farmer taps **Send on WhatsApp**; the driver opens the link in any phone browser (no app, no account)
   and taps **Accept** or **I can't take it**.
4. The booking changes to Confirmed / Cancelled **by itself**; the farmer gets a notification, and the buyer
   too when the trip is for their order. A link only works while the booking is "Requested" (atomic
   `UPDATE … WHERE status='Requested'`), values on the page are HTML-escaped, 30 requests/min/IP limit.
5. **Or book on a ride app:** PickMe Truck and Uber buttons. Uber opens with pickup and drop-off already
   filled in (Uber's official universal link). **PickMe has no public booking API**, so the button opens
   PickMe Truck and the farmer enters the trip there — integrating directly needs a PickMe business partnership.
Code: `controllers/transportController.js`, `controllers/driverLinkController.js`, `utils/rideApps.js`,
migration `011_transport_driver_link.sql`. Tests TR-01…TR-33 (`Backend/tests/run_transport_tests.js`).

---

## 9. How it was tested

| Suite | Checks | What |
|---|---|---|
| ML service | 16 | model accuracy gates, API, feature parity, data freshness |
| Backend functional | 75 | auth, listings, orders, prediction, security (IDOR, roles), resilience |
| Checkout & payments | 33 | transaction, stock limits, PayHere signatures, tampering, notifications, safe delete, validation |
| Browser (end-to-end) | 62 | real Chrome clicking through every farmer and buyer flow |
| **Total** | **186** | all passing on 21 Nov 2026 |

Run commands are in `README.md → Testing`.

---

## 10. Five-minute demo script

1. **Farmer**: Create account → lands on dashboard (auto sign-in) → My Listings → Add vegetable
   (try price 0 to show the inline error) → pick "Carrot", photo, Today → Publish.
2. Show the market-price hint and the **Price Forecast** (1/2/4 weeks, range).
3. **Buyer** (second phone/emulator): Sign up → search "carrot" → product page → + quantity →
   Add to cart → Cart → Checkout (try a short address to show validation) → Cash on Delivery.
4. Success screen → My Orders shows the order.
5. **Farmer**: notification bell → "New order received" → View Orders → expand → address +
   payment → Confirm → Mark Delivered.
6. **Buyer**: Notifications → "Order Delivered"; My Orders → Delivered.
7. Close and reopen the app → still signed in. Profile → Sign out.

---

## 11. Likely questions and short answers

**Why keep the cart on the phone and not in the database?** It's fast, works offline, and
needs no extra table. Correctness doesn't depend on it: at checkout the server re-reads every
price and stock level inside a transaction, so a stale cart can never overcharge or oversell.

**What if two buyers buy the last 5 kg at the same time?** Both checkouts lock the listing
row with `SELECT … FOR UPDATE`. The second waits, then sees 0 kg and gets `409 Only 0 kg
available`. The stock can never go negative (also a CHECK constraint).

**Why validate on both the app and the server?** The app check is for user experience; the
server check is for security and data quality. Never trust the client.

**How do you stop a buyer seeing another buyer's orders?** The id comes from the signed JWT,
and every query filters by it. Tests SEC-09 (buyer reads another buyer's orders), SEC-06 and TC-13c try exactly this and are refused.

**Why not let the user type card details in the app?** Handling card numbers requires PCI-DSS
compliance. PayHere's hosted page keeps us out of scope, and we verify its signed
notification instead of trusting the app.

**How do you know a payment is real?** Only PayHere's server notification counts, and only if
the MD5 signature, made with our secret, matches and the amount equals the database total.
A forged notification was tested and rejected (CK-17, CK-18).

**What happens if the ML service is down?** Prediction endpoints return 502 with a clear
message. The rest of the app keeps working, and the Selling Assistant falls back to
listing-age rules (TC-18).

**Why soft-delete listings?** Orders point to listings. Deleting a listing would delete or
break order history that both buyer and farmer need.

**Why JWT instead of server sessions?** Two separate services can both verify the same token
with the shared secret, and nothing needs storing on the server.

**What would you do next?** Automatic test runs on every change (CI), email/SMS for reset
codes, deploying to HTTPS hosting, and a weekly import of official market prices so forecasts
stay current.

---

## 12. Honest limitations

- PayHere confirmation needs a public `PUBLIC_URL` (e.g. ngrok); on a LAN-only demo use COD.
- Password-reset codes are shown in the app in development mode; production needs email/SMS.
- Price data now runs to 7 Dec 2026; it must be refreshed weekly (CBSL scripts) or forecasts become
  "outdated" after 3 weeks. Next-week gain over naive is small (5%); the model helps most 2–4 weeks ahead.
- PickMe has no public API: FreshLanka opens PickMe Truck but cannot book it automatically. Uber links are
  pre-filled. FreshLanka's own drivers confirm through the trip link.
- For drivers outside the farmer's Wi-Fi, the trip link needs a public `PUBLIC_URL` (e.g. ngrok to port 5002).
