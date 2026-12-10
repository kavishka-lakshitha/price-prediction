# FreshLanka - Test Case Document

## 1. Document Control
- **Project:** FreshLanka (Farm-to-table platform)
- **Version:** 1.0
- **Date:** 2026-12-09
- **Prepared for:** FreshLanka New codebase
- **Scope:** Mobile app (Farmer + Buyer), Farmer service, Buyer service, ML service, database-backed flows, security/validation, and integrations

## 2. Purpose
This document defines test cases to verify FreshLanka's functional correctness, validation, security, integration, and reliability. It covers the main modules implemented in this repository: authentication/verification, farmer listings, buyer browsing/matching, cart/checkout/payments, orders, transport, watchlist/alerts, messaging/notifications, AI advice/chat, weather, profiles, and the ML price-forecast service.

## 3. Test Items / Modules
| Module | Components |
|---|---|
| Authentication | Farmer/Buyer registration, login, forgot/reset password, email verification, resend code, Google sign-in callback flow |
| Farmer Listings | Add/edit/delete/list/view vegetable listings, image upload, stock/status rules |
| Buyer Marketplace | Browse/search/filter listings, listing details, buyer matching |
| Cart & Checkout | Cart validation, checkout transaction, stock deduction, order creation |
| Payments | PayHere start, checkout page/signature, return/cancel pages, payment notification (notify) |
| Orders | Farmer order view/status update, buyer order view/cancel, payment/order status |
| Transport | Provider search/filter/estimate, booking, booking status flow, order linkage |
| Watchlist & Alerts | Add/remove/list watchlist items, alert generation/view |
| Messaging & Notifications | Farmer-buyer chat, conversation list, notification list/read/read-all |
| AI & Weather | Selling verdicts, selling advice, freshness advice, AI chat, weather endpoint |
| Profile | Farmer/buyer profile view/update, password change |
| ML Service | Forecast API, bulk forecast, history, meta, custom predict, price updates, data freshness |
| Non-functional/Security | Auth/role checks, rate limiting, validation, bad JSON handling, secret handling |

## 4. Test Environment
- **OS:** Windows (development) / Android device or emulator for mobile app
- **Frontend:** Expo React Native app (`Froentend/`, Expo SDK 54)
- **Backend services:** Farmer service `http://localhost:5002`, Buyer service `http://localhost:5003`
- **ML service:** FastAPI `http://localhost:8001`
- **Database:** PostgreSQL `freshlanka` with migrations `001`-`009` applied in order
- **Test tools:** Postman/curl/Node test scripts, Expo Go, browser (PayHere/Google callback), Python/pytest-style script (`ML Services/tests/test_ml_service.py`)

## 5. Preconditions / Test Data
- Services running and connected to a test database.
- Valid `.env` configured (DB, JWT_SECRET; optional email/Google/PayHere/Anthropic keys per case).
- Demo/seed data available for transport and realistic browsing (`seed-demo-data.bat` or equivalent).
- Sample accounts:
  - Farmer: `kithmal.tharinda@demo.freshlanka.lk / Fresh1234` (seeded)
  - Buyer: `ovini.galathure@demo.freshlanka.lk / Fresh1234` (seeded)
- A valid test image (`.jpg/.png`) and an invalid non-image file (`.txt`) for upload tests.
- For PayHere tests, merchant ID/secret configured consistently in buyer-service environment.

## 6. Entry / Exit Criteria
### Entry
- Build/deploy succeeds; services start without fatal errors.
- Database migrated; required seed data loaded.

### Exit
- All Critical/High test cases executed.
- No open Critical defects; High defects have approved workaround/waiver.
- Test evidence (logs/screenshots/results JSON) captured.

## 7. Test Cases

### 7.1 Authentication & Account Verification

