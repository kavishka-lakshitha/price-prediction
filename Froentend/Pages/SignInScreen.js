// Pages/SignInScreen.js
// Shared, role-aware sign-in screen for farmers and buyers.

import React, { useState, useContext } from "react";
import { View, TouchableOpacity, ImageBackground, ScrollView, Platform, KeyboardAvoidingView, ActivityIndicator, StatusBar } from "react-native";
import { Text, TextInput, Alert } from "../i18n/autoTranslate"; // shows the text in Sinhala when Sinhala is selected
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ConfigContext } from "../ConfigContext";
import { useAuth, homeParams } from "../context/AuthContext";
import { is } from "../utils/validation";
import GoogleSignInButton from "../components/GoogleSignInButton";

const ROLE_CONFIG = {
  farmer: {
    endpoint: "/api/auth/login/farmer",
    nextScreen: "FarmerHome",
    accountLabel: "farmer",
    emailPlaceholder: "you@farm.lk",
    emailLabel: "Email Address",
    badge: "FARMER ACCESS",
    heading: "Welcome back",
    subheading: "Sign in to manage your farm, listings and orders.",
    cardTitle: "Farmer Sign In",
    cardSubtitle: "Your harvest dashboard is ready when you are.",
    buttonLabel: "Sign In as Farmer",
    icon: "leaf-outline",
    image: require("../assets/Images/FarmerSignin.jpg"),
    primary: "#2E7D32",
    primaryDark: "#205C2B",
    pale: "#F1F8F0",
    focusBg: "#F5FBF3",
    overlay: ["rgba(5,20,8,0.58)", "rgba(5,20,8,0.08)", "rgba(5,20,8,0.9)"],
  },
  buyer: {
    endpoint: "/api/auth/login/buyer",
    nextScreen: "Buyerhome",
    accountLabel: "buyer",
    emailPlaceholder: "info@yourbusiness.lk",
    emailLabel: "Business Email",
    badge: "BUYER ACCESS",
    heading: "Welcome back",
    subheading: "Sign in to discover fresh produce from local farms.",
    cardTitle: "Buyer Sign In",
    cardSubtitle: "Source quality vegetables at fair, transparent prices.",
    buttonLabel: "Sign In as Buyer",
    icon: "basket-outline",
    image: require("../assets/Images/BuyerSignin.jpg"),
    primary: "#C2410C",
    primaryDark: "#7C2D12",
    pale: "#FFF9F3",
    focusBg: "#FFFBF7",
    overlay: ["rgba(59,20,6,0.58)", "rgba(59,20,6,0.08)", "rgba(59,20,6,0.9)"],
  },
};

