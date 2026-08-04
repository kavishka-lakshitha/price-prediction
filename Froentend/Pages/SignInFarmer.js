// SignIn.js
// VegLink LK — Sign In Screen (Farmer & Buyer)

import React, { useState, useContext } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ImageBackground,
  ScrollView,
  Platform,
  KeyboardAvoidingView,
  ActivityIndicator,
  Alert,
} from "react-native";
import signInStyles from "./SignInFarmerStyle";
import { ConfigContext } from "../ConfigContext";

const S = signInStyles;

// ─── Google icon SVG-style using text ────────────────────────────────────────
function GoogleIcon() {
  return (
    <View style={S.googleIconWrap}>
      <Text style={S.googleIconText}>G</Text>
    </View>
  );
}

// ─── Divider ─────────────────────────────────────────────────────────────────
function OrDivider() {
  return (
    <View style={S.orRow}>
      <View style={S.orLine} />
      <Text style={S.orText}>or continue with</Text>
      <View style={S.orLine} />
    </View>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN SCREEN
// ═══════════════════════════════════════════════════════════════════════════
export default function SignIn({ navigation }) {

  const { baseUrl } = useContext(ConfigContext);
  const [type,     setType]     = useState("farmer");   // "farmer" | "buyer"
  const [email,    setEmail]    = useState("");
  const [password, setPass]     = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading,  setLoading]  = useState(false);
  const [emailFocused, setEmailFocused]   = useState(false);
  const [passFocused,  setPassFocused]    = useState(false);

  const isFarmer = type === "farmer";

  // Handle sign-in with backend
  async function handleSignIn() {
    if (!email.trim() || !password) {
      Alert.alert("Error", "Please enter both email and password");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${baseUrl}/login/${type}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (data.success) {
        Alert.alert(
          "✅ Welcome Back!",
          `Hello ${data.user.first_name}! You are now signed in as a ${type}.`,
          [
            {
              text: "Continue",
              onPress: () => navigation?.navigate?.("FarmerHome"),
            },
          ]
        );
      } else {
        Alert.alert("❌ Sign In Failed", data.error || "Invalid email or password");
      }
    } catch (err) {
      console.error("Sign in error:", err);
      Alert.alert("Error", "Cannot connect to server. Check your connection.");
    } finally {
      setLoading(false);
    }
  }

  function handleGoogle() {
    // Integrate with Google Sign-In SDK here
    navigation?.navigate?.("Home");
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: "#f7f9f4" }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >

        {/* ── TOP IMAGE ── */}
        <ImageBackground
          source={require("../assets/Images/OpenpageImage.png")}
          style={S.topImage}
        >
          {/* Overlay for readability */}
          <View style={S.imageOverlay} />

          <View style={S.imageContent}>
            {/* Logo badge */}
            <View style={S.logoBadge}>
              <Text style={S.logoLeaf}>🌿</Text>
            </View>
            <Text style={S.title}>Welcome Back</Text>
            <Text style={S.subtitle}>Fresh Lanka</Text>
            <Text style={S.tagline}>Sign in to your account</Text>
          </View>
        </ImageBackground>

        {/* ── FORM CARD ── */}
        <View style={S.formCard}>


          {/* ── Welcome message ── */}
          <Text style={[S.welcomeText, !isFarmer && S.welcomeTextGold]}>
            {isFarmer
              ? "Sign in as a Farmer 🌾"
              : "Sign in as a Buyer 🛒"}
          </Text>
          <Text style={S.welcomeSub}>
            {isFarmer
              ? "Manage your listings, orders and earnings."
              : "Browse surplus deals and manage your orders."}
          </Text>

          {/* ── Email field ── */}
          <View style={S.formGroup}>
            <Text style={S.label}>Email Address</Text>
            <View style={[S.inputWrapper, emailFocused && S.inputWrapperFocused, emailFocused && !isFarmer && S.inputWrapperFocusedGold]}>
              <Text style={S.inputIcon}>✉️</Text>
              <TextInput
                style={S.input}
                placeholder={isFarmer ? "yourname@gmail.com" : "info@business.lk"}
                placeholderTextColor="#a0b090"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                onFocus={() => setEmailFocused(true)}
                onBlur={() => setEmailFocused(false)}
              />
            </View>
          </View>

          {/* ── Password field ── */}
          <View style={S.formGroup}>
            <View style={S.labelRow}>
              <Text style={S.label}>Password</Text>
              <TouchableOpacity onPress={() => navigation?.navigate?.("ForgotPassword")}>
                <Text style={[S.forgotText, !isFarmer && S.forgotTextGold]}>
                  Forgot Password?
                </Text>
              </TouchableOpacity>
            </View>
            <View style={[S.inputWrapper, passFocused && S.inputWrapperFocused, passFocused && !isFarmer && S.inputWrapperFocusedGold]}>
              <Text style={S.inputIcon}>🔒</Text>
              <TextInput
                style={S.input}
                placeholder="Enter your password"
                placeholderTextColor="#a0b090"
                value={password}
                onChangeText={setPass}
                secureTextEntry={!showPass}
                autoCapitalize="none"
                onFocus={() => setPassFocused(true)}
                onBlur={() => setPassFocused(false)}
              />
              <TouchableOpacity onPress={() => setShowPass(!showPass)} style={S.eyeBtn}>
                <Text style={S.eyeIcon}>{showPass ? "🙈" : "👁️"}</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* ── Sign In button ── */}
          <TouchableOpacity
            style={[S.btnPrimary, !isFarmer && S.btnGold, loading && S.btnLoading]}
            onPress={handleSignIn}
            activeOpacity={0.88}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={isFarmer ? "#ffffff" : "#1a2410"} />
            ) : (
              <Text style={[S.btnPrimaryText, !isFarmer && { color: "#1a2410" }]}>
                {isFarmer ? "Sign In as Farmer" : "Sign In as Buyer"}
              </Text>
            )}
          </TouchableOpacity>

          {/* ── OR divider ── */}
          <OrDivider />

          {/* ── Google Sign In ── */}
          <TouchableOpacity
            style={S.googleBtn}
            onPress={handleGoogle}
            activeOpacity={0.88}
          >
            <GoogleIcon />
            <Text style={S.googleBtnText}>Continue with Google</Text>
          </TouchableOpacity>

          {/* ── Info strip ── */}
          <View style={[S.infoStrip, !isFarmer && S.infoStripGold]}>
            <Text style={S.infoStripIcon}>{isFarmer ? "🌿" : "🛒"}</Text>
            <Text style={[S.infoStripText, !isFarmer && S.infoStripTextGold]}>
              {isFarmer
                ? "Your farm data and listings are safe and encrypted."
                : "Your business account is protected and verified."}
            </Text>
          </View>

          {/* ── Register link ── */}
          <TouchableOpacity
            style={S.registerLink}
            onPress={() => navigation?.navigate?.("SignUp")}
          >
            <Text style={S.registerLinkText}>
              Don't have an account?{"  "}
              <Text style={[S.registerLinkBold, !isFarmer && { color: "#b07d00" }]}>
                Register Now
              </Text>
            </Text>
          </TouchableOpacity>

          <View style={{ height: 32 }} />
        </View>

      </ScrollView>
    </KeyboardAvoidingView>
  );
}