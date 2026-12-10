// components/GoogleSignInButton.js — "Continue with Google" for farmers and buyers.
//
// How it works:
//   1. Opens the farmer-service page /api/auth/google/start in a secure browser tab.
//   2. The user picks a Google account; Google sends the browser to our server,
//      which checks the account and sends the browser back into the app.
//   3. Existing FreshLanka account (same Google account or same email) → signed in.
//      New account → the sign-up form opens with name + email filled in
//      (Google already verified the email, so no password or code is needed).
import React, { useState } from "react";
import { View, Pressable, ActivityIndicator, StyleSheet } from "react-native";
import { Text, Alert } from "../i18n/autoTranslate"; // shows the text in Sinhala when Sinhala is selected
import { Ionicons } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { FARMER_URL } from "../config";
import { useAuth, homeParams } from "../context/AuthContext";

WebBrowser.maybeCompleteAuthSession();

const HOME_SCREEN = { farmer: "FarmerHome", buyer: "Buyerhome" };

export default function GoogleSignInButton({ navigation, role = "farmer", label = "Continue with Google" }) {
  const auth = useAuth();
  const [busy, setBusy] = useState(false);

  async function handlePress() {
    if (busy) return;
    setBusy(true);
    try {
      // Is Google sign-in set up on the server?
      let cfg = {};
      try {
        const cfgRes = await fetch(`${FARMER_URL}/api/auth/google/config`, { headers: { "ngrok-skip-browser-warning": "true" } });
        cfg = await cfgRes.json();
      } catch {
        Alert.alert("Connection problem", "Cannot reach the FreshLanka server. Check your connection and try again.");
        return;
      }
      if (!cfg.enabled) {
        Alert.alert(
          "Google sign-in is not available",
          "Google sign-in has not been switched on for this server yet. Please sign in with your email and password for now."
        );
        return;
      }

      const returnTo = Linking.createURL("google-auth");
      const startUrl = `${FARMER_URL}/api/auth/google/start?role=${role}&returnTo=${encodeURIComponent(returnTo)}`;
      const result = await WebBrowser.openAuthSessionAsync(startUrl, returnTo, { showInRecents: true });
      if (result.type !== "success" || !result.url) return; // user closed the browser

      const q = Linking.parse(result.url).queryParams || {};
      if (q.status === "ok" && q.token) {
        let user = {};
        try { user = JSON.parse(q.user || "{}"); } catch {}
        await auth.signIn(role, q.token, user);
        navigation.reset({ index: 0, routes: [{ name: HOME_SCREEN[role], params: homeParams(role, q.token, user) }] });
      } else if (q.status === "signup" && q.ticket) {
        navigation.navigate("SignUp", {
          google: { role, ticket: q.ticket, email: q.email, firstName: q.firstName || "", lastName: q.lastName || "" },
        });
      } else if (q.status === "error") {
        Alert.alert("Google sign-in failed", q.message || "Please try again.");
      }
      // status "cancelled": the user backed out on Google's page — nothing to do
    } catch (err) {
      console.error("Google sign-in error:", err);
      Alert.alert("Google sign-in failed", "Something interrupted the sign-in. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View>
      {/* ── OR divider ── */}
      <View style={s.dividerRow}>
        <View style={s.dividerLine} />
        <Text style={s.dividerText}>or continue with</Text>
        <View style={s.dividerLine} />
      </View>

      {/* ── Google button (white, neutral border, mark on the left — Google's sign-in button style) ── */}
      <Pressable
        testID="google-signin"
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ busy, disabled: busy }}
        onPress={handlePress}
        disabled={busy}
        android_ripple={{ color: "rgba(66,133,244,0.12)" }}
        style={({ pressed }) => [s.button, pressed && s.buttonPressed, busy && { opacity: 0.85 }]}
      >
        <View style={s.logoWrap}>
          {busy
            ? <ActivityIndicator size="small" color="#4285F4" />
            : <Ionicons name="logo-google" size={20} color="#4285F4" />}
        </View>
        <Text style={s.buttonText}>{busy ? "Connecting to Google…" : label}</Text>
        {/* spacer so the label stays centred */}
        <View style={s.logoWrap} />
      </Pressable>

      <View style={s.secureRow}>
        <Ionicons name="lock-closed" size={11} color="#8A9A7E" />
        <Text style={s.secureText}>Secure sign-in. We never see your Google password.</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  dividerRow: { flexDirection: "row", alignItems: "center", marginTop: 6, marginBottom: 16 },
  dividerLine: { flex: 1, height: StyleSheet.hairlineWidth * 2, backgroundColor: "#DDE5D6" },
  dividerText: { marginHorizontal: 12, color: "#8A9A7E", fontSize: 12, fontWeight: "600", letterSpacing: 0.3 },
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    height: 52,
    paddingHorizontal: 14,
    backgroundColor: "#FFFFFF",
    borderRadius: 26,
    borderWidth: 1,
    borderColor: "#747775",
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 1,
  },
  buttonPressed: { backgroundColor: "#F2F6FC" },
  logoWrap: { width: 28, height: 28, alignItems: "center", justifyContent: "center" },
  buttonText: { flex: 1, textAlign: "center", color: "#1F1F1F", fontSize: 15, fontWeight: "600", letterSpacing: 0.25 },
  secureRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, marginTop: 10 },
  secureText: { color: "#8A9A7E", fontSize: 11.5 },
});