export default function SignInScreen({ navigation, role = "farmer" }) {
  const cfg = ROLE_CONFIG[role] || ROLE_CONFIG.farmer;
  const { baseUrl } = useContext(ConfigContext);
  const auth = useAuth();
  const [formError, setFormError] = useState("");
  const insets = useSafeAreaInsets();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [emailFocused, setEmailFocused] = useState(false);
  const [passFocused, setPassFocused] = useState(false);

  const canSubmit = email.trim().length > 0 && password.length > 0;

  async function handleSignIn() {
    if (!canSubmit) {
      setFormError("Please enter both your email and password.");
      return;
    }
    if (!is.email(email)) {
      setFormError("Enter a valid email address, e.g. name@example.com.");
      return;
    }
    setFormError("");

    setLoading(true);
    try {
      const response = await fetch(`${baseUrl}${cfg.endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "ngrok-skip-browser-warning": "true",
        },
        body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
      });

      const data = await response.json().catch(() => ({}));

      if (data.code === "EMAIL_NOT_VERIFIED") {
        // Account exists but the email was never confirmed → enter the code
        navigation.navigate("VerifyEmail", { role, email: data.email || email.trim().toLowerCase(), devCode: data.devCode, message: data.error });
        return;
      }
      if (!response.ok || !data.success) {
        setFormError(data.error || "Incorrect email or password.");
        return;
      }

      const u = data.user || {};
      await auth.signIn(role, data.token, u); // remembered until sign-out or expiry
      const params = homeParams(role, data.token, u);

      navigation.reset({
        index: 0,
        routes: [{ name: cfg.nextScreen, params }],
      });
    } catch (err) {
      console.error(`${role} sign in error:`, err);
      setFormError("Cannot connect to the server. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: cfg.pale }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1, paddingBottom: 28 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        <ImageBackground
          source={cfg.image}
          style={{ height: 300, justifyContent: "space-between", overflow: "hidden" }}
          resizeMode="cover"
        >
          <LinearGradient
            pointerEvents="none"
            colors={cfg.overlay}
            locations={[0, 0.32, 1]}
            style={{ ...StyleSheetAbsoluteFill }}
          />

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingTop: insets.top + 10,
              paddingHorizontal: 18,
            }}
          >
            <TouchableOpacity accessibilityLabel="Back"
              onPress={() => navigation.goBack()}
              activeOpacity={0.8}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={{
                width: 38,
                height: 38,
                borderRadius: 19,
                backgroundColor: "rgba(0,0,0,0.28)",
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.32)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="arrow-back" size={20} color="#fff" />
            </TouchableOpacity>

            <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
              <Ionicons name="leaf" size={14} color={role === "farmer" ? "#C8E6C9" : "#FED7AA"} />
              <Text
                style={{
                  fontSize: 14.5,
                  fontWeight: "800",
                  color: "#fff",
                  letterSpacing: -0.2,
                  textShadowColor: "rgba(0,0,0,0.45)",
                  textShadowOffset: { width: 0, height: 1 },
                  textShadowRadius: 4,
                }}
              >
                Fresh
                <Text style={{ color: role === "farmer" ? "#C8E6C9" : "#FED7AA" }}>Lanka</Text>
              </Text>
            </View>

            <View style={{ width: 38, height: 38 }} />
          </View>

          <View style={{ paddingHorizontal: 22, paddingBottom: 40 }}>
            <View
              style={{
                alignSelf: "flex-start",
                backgroundColor:
                  role === "farmer" ? "rgba(255,255,255,0.16)" : "rgba(124,45,18,0.28)",
                borderWidth: 1,
                borderColor:
                  role === "farmer" ? "rgba(255,255,255,0.34)" : "rgba(254,215,170,0.7)",
                borderRadius: 6,
                paddingHorizontal: 9,
                paddingVertical: 4,
                marginBottom: 8,
              }}
            >
              <Text
                style={{
                  fontSize: 9.5,
                  fontWeight: "700",
                  color: role === "farmer" ? "#E8F5E9" : "#FFEDD5",
                  letterSpacing: 0.9,
                }}
              >
                {cfg.badge}
              </Text>
            </View>
            <Text
              style={{
                fontSize: 29,
                fontWeight: "800",
                color: "#fff",
                lineHeight: 35,
                letterSpacing: -0.6,
                textShadowColor: "rgba(0,0,0,0.38)",
                textShadowOffset: { width: 0, height: 2 },
                textShadowRadius: 7,
              }}
            >
              {cfg.heading}
            </Text>
            <Text
              style={{
                fontSize: 12.5,
                color: "rgba(255,255,255,0.9)",
                lineHeight: 18,
                marginTop: 5,
                maxWidth: 310,
                textShadowColor: "rgba(0,0,0,0.3)",
                textShadowOffset: { width: 0, height: 1 },
                textShadowRadius: 4,
              }}
            >
              {cfg.subheading}
            </Text>
          </View>
        </ImageBackground>

        <View
          style={{
            backgroundColor: "#fff",
            borderTopLeftRadius: 26,
            borderTopRightRadius: 26,
            marginTop: -24,
            paddingHorizontal: 20,
            paddingTop: 24,
            paddingBottom: 10,
          }}
        >
          <View style={{ alignItems: "center", marginBottom: 20 }}>
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 14,
                backgroundColor: cfg.pale,
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 10,
              }}
            >
              <Ionicons name={cfg.icon} size={22} color={cfg.primary} />
            </View>
            <Text style={{ fontSize: 21, fontWeight: "800", color: "#1a2410", letterSpacing: -0.3 }}>
              {cfg.cardTitle}
            </Text>
            <Text
              style={{
                fontSize: 12.5,
                color: "#6b7a5e",
                textAlign: "center",
                marginTop: 4,
                maxWidth: 280,
                lineHeight: 18,
              }}
            >
              {cfg.cardSubtitle}
            </Text>
          </View>

          <Text style={{ fontSize: 12.5, fontWeight: "600", color: "#6b7a5e", marginBottom: 6 }}>
            {cfg.emailLabel}
          </Text>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              borderWidth: 1.5,
              borderColor: emailFocused ? cfg.primary : "#E4EAE0",
              backgroundColor: emailFocused ? cfg.focusBg : "#fff",
              borderRadius: 11,
              paddingHorizontal: 12,
              marginBottom: 14,
            }}
          >
            <Ionicons name="mail-outline" size={17} color={emailFocused ? cfg.primary : "#A36B4C"} />
            <TextInput
              style={{
                flex: 1,
                fontSize: 15,
                color: "#1a2410",
                paddingVertical: Platform.OS === "ios" ? 13 : 11,
                marginLeft: 8,
              }}
              placeholder={cfg.emailPlaceholder}
              placeholderTextColor="#a0b090"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
              onFocus={() => setEmailFocused(true)}
              onBlur={() => setEmailFocused(false)}
            />
          </View>

          <Text style={{ fontSize: 12.5, fontWeight: "600", color: "#6b7a5e", marginBottom: 6 }}>
            Password
          </Text>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              borderWidth: 1.5,
              borderColor: passFocused ? cfg.primary : "#E4EAE0",
              backgroundColor: passFocused ? cfg.focusBg : "#fff",
              borderRadius: 11,
              paddingHorizontal: 12,
            }}
          >
            <Ionicons name="lock-closed-outline" size={17} color={passFocused ? cfg.primary : "#A36B4C"} />
            <TextInput
              style={{
                flex: 1,
                fontSize: 15,
                color: "#1a2410",
                paddingVertical: Platform.OS === "ios" ? 13 : 11,
                marginLeft: 8,
              }}
              placeholder="Enter your password"
              placeholderTextColor="#a0b090"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPass}
              autoCapitalize="none"
              onFocus={() => setPassFocused(true)}
              onBlur={() => setPassFocused(false)}
              onSubmitEditing={handleSignIn}
            />
            <TouchableOpacity
              onPress={() => setShowPass((s) => !s)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons
                name={showPass ? "eye-off-outline" : "eye-outline"}
                size={20}
                color="#A36B4C"
              />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={{ alignSelf: "flex-end", paddingVertical: 12 }}
            onPress={() =>
              navigation.navigate("ForgotPassword", { role, email, accent: cfg.primary })
            }
          >
            <Text style={{ color: cfg.primary, fontSize: 12.5, fontWeight: "700" }}>
              Forgot password?
            </Text>
          </TouchableOpacity>

          {formError ? (
            <View testID="signin-error" style={{ flexDirection: "row", gap: 6, alignItems: "flex-start", backgroundColor: "#FDECEA", borderRadius: 10, padding: 10, marginBottom: 12 }}>
              <Ionicons name="alert-circle" size={16} color="#D32F2F" style={{ marginTop: 1 }} />
              <Text style={{ flex: 1, color: "#B3261E", fontSize: 12.5, fontWeight: "600" }}>{formError}</Text>
            </View>
          ) : null}

          <TouchableOpacity
            style={{
              backgroundColor: cfg.primary,
              borderRadius: 12,
              paddingVertical: 15,
              alignItems: "center",
              opacity: loading ? 0.7 : 1,
              shadowColor: cfg.primaryDark,
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.26,
              shadowRadius: 10,
              elevation: 5,
            }}
            onPress={handleSignIn}
            disabled={loading}
            activeOpacity={0.86}
          >
            {loading ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={{ color: "#fff", fontSize: 16, fontWeight: "700", letterSpacing: 0.2 }}>
                {cfg.buttonLabel}
              </Text>
            )}
          </TouchableOpacity>

          <GoogleSignInButton navigation={navigation} role={role} />

          <TouchableOpacity
            style={{ alignItems: "center", paddingVertical: 20 }}
            onPress={() => navigation.navigate("SignUp")}
          >
            <Text style={{ color: "#6b7a5e", fontSize: 13.5 }}>
              Don't have an account?{" "}
              <Text style={{ color: cfg.primary, fontWeight: "800" }}>
                Create one
              </Text>
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={{ alignItems: "center", paddingTop: 14, paddingBottom: 24 }}
          onPress={() => navigation.navigate("OpenPage")}
        >
          <Text style={{ color: "#8A9A7E", fontSize: 13, fontWeight: "600" }}>
            Back to home
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const StyleSheetAbsoluteFill = {
  position: "absolute",
  left: 0,
  right: 0,
  top: 0,
  bottom: 0,
};