| ID | Module | Priority | Type | Objective | Preconditions | Steps | Expected Result |
|---|---|---:|---|---|---|---|---|
| TC-AUTH-01 | Farmer Auth | High | Functional | Register farmer with valid details | Farmer service running | POST `/api/auth/farmer` with valid name/NIC/mobile/email/district/password | `201`, success response, user returned without password/hash, verification/token behavior matches `REQUIRE_EMAIL_VERIFICATION` setting |
| TC-AUTH-02 | Farmer Auth | High | Validation | Reject invalid farmer registration | Service running | Submit invalid email, bad NIC, bad mobile, invalid district, weak password | `400` with `fields` errors; account not created |
| TC-AUTH-03 | Farmer Auth | High | Functional | Prevent duplicate farmer email/NIC | Existing farmer account | Register same email or NIC again | `409` with clear duplicate-field error |
| TC-AUTH-04 | Buyer Auth | High | Functional | Register buyer with valid details | Service running | POST `/api/auth/buyer` with valid buyer/business fields | `201`; mobile normalized to `07XXXXXXXX`; no password hash returned |
| TC-AUTH-05 | Buyer Auth | High | Validation | Reject invalid buyer registration | Service running | Submit invalid business reg/type/mobile/email/password | `400` with field-level errors |
| TC-AUTH-06 | Login | High | Functional | Farmer login success | Verified farmer exists | POST `/api/auth/login/farmer` with correct credentials | `200` with JWT token and user |
| TC-AUTH-07 | Login | High | Security | Farmer login wrong password | Farmer exists | Login with wrong password | `401` with generic "Incorrect email or password." |
| TC-AUTH-08 | Login | High | Security | Buyer login wrong password | Buyer exists | Login with wrong password | `401` generic error (no account enumeration) |
| TC-AUTH-09 | Login | Medium | Validation | Login input validation | Service running | Submit missing/invalid email or missing password | `400` validation error |
| TC-AUTH-10 | Email Verification | High | Functional | Unverified user blocked until verification | `REQUIRE_EMAIL_VERIFICATION!=false`, new account | Register; then login before verify | Login returns `403` with `code=EMAIL_NOT_VERIFIED` and verification info |
| TC-AUTH-11 | Email Verification | High | Functional | Verify email with correct code | Verification code issued | POST `/api/auth/verify-email` with correct role/email/code | `200`, token returned, user marked verified |
| TC-AUTH-12 | Email Verification | High | Validation | Reject wrong/malformed/expired code | Code issued | Submit wrong code, malformed code, expired code | `400` (or `429` when attempts exceeded) with clear message; not verified |
| TC-AUTH-13 | Email Verification | Medium | Functional | Resend verification code | Unverified account exists | POST `/api/auth/resend-verification` | `200`; new code issued; old code no longer accepted; unknown email returns generic success |
| TC-AUTH-14 | Email Verification | Medium | Security | Verification attempt lockout | Unverified account | Submit 5 wrong codes then correct code | Correct code refused after lockout (`429`); works after resend/new code |
| TC-AUTH-15 | Password Reset | High | Functional | Forgot/reset password flow | Existing account | POST forgot-password then reset-password with valid 6-digit code and strong new password | Reset accepted; old password fails; new password works |
| TC-AUTH-16 | Password Reset | High | Validation/Security | Reset rejects bad/expired/reused code | Reset requested | Use wrong/expired code or weak new password | `400/429` as applicable; password unchanged |
| TC-AUTH-17 | Password Reset | Medium | Security | No account enumeration | Any email | Request reset for unknown email | Generic success response (no disclosure) |
| TC-AUTH-18 | Rate Limiting | Medium | Security | Login/reset/verify throttling | Service running | Exceed configured attempts in window | `429`/rate-limit message; legitimate flow recovers after window |
| TC-AUTH-19 | Google Sign-In | High | Functional | Google config endpoint | Farmer service running | GET `/api/auth/google/config` | `200` with `enabled` and `emailConfigured` booleans |
| TC-AUTH-20 | Google Sign-In | High | Security | Reject unsafe returnTo | Service running | Call `/api/auth/google/start` with non-app returnTo | Request rejected (`400`) |
| TC-AUTH-21 | Google Sign-In | High | Functional | Start/callback flow | Google keys configured; test browser | Start Google auth with valid `exp://` returnTo; complete/cancel | Redirect to Google; callback returns to app with `status=ok/signup/cancelled/error` appropriately |
| TC-AUTH-22 | Google Sign-In | High | Security | Reject forged/invalid state or ticket | Service running | Call callback with forged state; register with fake/other-secret ticket | `400`/safe error; no account created/signed in |
| TC-AUTH-23 | Google Sign-In | Medium | Functional | Google signup completes without password | Valid Google signup ticket | Submit farmer/buyer register with `googleTicket` and no password | Account created/linked, email treated as verified, token returned |

### 7.2 Farmer Profile

