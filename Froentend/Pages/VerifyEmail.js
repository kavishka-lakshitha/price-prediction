// Pages/VerifyEmail.js — enter the 6-digit code sent to the user's email.
// Opened after email/password sign-up, and when an unverified account tries to sign in.
// Params: { role: "farmer" | "buyer", email, devCode?, message? }
import React, { useEffect, useRef, useState } from "react";
import { View, TouchableOpacity, ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StatusBar } from "react-native";
import { Text, TextInput, Alert } from "../i18n/autoTranslate"; // shows the text in Sinhala when Sinhala is selected
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FARMER_URL } from "../config";
import { useAuth, homeParams } from "../context/AuthContext";

const THEME = {
  farmer: { primary: "#2E7D32", pale: "#F1F8F0", home: "FarmerHome", signIn: "SignInFarmer" },
  buyer:  { primary: "#C2410C", pale: "#FFF9F3", home: "Buyerhome",  signIn: "SignInBuyer" },
};
const RESEND_SECONDS = 60;

async function post(path, body) {
  const res = await fetch(`${FARMER_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "ngrok-skip-browser-warning": "true" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok && data.success, data };
}

export default function VerifyEmail({ navigation, route }) {
  const { role = "farmer", email = "", message } = route?.params || {};
  const t = THEME[role] || THEME.farmer;
  const auth = useAuth();
  const insets = useSafeAreaInsets();
  const inputRef = useRef(null);

  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState(route?.params?.devCode || "");
  const [error, setError] = useState("");
  const [info, setInfo] = useState(message || `We sent a 6-digit code to ${email}.`);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(RESEND_SECONDS);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  async function verify(value = code) {
    if (!/^\d{6}$/.test(value)) { setError("Enter the 6-digit code from your email."); return; }
    setError(""); setLoading(true);
    try {
      const { ok, data } = await post("/api/auth/verify-email", { role, email, code: value });
      if (!ok) {
        if (data.code === "ALREADY_VERIFIED") {
          Alert.alert("Already verified", "Your email is already verified. Please sign in.");
          navigation.replace(t.signIn);
          return;
        }
        setError(data.error || "Could not verify. Please try again.");
        return;
      }
      await auth.signIn(role, data.token, data.user);
      navigation.reset({ index: 0, routes: [{ name: t.home, params: homeParams(role, data.token, data.user) }] });
      Alert.alert("Email verified ✅", "Welcome to FreshLanka!");
    } catch {
      setError("Cannot connect to the server. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  async function resend() {
    if (cooldown > 0 || resending) return;
    setResending(true); setError("");
    try {
      const { ok, data } = await post("/api/auth/resend-verification", { role, email });
      if (!ok) { setError(data.error || "Could not send a new code."); return; }
      setInfo(data.message || "A new code has been sent.");
      setDevCode(data.devCode || "");
      setCode("");
      setCooldown(RESEND_SECONDS);
      inputRef.current?.focus();
    } catch {
      setError("Cannot connect to the server. Check your connection and try again.");
    } finally {
      setResending(false);
    }
  }

  const onChange = (v) => {
    const digits = v.replace(/\D/g, "").slice(0, 6);
    setCode(digits);
    if (error) setError("");
    if (digits.length === 6) verify(digits); // submit automatically on the 6th digit
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.pale }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <StatusBar barStyle="dark-content" />
      <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 22, paddingTop: insets.top + 16 }} keyboardShouldPersistTaps="handled">
        <TouchableOpacity accessibilityLabel="Back" onPress={() => navigation.navigate(t.signIn)} style={{ width: 40, height: 40, justifyContent: "center" }}>
          <Ionicons name="arrow-back" size={22} color="#33402B" />
        </TouchableOpacity>

        <View style={{ alignItems: "center", marginTop: 18, marginBottom: 22 }}>
          <View style={{ width: 76, height: 76, borderRadius: 38, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", elevation: 3 }}>
            <Ionicons name="mail-open-outline" size={36} color={t.primary} />
          </View>
          <Text style={{ fontSize: 24, fontWeight: "800", color: "#1F2A18", marginTop: 16 }}>Verify your email</Text>
          <Text style={{ fontSize: 14, color: "#5B6B50", textAlign: "center", marginTop: 8, lineHeight: 20 }}>{info}</Text>
          <Text style={{ fontSize: 14, color: t.primary, fontWeight: "700", marginTop: 4 }}>{email}</Text>
        </View>

        <View style={{ backgroundColor: "#fff", borderRadius: 16, padding: 18, elevation: 2 }}>
          <Text style={{ fontSize: 13, fontWeight: "700", color: "#33402B", marginBottom: 8 }}>Verification code</Text>
          <TextInput
            ref={inputRef}
            testID="verify-code"
            value={code}
            onChangeText={onChange}
            keyboardType="number-pad"
            maxLength={6}
            autoFocus
            textContentType="oneTimeCode"
            autoComplete="sms-otp"
            placeholder="••••••"
            placeholderTextColor="#B5C2A9"
            style={{
              fontSize: 30, letterSpacing: 12, textAlign: "center", fontWeight: "800", color: "#1F2A18",
              borderWidth: 1.5, borderColor: error ? "#D32F2F" : "#DCE5D3", borderRadius: 12, paddingVertical: 12,
            }}
          />

          {devCode ? (
            <View style={{ flexDirection: "row", gap: 6, backgroundColor: "#FFF8E1", borderRadius: 10, padding: 10, marginTop: 12 }}>
              <Ionicons name="construct-outline" size={16} color="#8D6E00" />
              <Text style={{ flex: 1, color: "#6D5500", fontSize: 12.5 }}>
                Email is not set up on the server yet, so here is your code (development only): <Text style={{ fontWeight: "800" }}>{devCode}</Text>
              </Text>
            </View>
          ) : null}

          {error ? (
            <View style={{ flexDirection: "row", gap: 6, backgroundColor: "#FDECEA", borderRadius: 10, padding: 10, marginTop: 12 }}>
              <Ionicons name="alert-circle" size={16} color="#D32F2F" />
              <Text style={{ flex: 1, color: "#B3261E", fontSize: 12.5, fontWeight: "600" }}>{error}</Text>
            </View>
          ) : null}

          <TouchableOpacity
            onPress={() => verify()}
            disabled={loading}
            activeOpacity={0.86}
            style={{ backgroundColor: t.primary, borderRadius: 12, paddingVertical: 15, alignItems: "center", marginTop: 16, opacity: loading ? 0.7 : 1 }}
          >
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={{ color: "#fff", fontSize: 16, fontWeight: "700" }}>Verify Email</Text>}
          </TouchableOpacity>

          <TouchableOpacity onPress={resend} disabled={cooldown > 0 || resending} style={{ alignItems: "center", paddingTop: 16 }}>
            {resending ? <ActivityIndicator color={t.primary} /> : (
              <Text style={{ color: cooldown > 0 ? "#9AA88F" : t.primary, fontWeight: "700", fontSize: 13.5 }}>
                {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        <Text style={{ textAlign: "center", color: "#7A8A6E", fontSize: 12.5, marginTop: 18, lineHeight: 18 }}>
          Can't find it? Check your Spam folder. The code expires in 15 minutes.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
