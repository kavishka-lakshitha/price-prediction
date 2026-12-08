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
| `build-apk.bat` | IP එක check කරලා APK එක build කරන script එක |

## APK එක build කරන විදිය (එක පාරක් විතරයි)
1. Laptop එක hotspot එකට connect කරන්න. `ipconfig` එකේ `192.168.43.143` පෙන්වන්න ඕනේ.
2. Project folder එකේ **`build-apk.bat`** double-click කරන්න.
3. Build එක ඉවර වුණාම (විනාඩි 10–20) පෙන්වන link එක phone එකෙන් open කරලා APK එක install කරන්න.
   පරණ FreshLanka app එක phone එකේ තියෙනවා නම් **මුලින් uninstall කරන්න.**

## Viva දවසේ — පිළිවෙළට
1. Phone hotspot එක on කරන්න. Laptop එක ඒකට connect කරන්න.
2. CMD → `ipconfig` → IPv4 එක **`192.168.43.143`** ද බලන්න.
3. PostgreSQL run වෙනවද බලන්න.
4. **`start-backend.bat`** double-click කරන්න (windows 3ක් open වෙනවා).
5. Phone browser එකෙන් `http://192.168.43.143:5002/health` → `{"status":"ok"}` එන්න ඕනේ.
   නොආවොත්: `allow-firewall.bat` → Run as administrator, Wi-Fi එක *Private network* කරන්න.
6. APK app එක open කරලා demo එක කරන්න.

**Backup:** APK එකේ ප්‍රශ්නයක් ආවොත් `start-app.bat` run කරලා Expo Go එකෙන් පෙන්වන්න.

## IP එක වෙනස් වුණොත්
`Froentend/eas.json` එකේ IP දෙකම අලුත් IP එකට වෙනස් කරලා `build-apk.bat` නැවත run කරන්න.
(Hotspot එක සාමාන්‍යයෙන් එකම laptop එකට එකම IP එක දෙනවා — viva එකට කලින් දවසේ test කරන්න.)

## Examiner ඇහුවොත්
> "Android 9+ release builds HTTPS නැති cleartext HTTP traffic default විදියට block කරනවා.
> Local network demo එකට මම Expo config plugin එකකින් `usesCleartextTraffic` enable කළා.
> Production එකේදී නියම විසඳුම backend එක HTTPS එක්ක host කිරීම."