| ID | Module | Priority | Type | Objective | Preconditions | Steps | Expected Result |
|---|---|---:|---|---|---|---|---|
| TC-FP-01 | Farmer Profile | High | Functional | View own profile | Farmer logged in | GET `/api/farmers/me` with farmer token | `200` with own profile fields; no password/secrets |
| TC-FP-02 | Farmer Profile | High | Functional | Update profile fields | Farmer logged in | PUT `/api/farmers/me` with valid name/mobile/district/farm details | `200`, updated data returned |
| TC-FP-03 | Farmer Profile | High | Validation | Reject invalid profile update | Farmer logged in | Update with invalid mobile/district/too-long fields | `400` with field errors; data unchanged |
| TC-FP-04 | Farmer Profile | High | Security | Change password requires current password | Farmer logged in | Submit new password without/wrong current password; then with correct current password | Wrong/missing current password rejected; correct current password updates password |
| TC-FP-05 | Farmer Profile | High | Security | Profile requires farmer auth | No/invalid token | Call `/api/farmers/me` without token or buyer token | `401/403` |

### 7.3 Farmer Vegetable Listings

| ID | Module | Priority | Type | Objective | Preconditions | Steps | Expected Result |
|---|---|---:|---|---|---|---|---|
| TC-LIST-01 | Listings | High | Functional | Create listing with valid data | Farmer token | POST `/api/vegetables` multipart with valid fields and 1 image | `201`; listing created; photo stored; first photo marked cover |
| TC-LIST-02 | Listings | High | Validation | Reject missing/invalid listing fields | Farmer token | Submit missing price/quantity/name/district or invalid harvest date | `400` with field errors |
| TC-LIST-03 | Listings | High | Validation | Reject invalid price/quantity boundaries | Farmer token | Submit price 0/-1/over max, quantity 0/-1/over max | `400`; listing not created |
| TC-LIST-04 | Listings | Medium | Validation | Reject non-image upload | Farmer token | Upload `.txt` as photo | `400` JSON error; no bad file accepted |
| TC-LIST-05 | Listings | Medium | Validation | Enforce max photo count | Farmer token | Upload more than 5 photos | Request rejected per API rule; listing not corrupted |
| TC-LIST-06 | Listings | High | Functional | View farmer own listings | Listings exist | GET `/api/vegetables?farmer_id=<id>` | `200` with only that farmer's listings |
| TC-LIST-07 | Listings | High | Functional | Update own listing | Farmer owns listing | PUT `/api/vegetables/:id` with valid changes | `200`; listing updated |
| TC-LIST-08 | Listings | High | Security | Cannot update/delete another farmer's listing | Farmer B token, Farmer A listing | Attempt PUT/DELETE on Farmer A listing | `403/404` as implemented; no change |
| TC-LIST-09 | Listings | High | Business Rule | Delete listing with open orders blocked | Listing has Pending/Confirmed order | DELETE `/api/vegetables/:id` | `409`; listing remains |
| TC-LIST-10 | Listings | Medium | Business Rule | Delete listing with past order history | Listing has completed/cancelled history only | DELETE listing | Soft-delete/hidden per implementation; order history retained |
| TC-LIST-11 | Listings | High | Security | Listing mutation requires farmer auth | No/invalid token | POST/PUT/DELETE listing | `401/403` |
| TC-LIST-12 | Listings | Medium | Functional | Public/buyer listing read | Listings exist | GET listing list/detail without farmer mutation token | Listings readable for browsing flow |

### 7.4 Buyer Browse, Search & Match

| ID | Module | Priority | Type | Objective | Preconditions | Steps | Expected Result |
|---|---|---:|---|---|---|---|---|
| TC-BROWSE-01 | Buyer Listings | High | Functional | Browse all active listings | Active listings exist | GET `/listings/vegetables` | `200` with active in-stock listings |
| TC-BROWSE-02 | Buyer Listings | Medium | Functional | Search/filter/sort listings | Mixed listings exist | GET with `q`, `district`, `sort=price_asc` | Only matching listings returned in expected order |
| TC-BROWSE-03 | Buyer Listings | High | Functional | View listing detail | Listing exists | GET `/listings/vegetables/:id` | `200` with farm/farmer details and stock/price fields |
| TC-BROWSE-04 | Buyer Listings | Medium | Functional | Hidden/removed listing not accessible | Soft-deleted listing | GET detail/list | Listing not shown to buyer |
| TC-BROWSE-05 | Matching | High | Functional | Match farmers by vegetable/qty/district | Matching listings exist | GET `/match` with `vegetable`, `quantity`, `district` | `200`; ranked results, same district prioritized, then cheaper/appropriate ranking |
| TC-BROWSE-06 | Matching | Medium | Validation | Match rejects missing/invalid params | Service running | Call `/match` without required params or invalid quantity | `400` validation error |
| TC-BROWSE-07 | Matching | Medium | Functional | No-match scenario | No suitable listings | Search uncommon vegetable/district | `200` with empty list or no-match response (no crash) |

