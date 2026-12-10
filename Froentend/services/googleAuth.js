// services/googleAuth.js — "Continue with Google" for farmers and buyers.
//
// Uses @react-native-google-signin/google-signin (native). It works in the
// installed APK, NOT in Expo Go (Expo Go does not contain the native module),
// so everything here fails softly with a clear message instead of crashing.
//
// Needs EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID (the "Web application" OAuth client ID
// from Google Cloud) in Froentend/eas.json (APK) or Froentend/.env (dev).
import { Platform } from "react-native";

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || "";

let lib = null;
let loadFailed = false;
let configured = false;

function loadLib() {
  if (lib || loadFailed) return lib;
  try {
    lib = require("@react-native-google-signin/google-signin");
  } catch (e) {
    loadFailed = true; // e.g. running inside Expo Go
  }
  return lib;
}

// null when Google sign-in can be used, otherwise a message for the user.
export function googleUnavailableReason() {
  if (Platform.OS === "web") return "Google sign-in is available in the Android app.";
  if (!WEB_CLIENT_ID) return "Google sign-in is not set up yet. Please use your email and password.";
  if (!loadLib()?.GoogleSignin) return "Google sign-in works in the installed FreshLanka app (APK), not in Expo Go.";
  return null;
}

function friendlyError(e) {
  const code = String(e?.code ?? "");
  if (/RNGoogleSignin|TurboModuleRegistry|native module/i.test(String(e?.message)))
    return new Error("Google sign-in works in the installed FreshLanka app (APK), not in Expo Go.");
  const codes = lib?.statusCodes || {};
  if (code === String(codes.PLAY_SERVICES_NOT_AVAILABLE))
    return new Error("Google Play Services is not available on this phone.");
  if (code === "10" || /DEVELOPER_ERROR/i.test(String(e?.message)))
    return new Error("Google sign-in is not configured for this app build (check the Android OAuth client's package name and SHA-1).");
  if (code === "7" || /NETWORK_ERROR/i.test(String(e?.message)))
    return new Error("No internet connection. Google sign-in needs internet.");
  return new Error(e?.message || "Google sign-in failed. Please try again.");
}

// Opens the Google account picker. Returns the Google ID token,
// or null if the user closed the picker.
export async function getGoogleIdToken() {
  const reason = googleUnavailableReason();
  if (reason) throw new Error(reason);

  const { GoogleSignin, statusCodes = {} } = lib;

  try {
    if (!configured) {
      GoogleSignin.configure({ webClientId: WEB_CLIENT_ID });
      configured = true;
    }
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    // Sign out of the previous Google session so the account picker always shows
    try { await GoogleSignin.signOut(); } catch { /* not signed in */ }

    const res = await GoogleSignin.signIn();
    if (!res || res.type === "cancelled") return null;          // v13+ result shape
    const idToken = res?.data?.idToken ?? res?.idToken;          // v13+ / older versions
    if (!idToken) throw new Error("Google did not return a sign-in token. Check the Web client ID.");
    return idToken;
  } catch (e) {
    if (e?.code === statusCodes.SIGN_IN_CANCELLED || e?.code === statusCodes.IN_PROGRESS) return null;
    throw friendlyError(e);
  }
}
