// SignInFarmerUpdated.js
// Fresh Lanka — Farmer Sign In Screen (updated to match buyer style and include Google)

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
import { ConfigContext } from "../ConfigContext";
import AsyncStorage from "@react-native-async-storage/async-storage";

export default function SignInFarmerUpdated({ navigation }) {
  const { baseUrl } = useContext(ConfigContext);
  const [email, setEmail] = useState("");
  const [password, setPass] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [emailFocused, setEmailFocused] = useState(false);
  const [passFocused, setPassFocused] = useState(false);

  // Handle farmer sign-in
  async function handleSignIn() {
    if (!email.trim() || !password) {
      Alert.alert("Error", "Please enter both email and password");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${baseUrl}/api/auth/login/farmer`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "ngrok-skip-browser-warning": "true" },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

     // UPDATED CODE ✅
if (data.success) {
  const u = data.user || {};
  try {
    await AsyncStorage.setItem("userToken", data.token);
    await AsyncStorage.setItem("farmerId", String(u.id));
  } catch {}
  Alert.alert(
    "✅ Welcome Back!",
    `Hello ${u.first_name}! You are now signed in as a farmer.`,
    [
      {
        text: "Continue to Home",
        onPress: () => navigation?.navigate?.("FarmerHome", {
          firstName: u.first_name,
          lastName:  u.last_name,
          id:        u.id,
          farmName:  u.farm_name,
          district:  u.district,
          token:     data.token,
        }),
      },
    ]
  );

      } else {
        Alert.alert("❌ Sign In Failed", data.error || "Invalid email or password");
      }
    } catch (err) {
      console.error("Farmer sign in error:", err);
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
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
        {/* Header Image */}
        <ImageBackground
          source={require("../assets/Images/OpenpageImage.png")}
          style={{
            height: 280,
            justifyContent: "center",
            alignItems: "center",
            paddingTop: 60,
          }}
        >
          <Text
            style={{
              fontSize: 32,
              fontWeight: "700",
              color: "#1a2410",
              marginBottom: 8,
            }}
          >
            Welcome Back
          </Text>
          <Text style={{ fontSize: 16, color: "#6b7a5e" }}>
            Sign in to your farmer account
          </Text>
        </ImageBackground>

        {/* Sign In Form */}
        <View
          style={{
            backgroundColor: "#ffffff",
            marginHorizontal: 20,
            marginTop: -40,
            borderRadius: 16,
            padding: 24,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.1,
            shadowRadius: 8,
            elevation: 5,
          }}
        >
          {/* Title */}
          <View style={{ alignItems: "center", marginBottom: 24 }}>
            <Text
              style={{
                fontSize: 24,
                fontWeight: "700",
                color: "#1a2410",
                marginBottom: 4,
              }}
            >
              🧑‍🌾 Farmer Sign In
            </Text>
            <Text
              style={{
                fontSize: 14,
                color: "#6b7a5e",
                textAlign: "center",
              }}
            >
              Access your farmer dashboard and manage listings
            </Text>
          </View>

          {/* Email Input */}
          <View style={{ marginBottom: 16 }}>
            <Text
              style={{
                fontSize: 14,
                fontWeight: "600",
                color: "#1a2410",
                marginBottom: 6,
              }}
            >
              Email Address
            </Text>
            <TextInput
              style={{
                borderWidth: 1,
                borderColor: emailFocused ? "#4a6741" : "#d4dbc8",
                borderRadius: 8,
                paddingHorizontal: 14,
                paddingVertical: 12,
                fontSize: 16,
                color: "#1a2410",
                backgroundColor: "#f7f9f4",
              }}
              placeholder="Enter your email"
              placeholderTextColor="#a0b090"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              onFocus={() => setEmailFocused(true)}
              onBlur={() => setEmailFocused(false)}
            />
          </View>

          {/* Password Input */}
          <View style={{ marginBottom: 24 }}>
            <Text
              style={{
                fontSize: 14,
                fontWeight: "600",
                color: "#1a2410",
                marginBottom: 6,
              }}
            >
              Password
            </Text>
            <View style={{ position: "relative" }}>
              <TextInput
                style={{
                  borderWidth: 1,
                  borderColor: passFocused ? "#4a6741" : "#d4dbc8",
                  borderRadius: 8,
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                  paddingRight: 50,
                  fontSize: 16,
                  color: "#1a2410",
                  backgroundColor: "#f7f9f4",
                }}
                placeholder="Enter your password"
                placeholderTextColor="#a0b090"
                value={password}
                onChangeText={setPass}
                secureTextEntry={!showPass}
                onFocus={() => setPassFocused(true)}
                onBlur={() => setPassFocused(false)}
              />
              <TouchableOpacity
                style={{
                  position: "absolute",
                  right: 14,
                  top: 12,
                  padding: 4,
                }}
                onPress={() => setShowPass(!showPass)}
              >
                <Text
                  style={{
                    fontSize: 14,
                    color: "#6b7a5e",
                    fontWeight: "600",
                  }}
                >
                  {showPass ? "🙈" : "👁️"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Sign In Button */}
          <TouchableOpacity
            style={{
              backgroundColor: "#4a6741",
              borderRadius: 8,
              paddingVertical: 14,
              alignItems: "center",
              marginBottom: 16,
              opacity: loading ? 0.7 : 1,
            }}
            onPress={handleSignIn}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text
                style={{
                  color: "#ffffff",
                  fontSize: 16,
                  fontWeight: "700",
                }}
              >
                Sign In as Farmer
              </Text>
            )}
          </TouchableOpacity>

          {/* Forgot Password */}
          <TouchableOpacity
            style={{ alignItems: "center", marginBottom: 20 }}
            onPress={() => navigation?.navigate?.("ForgotPassword")}
          >
            <Text
              style={{
                color: "#4a6741",
                fontSize: 14,
                fontWeight: "600",
              }}
            >
              Forgot Password?
            </Text>
          </TouchableOpacity>

          {/* Divider */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              marginVertical: 16,
            }}
          >
            <View style={{ flex: 1, height: 1, backgroundColor: "#e8ede0" }} />
            <Text
              style={{ paddingHorizontal: 12, color: "#6b7a5e", fontSize: 12 }}
            >
              or
            </Text>
            <View style={{ flex: 1, height: 1, backgroundColor: "#e8ede0" }} />
          </View>

          {/* Google Sign Button */}
          <TouchableOpacity
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              borderWidth: 1,
              borderColor: "#d4dbc8",
              borderRadius: 8,
              paddingVertical: 12,
              marginBottom: 16,
            }}
            onPress={handleGoogle}
            activeOpacity={0.85}
          >
            <Text style={{ fontSize: 18, marginRight: 8 }}>G</Text>
            <Text style={{ color: "#1a2410", fontSize: 16, fontWeight: "600" }}>
              Continue with Google
            </Text>
          </TouchableOpacity>

          {/* Sign Up Link */}
          <TouchableOpacity
            style={{ alignItems: "center" }}
            onPress={() => navigation?.navigate?.("SignUp")}
          >
            <Text style={{ color: "#6b7a5e", fontSize: 14 }}>
              Don't have an account?{' '}
              <Text
                style={{ color: "#4a6741", fontWeight: "700" }}
              >
                Sign Up as Farmer
              </Text>
            </Text>
          </TouchableOpacity>
        </View>

        {/* Back to Home */}
        <TouchableOpacity
          style={{
            marginHorizontal: 20,
            marginTop: 16,
            marginBottom: 40,
            paddingVertical: 12,
            alignItems: "center",
          }}
          onPress={() => navigation?.navigate?.("OpenPage")}
        >
          <Text
            style={{ color: "#6b7a5e", fontSize: 14, fontWeight: "600" }}
          >
            ← Back to Home
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}