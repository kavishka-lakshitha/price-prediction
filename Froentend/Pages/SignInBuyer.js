// SignInBuyer.js
// Fresh Lanka — Buyer Sign In Screen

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

export default function SignInBuyer({ navigation }) {
  const { baseUrl } = useContext(ConfigContext);
  const [email, setEmail] = useState("");
  const [password, setPass] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [emailFocused, setEmailFocused] = useState(false);
  const [passFocused, setPassFocused] = useState(false);

  // Handle buyer sign-in
  async function handleSignIn() {
    if (!email.trim() || !password) {
      Alert.alert("Error", "Please enter both email and password");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${baseUrl}/api/auth/login/buyer`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "ngrok-skip-browser-warning": "true" },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (data.success) {
        try {
          await AsyncStorage.setItem("userToken", data.token);
          await AsyncStorage.setItem("buyerId", String(data.user.id));
        } catch {}
        Alert.alert(
          "✅ Welcome Back!",
          `Hello ${data.user.first_name}! You are now signed in as a buyer.`,
          [
            {
              text: "Continue to Home",
              onPress: () => navigation?.navigate?.("Buyerhome", {
                id: data.user.id,
                buyerId: data.user.id,
                token: data.token,
                firstName: data.user.first_name,
                lastName: data.user.last_name,
                district: data.user.district,
              }),
            },
          ]
        );
      } else {
        Alert.alert("❌ Sign In Failed", data.error || "Invalid email or password");
      }
    } catch (err) {
      console.error("Buyer sign in error:", err);
      Alert.alert("Error", "Cannot connect to server. Check your connection.");
    } finally {
      setLoading(false);
    }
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
          <Text style={{ fontSize: 32, fontWeight: "700", color: "#1a2410", marginBottom: 8 }}>
            Welcome Back
          </Text>
          <Text style={{ fontSize: 16, color: "#6b7a5e" }}>
            Sign in to your buyer account
          </Text>
        </ImageBackground>

        {/* Sign In Form */}
        <View style={{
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
        }}>
          {/* Title */}
          <View style={{ alignItems: "center", marginBottom: 24 }}>
            <Text style={{ fontSize: 24, fontWeight: "700", color: "#1a2410", marginBottom: 4 }}>
              🛒 Buyer Sign In
            </Text>
            <Text style={{ fontSize: 14, color: "#6b7a5e", textAlign: "center" }}>
              Access your buyer dashboard and connect with farmers
            </Text>
          </View>

          {/* Email Input */}
          <View style={{ marginBottom: 16 }}>
            <Text style={{ fontSize: 14, fontWeight: "600", color: "#1a2410", marginBottom: 6 }}>
              Business Email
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
              placeholder="Enter your business email"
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
            <Text style={{ fontSize: 14, fontWeight: "600", color: "#1a2410", marginBottom: 6 }}>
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
                <Text style={{ fontSize: 14, color: "#6b7a5e", fontWeight: "600" }}>
                  {showPass ? "🙈" : "👁️"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Sign In Button */}
          <TouchableOpacity
            style={{
              backgroundColor: "#b07d00",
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
              <Text style={{ color: "#ffffff", fontSize: 16, fontWeight: "700" }}>
                Sign In as Buyer
              </Text>
            )}
          </TouchableOpacity>

          {/* Forgot Password */}
          <TouchableOpacity
            style={{ alignItems: "center", marginBottom: 20 }}
            onPress={() => navigation?.navigate?.("ForgotPassword")}
          >
            <Text style={{ color: "#4a6741", fontSize: 14, fontWeight: "600" }}>
              Forgot Password?
            </Text>
          </TouchableOpacity>

          {/* Divider */}
          <View style={{
            flexDirection: "row",
            alignItems: "center",
            marginVertical: 16,
          }}>
            <View style={{ flex: 1, height: 1, backgroundColor: "#e8ede0" }} />
            <Text style={{ paddingHorizontal: 12, color: "#6b7a5e", fontSize: 12 }}>
              or
            </Text>
            <View style={{ flex: 1, height: 1, backgroundColor: "#e8ede0" }} />
          </View>

          {/* Sign Up Link */}
          <TouchableOpacity
            style={{ alignItems: "center" }}
            onPress={() => navigation?.navigate?.("SignUp")}
          >
            <Text style={{ color: "#6b7a5e", fontSize: 14 }}>
              Don't have an account?{" "}
              <Text style={{ color: "#b07d00", fontWeight: "700" }}>
                Sign Up as Buyer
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
          <Text style={{ color: "#6b7a5e", fontSize: 14, fontWeight: "600" }}>
            ← Back to Home
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}