### 7.5 Cart, Checkout & Orders

| ID | Module | Priority | Type | Objective | Preconditions | Steps | Expected Result |
|---|---|---:|---|---|---|---|---|
| TC-ORD-01 | Checkout | High | Validation | Reject invalid checkout payload | Buyer token | POST `/orders/checkout` with empty items/invalid address/mobile/payment method | `400` with field errors |
| TC-ORD-02 | Checkout | High | Functional | Checkout creates orders for cart items | Buyer token; listings with stock | Checkout 2 items with valid address/contact/COD | `201`; checkout ref returned; orders created; totals correct |
| TC-ORD-03 | Checkout | High | Business Rule | Stock reduced atomically | Known stock listing | Checkout quantity N | Listing stock decreases by N; no negative stock |
| TC-ORD-04 | Checkout | High | Business Rule | Over-stock checkout blocked | Stock lower than requested | Checkout quantity > available | `409` with problem showing available stock; no order created |
| TC-ORD-05 | Checkout | High | Concurrency | Concurrent checkouts cannot oversell | Same listing, limited stock | Run two parallel checkouts for combined quantity > stock | One succeeds, other fails/conflicts; final stock never negative |
| TC-ORD-06 | Checkout | High | Security | Checkout requires buyer auth | No/invalid token | POST checkout without buyer token | `401/403` |
| TC-ORD-07 | Orders (Buyer) | High | Functional | Buyer views own orders/checkout | Orders exist | GET `/orders/buyer/:buyerId`, `/orders/:id`, `/orders/checkout/:ref` | `200` only for owner; correct status/payment details |
| TC-ORD-08 | Orders (Buyer) | High | Security | Buyer cannot access others' orders | Other buyer's order | Fetch/cancel another buyer's order | `403/404`; no access |
| TC-ORD-09 | Orders (Buyer) | Medium | Functional | Buyer cancels pending/confirmed order | Order Pending/Confirmed | PATCH `/orders/:id/cancel` | Order cancelled; stock restored per rules; farmer notified |
| TC-ORD-10 | Orders (Buyer) | Medium | Business Rule | Buyer cannot cancel delivered/completed-invalid state | Delivered/cancelled order | Attempt cancel | Rejected with clear error |
| TC-ORD-11 | Orders (Farmer) | High | Functional | Farmer views incoming orders | Orders exist | GET `/orders/farmer/:farmerId` with farmer token | `200` with own orders including buyer/delivery/payment info |
| TC-ORD-12 | Orders (Farmer) | High | Functional | Farmer updates order status | Own order | PATCH `/orders/:id/status` to Confirmed/Delivered/Cancelled | `200`; status updated; buyer notified |
| TC-ORD-13 | Orders (Farmer) | High | Security/Validation | Invalid farmer status transition/ownership | Not owner or invalid status | Update other farmer's order or invalid status | Rejected (`400/403/404`); no change |
| TC-ORD-14 | Orders | Medium | Validation | Invalid order/checkout IDs | Buyer/farmer token | Call order endpoints with `abc`/invalid id | `400` invalid id response (not 500) |

### 7.6 Payments (PayHere)

