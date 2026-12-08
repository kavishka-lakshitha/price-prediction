# FreshLanka — browser (end-to-end) tests

These scripts open the app in a real Chrome browser and use it like a farmer and a buyer:
sign up, list vegetables, add to cart, check out, pay, confirm and deliver orders, chat,
reset a password, and check that bad input is rejected with a clear message.

**62 checks** — all passing on 21 Nov 2026.

| File | What it checks |
|---|---|
| `farmer.mjs` | sign-up validation, auto sign-in, login kept after reload, My Listings, add-listing validation, photo upload, market-price hint, edit listing, profile validation, every dashboard screen opens |
| `buyer.mjs` | buyer sign-up, empty cart, add to cart, cart badge, checkout validation, Cash on Delivery order, cart cleared, Buy now with PayHere, signed PayHere confirmation → "Payment successful" |
| `orders.mjs` | sign-in errors, farmer sees address + payment, Confirm → Mark Delivered, farmer notifications, sign-out, buyer sees Delivered + notification |
| `misc.mjs` | forgot/reset password, search, Find Farmers, Saved Farms, Market Prices (9 vegetables), 1/2/4-week forecast |
| `chat.mjs` | buyer messages a farmer, farmer sees it and replies |
| `expiry.mjs` | a tampered/expired login is rejected, the user is told, the saved session is removed |

## Run
1. Empty database with migrations 001–007, ML service on :8001, farmer-service on :5002, buyer-service on :5003
   (buyer-service needs `PAYHERE_MERCHANT_ID` / `PAYHERE_MERCHANT_SECRET` set; any test values work).
2. Build and serve the web app:
   ```bash
   cd Froentend
   EXPO_PUBLIC_FARMER_URL=http://localhost:5002 EXPO_PUBLIC_BUYER_URL=http://localhost:5003 npx expo export -p web --output-dir dist-web
   npx serve dist-web -l 8081
   ```
3. Run the tests:
   ```bash
   cd Froentend/e2e-tests
   npm install && npx playwright install chromium
   PAYHERE_MERCHANT_ID=<same as buyer-service> PAYHERE_MERCHANT_SECRET=<same> npm test
   ```
Screenshots of every step are saved in `screenshots/`.
