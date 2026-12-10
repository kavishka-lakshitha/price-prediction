# FreshLanka — APK එක phone එකේ වැඩ කරවන විදිය (Viva guide)

## මොකක්ද වැරදුණේ?
1. **Android release APK එක `http://` block කරනවා.** Expo Go එක ඒක allow කරන නිසා
   Expo Go එකේ signup වැඩ කළා, APK එකේ වැඩ කළේ නැහැ.
   `Froentend/.gitignore` එකේ `/android` ignore කරලා තියෙන නිසා EAS build එක
   `android` folder එක `app.json` එකෙන් අලුතින් හදනවා. `app.json` එකේ cleartext
   setting එක තිබුණේ නැහැ.
2. **`.env` file එක EAS එකට යන්නේ නැහැ** (root `.gitignore` එකේ `.env` ignore කරලා).

## කරපු fixes
| File | වෙනස |
|---|---|
| `Froentend/plugins/withCleartextTraffic.js` | අලුත් config plugin එකක්. APK එකේ `usesCleartextTraffic="true"` දානවා |
| `Froentend/app.json` | `plugins` එකට `./plugins/withCleartextTraffic` එකතු කළා |
| `Froentend/eas.json` | `preview` profile එකට backend URLs (`env`) දැම්මා |
| `scripts\build-apk.bat` | IP එක check කරලා APK එක build කරන script එක |

## APK එක build කරන විදිය (එක පාරක් විතරයි)
1. Laptop එක hotspot එකට connect කරන්න. `ipconfig` එකේ `192.168.43.143` පෙන්වන්න ඕනේ.
2. Project folder එකේ **`scripts\build-apk.bat`** double-click කරන්න.
3. Build එක ඉවර වුණාම (විනාඩි 10–20) පෙන්වන link එක phone එකෙන් open කරලා APK එක install කරන්න.
   පරණ FreshLanka app එක phone එකේ තියෙනවා නම් **මුලින් uninstall කරන්න.**

## Viva දවසේ — පිළිවෙළට
1. Phone hotspot එක on කරන්න. Laptop එක ඒකට connect කරන්න.
2. CMD → `ipconfig` → IPv4 එක **`192.168.43.143`** ද බලන්න.
3. PostgreSQL run වෙනවද බලන්න.
4. **`start-backend.bat`** double-click කරන්න (windows 3ක් open වෙනවා).
5. Phone browser එකෙන් `http://192.168.43.143:5002/health` → `{"status":"ok"}` එන්න ඕනේ.
   නොආවොත්: `scripts\allow-firewall.bat` → Run as administrator, Wi-Fi එක *Private network* කරන්න.
6. APK app එක open කරලා demo එක කරන්න.

**Backup:** APK එකේ ප්‍රශ්නයක් ආවොත් `start-app.bat` run කරලා Expo Go එකෙන් පෙන්වන්න.

## IP එක වෙනස් වුණොත්
`Froentend/eas.json` එකේ IP දෙකම අලුත් IP එකට වෙනස් කරලා `scripts\build-apk.bat` නැවත run කරන්න.
(Hotspot එක සාමාන්‍යයෙන් එකම laptop එකට එකම IP එක දෙනවා — viva එකට කලින් දවසේ test කරන්න.)

## Examiner ඇහුවොත්
> "Android 9+ release builds HTTPS නැති cleartext HTTP traffic default විදියට block කරනවා.
> Local network demo එකට මම Expo config plugin එකකින් `usesCleartextTraffic` enable කළා.
> Production එකේදී නියම විසඳුම backend එක HTTPS එක්ක host කිරීම."

## Google sign-in + Email verification (අලුතින් එකතු කළා)
- අලුත් screens සහ packages APK එකට එන්න **`scripts\build-apk.bat` නැවත run කරලා අලුත් APK එක install කරන්න.**
  (Expo Go backup එකේ මේවා කෙලින්ම වැඩ කරනවා.)
- **Email verification:** අලුත් account එකක් හැදුවම 6-digit code එකක් එනවා. Gmail set කරලා නැත්නම්
  code එක app එකේ කහ පාට box එකේ සහ farmer-service window එකේ පේනවා.
- **Google sign-in:** Google ඉඩ දෙන්නේ `localhost` return address එකකට විතරයි. ඒ නිසා demo එකේදී phone එක
  USB cable එකෙන් laptop එකට ගහලා මේක run කරන්න (hotspot එක එහෙමම තියන්න):
  ```
  cd %LOCALAPPDATA%\Android\Sdk\platform-tools
  adb reverse tcp:5002 tcp:5002
  ```
- Setup විස්තර: `docs/GOOGLE_AND_EMAIL_SETUP.md`

## Examiner ඇහුවොත් (Google / Email)
> "Google sign-in එක OAuth 2.0 authorization-code flow එක. Server එක Google token එක Google එක්කම verify කරලා,
> ඒක අපේ app එකට issue කරපු එකක්ද (`aud`) බලනවා. Email verification code එකේ hash එක විතරයි database එකේ
> තියෙන්නේ, විනාඩි 15කින් expire වෙනවා, වැරදි attempts 5කට පස්සේ block වෙනවා."