| ID | Module | Priority | Type | Objective | Preconditions | Steps | Expected Result |
|---|---|---:|---|---|---|---|---|
| TC-PAY-01 | PayHere | High | Functional | Start PayHere payment | Unpaid PayHere checkout | POST `/payments/payhere/start` with checkout ref | `200` with signed checkout URL and amount |
| TC-PAY-02 | PayHere | High | Functional | Checkout page renders signed form | Valid signed checkout URL | Open `/payments/payhere/checkout/:ref` | `200` HTML contains PayHere sandbox/live action and signed `hash` field |
| TC-PAY-03 | PayHere | High | Security | Tampered checkout link rejected | Valid link | Modify `sig`/params | `400`; page not generated |
| TC-PAY-04 | PayHere | High | Security | Invalid notify signature rejected | Checkout exists | POST `/payments/notify` with bad `md5sig` | `400`; payment remains unpaid |
| TC-PAY-05 | PayHere | High | Functional | Valid notify marks payment paid | Valid checkout and merchant secret | POST valid signed notify (`status_code=2`) | `200`; checkout/orders marked Paid; duplicate notify handled safely |
| TC-PAY-06 | PayHere | Medium | Functional | Return/cancel pages | Payment flow | Hit return/cancel endpoints | User-friendly response/page; no server error |
| TC-PAY-07 | PayHere | High | Security | Payment cannot be marked paid by client-only action | Buyer token | Attempt to mark paid via normal order endpoint (if not supported) | Not possible; only verified notify updates payment |

### 7.7 Transport (Find Transport)

| ID | Module | Priority | Type | Objective | Preconditions | Steps | Expected Result |
|---|---|---:|---|---|---|---|---|
| TC-TR-01 | Transport | High | Security | Providers require farmer auth | No token / buyer token | GET `/api/transport/providers` | `401/403` for unauthenticated/buyer |
| TC-TR-02 | Transport | High | Functional | List providers with default farmer district | Farmer logged in | GET providers without district | `200`; uses farmer district; nearest vehicles first |
| TC-TR-03 | Transport | Medium | Functional | Filter by load/vehicle/refrigerated/drop district | Providers exist | Query with `loadKg`, `vehicleType`, `refrigerated`, `dropDistrict` | Only matching providers returned; estimates shown |
| TC-TR-04 | Transport | Medium | Validation | Invalid transport filters rejected | Farmer token | Use unknown district/vehicle type | `400` with field error |
| TC-TR-05 | Transport | High | Functional | Create transport booking | Farmer token, valid provider | POST `/api/transport/requests` with valid pickup/drop/load/date | `201`; request created with estimate/driver/status Requested |
| TC-TR-06 | Transport | High | Validation | Booking validation rules | Farmer token | Submit past date, missing address, bad load, overweight for vehicle, unknown transporter | `400/404` with clear errors |
| TC-TR-07 | Transport | High | Security | Cannot book for another farmer's order | Another farmer's order | Create request with other farmer's orderId | Rejected (`404/403`) |
| TC-TR-08 | Transport | High | Functional | Booking status flow | Booking exists | PATCH status Requested->Confirmed->Completed | Allowed transitions succeed |
| TC-TR-09 | Transport | High | Business Rule | Invalid status transitions blocked | Booking exists | Requested->Completed or Completed->Cancelled | `409` rejection |
| TC-TR-10 | Transport | Medium | Functional | List my bookings | Bookings exist | GET `/api/transport/requests` | `200` with only own bookings and driver/pickup details |
| TC-TR-11 | Transport | Medium | Integration | Buyer notified when transport arranged for order | Order-linked booking confirmed | Confirm booking linked to buyer order; check buyer notifications | Buyer receives "Transport arranged" notification |
| TC-TR-12 | Transport | Medium | Business Rule | Prevent duplicate active booking for same order | Existing active booking | Create second booking for same order | `409` |
| TC-TR-13 | Transport | Medium | Integration | Ride-app links (PickMe Truck, Uber) | Farmer token | GET providers with `dropDistrict` | `meta.rideApps` has PickMe Truck link and Uber universal link with pickup/drop-off coordinates |
| TC-TR-14 | Transport | High | Functional | Booking has a driver confirmation link | Farmer token | POST booking | `201`; `driverLink` = `/t/<secret>` |
| TC-TR-15 | Transport | High | Functional | Driver opens link | Booking Requested | GET `/t/<secret>` (no login) | `200` page with trip details, Accept / Decline |
| TC-TR-16 | Transport | High | Security | Link page escapes text; wrong link rejected | Note contains `<script>` | GET page; GET `/t/bad` | Script shown as text; `404` for wrong/unknown link |
| TC-TR-17 | Transport | High | Integration | Driver accepts → booking confirmed + farmer notified | Booking Requested | POST `/t/<secret>/accept` | `303`; booking Confirmed, `driverResponse` Accepted; farmer notification "Driver accepted" (buyer notified if for an order) |
| TC-TR-18 | Transport | High | Business Rule | Answered link cannot be changed | Booking accepted | POST `/t/<secret>/decline` | Booking stays Confirmed |
| TC-TR-19 | Transport | Medium | Functional | Driver declines → booking cancelled | Booking Requested | POST `/t/<secret>/decline` | Booking Cancelled, `driverResponse` Declined |

