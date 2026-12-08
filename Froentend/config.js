// config.js — where the app finds the two backend services.
//
// How the address is chosen (first match wins):
//   1. EXPO_PUBLIC_FARMER_URL / EXPO_PUBLIC_BUYER_URL in Froentend/.env
//      → use this for an APK build or an ngrok / deployed server, e.g.
//          EXPO_PUBLIC_FARMER_URL=https://your-server.com:5002
//          EXPO_PUBLIC_BUYER_URL=https://your-server.com:5003
//   2. Automatic (development): the phone already knows your PC's address,
//      because Expo Go / the dev build downloaded the app from it.
//      We reuse that IP, so you never have to edit an IP again when your
//      Wi-Fi or hotspot changes.
//   3. FALLBACK_HOST below (only used if both of the above are missing).
import Constants from "expo-constants";

const FALLBACK_HOST = "192.168.43.143";
const FARMER_PORT = 5002;
const BUYER_PORT = 5003;

const clean = (url) => String(url).trim().replace(/\/+$/, "");

// "192.168.1.5:8081" → "192.168.1.5". Ignores tunnel hosts (*.exp.direct),
// because the backend is not reachable through Expo's tunnel.
function devServerHost() {
  const hostUri =
    Constants.expoConfig?.hostUri ||
    Constants.expoGoConfig?.debuggerHost ||
    Constants.manifest2?.extra?.expoGo?.debuggerHost ||
    "";
  const host = String(hostUri).split(":")[0];
  if (!host || host.endsWith(".exp.direct")) return null;
  return host;
}

const HOST = devServerHost() || FALLBACK_HOST;

export const FARMER_URL = clean(process.env.EXPO_PUBLIC_FARMER_URL || `http://${HOST}:${FARMER_PORT}`); // farmer service: auth, listings, orders, AI, prices
export const BASE_URL   = clean(process.env.EXPO_PUBLIC_BUYER_URL  || `http://${HOST}:${BUYER_PORT}`);  // buyer service: marketplace, orders, profile

if (__DEV__) console.log(`[FreshLanka] farmer API → ${FARMER_URL} | buyer API → ${BASE_URL}`);
