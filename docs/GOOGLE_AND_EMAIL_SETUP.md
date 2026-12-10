# Google sign-in + Email verification — setup

Both features work for **farmers and buyers**. Existing accounts keep working:
they were marked "verified" automatically when the farmer service started.

---

## 1. Email verification

**How it works**
1. A new user signs up with email + password → the server emails a **6-digit code** (valid 15 minutes).
2. The app opens the **Verify your email** screen → user types the code → signed in.
3. If they try to sign in before verifying, the app takes them back to the code screen (a new code is sent if the old one expired).
4. 5 wrong codes → that code is blocked; "Resend code" gives a new one (60-second wait between resends).
5. Only a hash of the code is stored in the database, never the code itself.

**Works without any setup:** if email isn't configured, the code is printed in the
farmer-service window and shown on the verify screen in a yellow box (development only).

**To send real emails (Gmail):**
1. Turn on 2-Step Verification on the Gmail account: https://myaccount.google.com/security
2. Create an App password: https://myaccount.google.com/apppasswords → name it "FreshLanka" → copy the 16 letters.
3. In `Backend/farmer-service/.env` remove the `#` from these lines and fill them in:
   ```env
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=465
   SMTP_USER=yourname@gmail.com
   SMTP_PASS=abcdefghijklmnop
   MAIL_FROM=FreshLanka <yourname@gmail.com>
   ```
4. Restart the farmer service. Password-reset codes are now emailed too.

To switch verification off: `REQUIRE_EMAIL_VERIFICATION=false` in the same file.

---

## 2. Google sign-in

**How it works**
- **Continue with Google** button on the Farmer and Buyer sign-in screens.
- Google account with an email that already has a FreshLanka account → signed in straight away (and the email counts as verified).
- New Google user → sign-up form opens with name + email filled in. They add NIC/phone/district
  (or business details). No password and no email code needed, because Google already verified the email.
- The server checks the Google token with Google, checks it was issued for *our* app, and refuses
  an email that is already linked to a different Google account.

**Setup (about 10 minutes, one time):**
1. Go to https://console.cloud.google.com → create a project "FreshLanka".
2. **APIs & Services → OAuth consent screen** → User type **External** → app name FreshLanka,
   your email → Save. Under **Test users** add the Gmail accounts you will use in the demo.
3. **APIs & Services → Credentials → Create credentials → OAuth client ID**
   - Application type: **Web application**
   - Authorised redirect URIs: `http://localhost:5002/api/auth/google/callback`
   - Create → copy the **Client ID** and **Client secret**.
4. In `Backend/farmer-service/.env` remove the `#` and fill in:
   ```env
   GOOGLE_CLIENT_ID=xxxxxxxx.apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=xxxxxxxx
   ```
5. Restart the farmer service.

**Important — the phone must reach the server as `localhost`** (Google only accepts
`localhost` or an `https` address as the return address). Use the USB cable method:
```
adb reverse tcp:5002 tcp:5002
adb reverse tcp:5003 tcp:5003
adb reverse tcp:8081 tcp:8081
npx expo start -c --localhost
```
Using ngrok instead? Put the https ngrok address in Google Cloud as the redirect URI and set
`GOOGLE_REDIRECT_URI=https://xxxx.ngrok-free.app/api/auth/google/callback` in `.env`.

Without the Google keys the button just shows "Google sign-in not ready" — nothing else is affected.

---

## 3. Tests
```bash
# New features (25 cases) — farmer-service running normally:
node Backend/tests/run_auth_verification_tests.js

# Old suites — start farmer-service with verification off, on an empty test database:
#   set REQUIRE_EMAIL_VERIFICATION=false && npm start
node Backend/tests/run_functional_tests.js     # 73 cases
node Backend/tests/run_checkout_tests.mjs      # 33 cases
```