### 7.8 Watchlist, Alerts & Market Prices

| ID | Module | Priority | Type | Objective | Preconditions | Steps | Expected Result |
|---|---|---:|---|---|---|---|---|
| TC-WL-01 | Watchlist | High | Functional | Add watchlist item | Farmer token | POST `/api/watchlist` with vegetable+district | `201/200`; item stored |
| TC-WL-02 | Watchlist | Medium | Validation | Reject invalid watchlist input | Farmer token | Add unsupported vegetable/invalid district/duplicate as per rule | `400/409` as implemented |
| TC-WL-03 | Watchlist | High | Functional | List and remove watchlist items | Item exists | GET watchlist; DELETE `/api/watchlist/:id` | Item listed then removed |
| TC-WL-04 | Alerts | Medium | Functional | View alerts | Watchlist exists | GET `/api/watchlist/alerts` | `200`; alerts returned when threshold/conditions met; empty list otherwise |
| TC-WL-05 | Market/Prediction | Medium | Integration | Watchlist alert uses forecast data | ML service and data available | Create watchlist and load alerts | Alert content reflects forecast movement and freshness rules |

### 7.9 Messaging & Notifications

| ID | Module | Priority | Type | Objective | Preconditions | Steps | Expected Result |
|---|---|---:|---|---|---|---|---|
| TC-MSG-01 | Messages | High | Functional | Buyer sends message to farmer | Buyer and farmer exist | POST buyer `/messages` with valid receiver/content | `201`; message stored |
| TC-MSG-02 | Messages | Medium | Validation | Reject invalid message | Buyer token | Send empty/too-long message or unknown receiver | `400/404` |
| TC-MSG-03 | Messages | High | Functional | Conversation and message history | Messages exist | GET conversation list and message thread | `200`; correct participants/messages/order |
| TC-MSG-04 | Messages | High | Security | Messaging requires correct role/auth | No/wrong token | Access farmer/buyer message endpoints without proper auth | `401/403` |
| TC-NOTIF-01 | Notifications | High | Functional | Notifications created on key events | Trigger order/payment/transport events | Perform checkout, PayHere notify, status change, transport confirm | Relevant farmer/buyer notifications created |
| TC-NOTIF-02 | Notifications | Medium | Functional | List notifications | User logged in | GET notifications endpoint | `200` with own notifications |
| TC-NOTIF-03 | Notifications | Medium | Functional | Mark one/all notifications read | Notifications exist | PATCH mark read / mark all read | Notification read state updated |
| TC-NOTIF-04 | Notifications | High | Security | Cannot read/update another user's notification | Other user's notification id | PATCH notification id not owned | `404/403`; unchanged |

### 7.10 AI, Selling/Freshness Advice & Weather

| ID | Module | Priority | Type | Objective | Preconditions | Steps | Expected Result |
|---|---|---:|---|---|---|---|---|
| TC-AI-01 | AI Verdicts | High | Functional | Get selling verdicts for own listings | Farmer token; listings exist | GET `/api/ai/verdicts?district=...` | `200`; verdicts contain `SELL_NOW/WAIT/FIND_BUYER` with reasons |
| TC-AI-02 | AI Verdicts | High | Security | Verdicts require farmer auth | No token | GET verdicts without token | `401/403` |
| TC-AI-03 | AI Advice | Medium | Functional | Selling advice uses computed verdicts | Farmer token; listings exist | POST `/api/ai/selling-advice` | `200`; bilingual explanation; verdict list returned; no invented data |
| TC-AI-04 | AI Advice | Medium | Functional | Freshness advice for aging listings | Aging listings exist | POST `/api/ai/freshness-advice` | `200`; alerts/advice returned; handles no-concern case gracefully |
| TC-AI-05 | AI Chat | Medium | Functional | AI chat responds | `ANTHROPIC_API_KEY` configured | POST `/api/ai/chat` with valid message array | `200` with assistant response |
| TC-AI-06 | AI Chat | High | Validation/Security | AI chat input/rate/auth checks | Any | Call without auth, invalid format, >20 requests/min, oversized message | `400/401/429` as applicable |
| TC-AI-07 | AI Chat | Medium | Resilience | AI unavailable handling | No `ANTHROPIC_API_KEY` | Call AI endpoints | `503` clear configuration error (no crash) |
| TC-WX-01 | Weather | Low | Functional | Get weather by district/coords | Service running | GET `/api/weather?district=Kandy` or lat/lon | `200` with weather payload; invalid input handled gracefully |

