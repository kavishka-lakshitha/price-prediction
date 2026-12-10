// ForgotPassword.js
// Two-step password reset: request a 6-digit code, then set a new password.

import React, { useContext, useState } from "react";
import { View, TouchableOpacity, ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator, StatusBar } from "react-native";
import { Text, TextInput, Alert } from "../i18n/autoTranslate"; // shows the text in Sinhala when Sinhala is selected
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ConfigContext } from "../ConfigContext";

const ROLE_THEME = {
  farmer: {
    label: "Farmer account",
    primary: "#2E7D32",
    dark: "#205C2B",
    pale: "#F1F8F0",
    overlay: ["rgba(5,20,8,0.68)", "rgba(5,20,8,0.34)"],
    signIn: "SignInFarmer",
  },
  buyer: {
    label: "Buyer account",
    primary: "#C2410C",
    dark: "#7C2D12",
    pale: "#FFF1E8",
    overlay: ["rgba(59,20,6,0.68)", "rgba(59,20,6,0.34)"],
    signIn: "SignInBuyer",
  },
};

export default function ForgotPassword({ navigation, route }) {
  const { baseUrl } = useContext(ConfigContext);
  const insets = useSafeAreaInsets();

  const role = route?.params?.role === "buyer" ? "buyer" : "farmer";
  const theme = ROLE_THEME[role];

  const [step, setStep] = useState(1);
  const [email, setEmail] = useState(route?.params?.email || "");
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);

  async function sendCode() {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      Alert.alert("Check your email", "Enter a valid email address.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${baseUrl}/api/auth/forgot-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "ngrok-skip-browser-warning": "true",
        },
        body: JSON.stringify({ email: email.trim().toLowerCase(), role }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        Alert.alert("Could not send code", data.error || "Please try again.");
        return;
      }

      setDevCode(data.devCode || "");
      setStep(2);

      if (!data.devCode) {
        Alert.alert("Check your email", "A 6-digit reset code has been sent to your email.");
      }
    } catch (err) {
      console.error("Forgot password error:", err);
      Alert.alert("Connection Problem", "Cannot connect to the server. Check your connection.");
    } finally {
      setLoading(false);
    }
  }

  async function resetPassword() {
    if (!/^\d{6}$/.test(code.trim())) {
      Alert.alert("Check the code", "Enter the 6-digit reset code.");
      return;
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      Alert.alert("Weak password", "Use at least 8 characters with letters and numbers.");
      return;
    }
    if (password !== confirm) {
      Alert.alert("Passwords do not match", "Please re-enter the same password.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${baseUrl}/api/auth/reset-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "ngrok-skip-browser-warning": "true",
        },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          role,
          code: code.trim(),
          newPassword: password,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        Alert.alert("Reset Failed", data.error || "Please check the code and try again.");
        return;
      }

      Alert.alert("Password Updated", "You can now sign in with your new password.", [
        {
          text: "Go to Sign In",
          onPress: () =>
            navigation.reset({
              index: 0,
              routes: [{ name: theme.signIn }],
            }),
        },
      ]);
    } catch (err) {
      console.error("Reset password error:", err);
      Alert.alert("Connection Problem", "Cannot connect to the server. Check your connection.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: "#FFFDFB" }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <StatusBar barStyle="light-content" />

      <ScrollView
        contentContainerStyle={{ flexGrow: 1, paddingBottom: 32 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <LinearGradient
          colors={theme.overlay}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            paddingTop: insets.top + 10,
            paddingHorizontal: 18,
            paddingBottom: 28,
            borderBottomLeftRadius: 28,
            borderBottomRightRadius: 28,
          }}
        >
          <TouchableOpacity accessibilityLabel="Back"
            onPress={() => navigation.goBack()}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={{
              width: 38,
              height: 38,
              borderRadius: 19,
              backgroundColor: "rgba(255,255,255,0.14)",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.24)",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name="arrow-back" size={20} color="#fff" />
          </TouchableOpacity>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 9, marginTop: 22 }}>
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 13,
                backgroundColor: "rgba(255,255,255,0.16)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="key-outline" size={20} color="#fff" />
            </View>
            <View>
              <Text style={{ color: "rgba(255,255,255,0.76)", fontSize: 11, fontWeight: "700", letterSpacing: 0.8 }}>
                {theme.label.toUpperCase()}
              </Text>
              <Text style={{ color: "#fff", fontSize: 24, fontWeight: "800", marginTop: 1 }}>
                Reset your password
              </Text>
            </View>
          </View>

          <Text style={{ color: "rgba(255,255,255,0.82)", fontSize: 12.5, lineHeight: 18, marginTop: 10, maxWidth: 320 }}>
            {step === 1
              ? "Enter the email linked to your account and we'll create a secure reset code."
              : "Enter the 6-digit code and choose a new password for your account."}
          </Text>
        </LinearGradient>

        <View style={{ paddingHorizontal: 20, paddingTop: 22 }}>
          <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 22 }}>
            <StepDot active done={step > 1} number="1" label="Email" theme={theme} />
            <View style={{ flex: 1, height: 1, backgroundColor: step > 1 ? theme.primary : "#E8E0D8", marginHorizontal: 8 }} />
            <StepDot active={step === 2} number="2" label="New password" theme={theme} />
          </View>

          <Text style={{ fontSize: 12.5, fontWeight: "600", color: "#6b7a5e", marginBottom: 6 }}>
            {role === "buyer" ? "Business Email" : "Email Address"}
          </Text>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              borderWidth: 1.5,
              borderColor: "#E4EAE0",
              borderRadius: 11,
              paddingHorizontal: 12,
              backgroundColor: step === 2 ? "#F7F7F4" : "#fff",
            }}
          >
            <Ionicons name="mail-outline" size={17} color="#A36B4C" />
            <TextInput
              style={{
                flex: 1,
                fontSize: 15,
                color: "#1a2410",
                paddingVertical: Platform.OS === "ios" ? 13 : 11,
                marginLeft: 8,
              }}
              value={email}
              onChangeText={setEmail}
              editable={step === 1}
              placeholder="yourname@gmail.com"
              placeholderTextColor="#a0b090"
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>

          {step === 2 && (
            <>
              {devCode ? (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                    backgroundColor: theme.pale,
                    borderRadius: 10,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    marginTop: 14,
                  }}
                >
                  <Ionicons name="information-circle-outline" size={17} color={theme.primary} />
                  <Text style={{ flex: 1, fontSize: 12, color: theme.dark, lineHeight: 17 }}>
                    Development mode reset code:{" "}
                    <Text style={{ fontWeight: "800", letterSpacing: 1 }}>{devCode}</Text>
                  </Text>
                </View>
              ) : null}

              <Text style={{ fontSize: 12.5, fontWeight: "600", color: "#6b7a5e", marginTop: 16, marginBottom: 6 }}>
                6-digit reset code
              </Text>
              <TextInput
                style={{
                  borderWidth: 1.5,
                  borderColor: "#E4EAE0",
                  borderRadius: 11,
                  paddingHorizontal: 14,
                  paddingVertical: Platform.OS === "ios" ? 13 : 11,
                  fontSize: 19,
                  fontWeight: "700",
                  letterSpacing: 7,
                  color: "#1a2410",
                  backgroundColor: "#fff",
                }}
                value={code}
                onChangeText={(v) => setCode(v.replace(/\D/g, "").slice(0, 6))}
                placeholder="000000"
                placeholderTextColor="#C3C9BE"
                keyboardType="number-pad"
                maxLength={6}
              />

              <Text style={{ fontSize: 12.5, fontWeight: "600", color: "#6b7a5e", marginTop: 16, marginBottom: 6 }}>
                New password
              </Text>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  borderWidth: 1.5,
                  borderColor: "#E4EAE0",
                  borderRadius: 11,
                  paddingHorizontal: 12,
                  backgroundColor: "#fff",
                }}
              >
                <Ionicons name="lock-closed-outline" size={17} color="#A36B4C" />
                <TextInput
                  style={{ flex: 1, fontSize: 15, color: "#1a2410", paddingVertical: Platform.OS === "ios" ? 13 : 11, marginLeft: 8 }}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPass}
                  autoCapitalize="none"
                  placeholder="Min. 8 characters (letters & numbers)"
                  placeholderTextColor="#a0b090"
                />
                <TouchableOpacity onPress={() => setShowPass((s) => !s)}>
                  <Ionicons name={showPass ? "eye-off-outline" : "eye-outline"} size={20} color="#A36B4C" />
                </TouchableOpacity>
              </View>

              <Text style={{ fontSize: 12.5, fontWeight: "600", color: "#6b7a5e", marginTop: 16, marginBottom: 6 }}>
                Confirm new password
              </Text>
              <TextInput
                style={{
                  borderWidth: 1.5,
                  borderColor: "#E4EAE0",
                  borderRadius: 11,
                  paddingHorizontal: 14,
                  paddingVertical: Platform.OS === "ios" ? 13 : 11,
                  fontSize: 15,
                  color: "#1a2410",
                  backgroundColor: "#fff",
                }}
                value={confirm}
                onChangeText={setConfirm}
                secureTextEntry={!showPass}
                autoCapitalize="none"
                placeholder="Re-enter new password"
                placeholderTextColor="#a0b090"
              />
            </>
          )}

          <TouchableOpacity
            style={{
              backgroundColor: theme.primary,
              borderRadius: 12,
              paddingVertical: 15,
              alignItems: "center",
              marginTop: 22,
              opacity: loading ? 0.7 : 1,
              shadowColor: theme.dark,
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.24,
              shadowRadius: 10,
              elevation: 5,
            }}
            onPress={step === 1 ? sendCode : resetPassword}
            disabled={loading}
            activeOpacity={0.86}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={{ color: "#fff", fontSize: 16, fontWeight: "700" }}>
                {step === 1 ? "Send Reset Code" : "Update Password"}
              </Text>
            )}
          </TouchableOpacity>

          {step === 2 && (
            <View style={{ flexDirection: "row", justifyContent: "center", gap: 4, marginTop: 14 }}>
              <Text style={{ fontSize: 12.5, color: "#6b7a5e" }}>Didn't get the code?</Text>
              <TouchableOpacity onPress={sendCode} disabled={loading}>
                <Text style={{ fontSize: 12.5, color: theme.primary, fontWeight: "700" }}>Send again</Text>
              </TouchableOpacity>
            </View>
          )}

          <TouchableOpacity accessibilityLabel="Back"
            onPress={() => navigation.goBack()}
            style={{ alignItems: "center", paddingVertical: 20 }}
          >
            <Text style={{ fontSize: 13, color: "#8A9A7E", fontWeight: "600" }}>Back to Sign In</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function StepDot({ active, done, number, label, theme }) {
  const filled = active || done;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <View
        style={{
          width: 22,
          height: 22,
          borderRadius: 11,
          backgroundColor: filled ? theme.primary : "#F1EFEA",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {done ? (
          <Ionicons name="checkmark" size={13} color="#fff" />
        ) : (
          <Text style={{ fontSize: 10.5, fontWeight: "800", color: filled ? "#fff" : "#8A9A7E" }}>
            {number}
          </Text>
        )}
      </View>
      <Text style={{ fontSize: 11.5, fontWeight: "600", color: filled ? theme.dark : "#8A9A7E" }}>
        {label}
      </Text>
    </View>
  );
}
