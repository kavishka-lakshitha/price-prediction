# FreshLanka — Quick Setup (Windows + Android phone)

## First time only
1. Install **PostgreSQL**, **Node.js 18+**, **Python 3.10–3.13**, and **Expo Go** on your phone.
2. Create the database and run the migrations in order:
   ```bash
   psql -U postgres -c "CREATE DATABASE freshlanka;"
   cd Backend/migrations
   for %f in (0*.sql) do psql -U postgres -d freshlanka -f %f
   ```
3. ML service packages:
   ```bash
   cd "ML Services"
   python -m venv .venv
   .venv\Scripts\pip install -r requirements.txt
   ```
4. Check `Backend/farmer-service/.env` and `Backend/buyer-service/.env` (DB password, `JWT_SECRET` must be the **same** in both).
5. Right-click `scripts\allow-firewall.bat` → **Run as administrator**. Set your Wi-Fi to **Private network**.

## Every time
1. Start PostgreSQL.
2. Double-click **`start-backend.bat`** → 3 windows open (ML :8001, farmer :5002, buyer :5003).
3. Double-click **`start-app.bat`** → scan the QR code with Expo Go.

Phone and PC must be on the same Wi-Fi or hotspot. You never need to edit an IP —
the app uses the PC address that Expo already knows.

## If the app says "Cannot reach the server"
- On the phone's browser open `http://<PC-IP>:5002/health` (the IP is printed by `start-backend.bat`).
  - Shows `{"status":"ok"}` → restart Expo with `start-app.bat`.
  - Doesn't load → run `scripts\allow-firewall.bat` as Administrator, set Wi-Fi to Private, and check the phone is on the same network.
- Using `npx expo start --tunnel`? The tunnel only carries the app, not the backend. Use `--lan` (what `start-app.bat` does) or put an ngrok URL in `Froentend/.env`.

## Tests (optional)
```bash
node Backend/tests/run_functional_tests.js   # 73 cases, needs an EMPTY test database
node Backend/tests/run_checkout_tests.mjs     # 33 cases
```