### 7.11 ML Price Prediction Service

| ID | Module | Priority | Type | Objective | Preconditions | Steps | Expected Result |
|---|---|---:|---|---|---|---|---|
| TC-ML-01 | ML API | High | Functional | Service health/meta endpoints | ML service running | GET `/`, `/meta` | `200`; status/meta include vegetables, markets, price types, freshness info |
| TC-ML-02 | ML Forecast | High | Functional | Forecast supported vegetable/district | ML running | GET `/forecast?vegetable=Carrot&market=Dambulla&price_type=Wholesale` | `200`; 1/2/4-week forecasts; low<=price<=high; valid dates/prices |
| TC-ML-03 | ML Forecast | High | Validation | Unsupported vegetable/market/type rejected | ML running | Request unknown vegetable/market/type | `400` with clear error |
| TC-ML-04 | ML Forecast | Medium | Functional | Bulk forecast | ML running | GET `/forecast/all?market=Pettah&price_type=Retail` | `200`; forecasts for all supported vegetables |
| TC-ML-05 | ML Forecast | Medium | Functional | History and seasonal data | ML running | GET `/history` and forecast response seasonal section | `200`; historical series and seasonal pattern returned |
| TC-ML-06 | ML Forecast | High | Functional | Custom predict from history | ML running | POST `/predict` with >=8 weekly points | `200`; forecast generated from provided history |
| TC-ML-07 | ML Forecast | Medium | Validation | Custom predict insufficient/invalid history | ML running | POST `/predict` with short/invalid history | `400` with clear validation message |
| TC-ML-08 | ML Freshness | High | Business Rule | Outdated market data behavior | Market data older than threshold | Request forecast when stale and no marketplace fallback | Response marked outdated; no misleading buy/sell signal/trend as per design |
| TC-ML-09 | ML Updates | Medium | Security/Functional | Add new prices (admin key) | `ML_ADMIN_KEY` configured | POST `/prices` without key, wrong key, correct key | Unauthorized rejected; correct key accepts valid rows and service reloads |
| TC-ML-10 | ML Integration | High | Integration | Backend prediction endpoint uses ML | Farmer+ML services running | GET `/api/predictions?vegetable=Carrot&district=Kurunegala` | `200`; district mapped to market; prediction fields returned (price/range/source/advice as applicable) |

### 7.12 Security, Validation & Resilience

| ID | Module | Priority | Type | Objective | Preconditions | Steps | Expected Result |
|---|---|---:|---|---|---|---|---|
| TC-SEC-01 | Security | High | Security | Protected routes reject missing/invalid JWT | Services running | Call protected farmer/buyer endpoints without/invalid/expired token | `401/403`; no data leakage |
| TC-SEC-02 | Security | High | Security | Role enforcement | Farmer and buyer tokens | Use buyer token on farmer-only endpoint and vice versa | `403` |
| TC-SEC-03 | Validation | High | Validation | Invalid IDs do not cause 500 | Services running | Call endpoints with `abc`, `0`, negative, oversized ids | `400` invalid id response |
| TC-SEC-04 | Validation | Medium | Resilience | Bad JSON handled gracefully | Services running | Send malformed JSON body | `400` friendly JSON error (not crash/HTML stack trace) |
| TC-SEC-05 | Security | High | Security | Password/hash/secret not exposed | Any user response | Inspect register/login/profile/verify responses | No password, hash, reset/verify hash, or secrets returned |
| TC-SEC-06 | Security | Medium | Security | CORS/config sanity | Browser/mobile client | Call from allowed app origin; inspect CORS behavior | Allowed clients work; no unexpected open behavior beyond config |
| TC-SEC-07 | Resilience | Medium | Resilience | ML service unavailable | Stop ML service | Call farmer prediction endpoints | Graceful error response; other services still operate |
| TC-SEC-08 | Resilience | Medium | Resilience | DB error handling | Simulate DB outage/invalid DB config in test env | Call a DB-backed endpoint | `500` friendly error; service remains running |
| TC-SEC-09 | Data Integrity | High | Integration | Order/payment/stock consistency | Checkout+payment test data | Complete checkout, payment notify, cancel/status updates | Stock, order status, payment status, notifications remain consistent |

## 8. API Test Coverage Map (Key Endpoints)

| Area | Endpoints |
|---|---|
| Auth | `POST /api/auth/farmer`, `POST /api/auth/buyer`, `POST /api/auth/login/farmer`, `POST /api/auth/login/buyer`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`, `POST /api/auth/verify-email`, `POST /api/auth/resend-verification`, `GET /api/auth/google/config`, `GET /api/auth/google/start`, `GET /api/auth/google/callback` |
| Farmer listings/profile | `POST/GET/PUT/DELETE /api/vegetables`, `GET/PUT /api/farmers/me` |
| Orders (farmer) | `GET /orders/farmer/:farmerId`, `PATCH /orders/:id/status` |
| Buyer listings/match | `GET /listings/vegetables`, `GET /listings/vegetables/:id`, `GET /match` |
| Buyer orders/payments | `POST /orders/checkout`, `GET /orders/checkout/:ref`, `POST /orders`, `GET /orders/buyer/:buyerId`, `GET /orders/:id`, `PATCH /orders/:id/cancel`, `POST /payments/payhere/start`, `GET /payments/payhere/checkout/:ref`, `POST /payments/notify` |
| Transport | `GET /api/transport/providers`, `GET/POST /api/transport/requests`, `PATCH /api/transport/requests/:id/status`, public driver link `GET /t/:token`, `POST /t/:token/accept`, `POST /t/:token/decline` |
| Watchlist | `GET/POST/DELETE /api/watchlist`, `GET /api/watchlist/alerts` |
| Messages/notifications | Farmer/buyer `/messages` routes, `/api/notifications` routes |
| AI/weather | `GET /api/ai/verdicts`, `POST /api/ai/selling-advice`, `POST /api/ai/freshness-advice`, `POST /api/ai/chat`, `GET /api/weather` |
| ML service | `GET /`, `GET /meta`, `GET /forecast`, `GET /forecast/all`, `GET /history`, `POST /predict`, `POST /prices` |

## 9. Traceability to Existing Automated/Script Tests
| Existing script/test | Covers |
|---|---|
| `Backend/tests/run_auth_verification_tests.js` | EV/GS cases: registration verification, resend, lockout, Google start/callback/ticket validation |
| `Backend/tests/run_functional_tests.js` | Auth, listings, predictions, verdicts, core functional flows |
| `Backend/tests/run_checkout_tests.mjs` | Validation, checkout, stock, PayHere signature/notify, notifications, delete rules, messages, bad JSON |
| `Backend/tests/run_transport_tests.js` | Transport provider filters, booking validation, status flow, ownership, notifications |
| `ML Services/tests/test_ml_service.py` | ML-01 to ML-16: service health, forecast validation, ranges, history, freshness, predict endpoint, admin price updates |

## 10. Test Execution Summary (Template)

| Metric | Count |
|---|---:|
| Total Test Cases | 86 |
| Passed |  |
| Failed |  |
| Blocked |  |
| Not Executed |  |

## 11. Defect Reporting Template
| Field | Value |
|---|---|
| Defect ID |  |
| Related TC ID |  |
| Severity | Critical / High / Medium / Low |
| Environment |  |
| Steps to Reproduce |  |
| Expected Result |  |
| Actual Result |  |
| Evidence | Logs / screenshot / response JSON |
| Status | Open / In Progress / Fixed / Retest / Closed |

## 12. Assumptions & Notes
- This document is based on the current repository structure and implemented routes/controllers/tests; it does not modify project code.
- Some flows depend on external configuration: SMTP/email, Google OAuth credentials, PayHere credentials, Anthropic API key, and fresh market data for ML.
- Mobile UI cases should be executed on Expo Go/emulator and verified against the same backend rules.
- For production acceptance, add performance, accessibility, and full end-to-end device tests (camera/gallery, deep links, real PayHere sandbox/mobile return flow).
