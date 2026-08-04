import React, { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, Alert } from "react-native";
import { useNavigation } from "@react-navigation/native";

export default function ForgotPassword() {
  const navigation = useNavigation();
  const [email, setEmail] = useState("");

  const handleReset = () => {
    if (!email) {
      Alert.alert("Error", "Please enter your email address");
      return;
    }

    // Simulate password reset
    Alert.alert("Success", "Password reset link sent to your email!", [
      { text: "OK", onPress: () => navigation.goBack() }
    ]);
  };

  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 20, backgroundColor: '#f7f9f4' }}>
      <Text style={{ fontSize: 24, fontWeight: 'bold', color: '#2d5a27', textAlign: 'center', marginBottom: 10 }}>
        Forgot Password?
      </Text>
      <Text style={{ fontSize: 16, color: '#666', textAlign: 'center', marginBottom: 30 }}>
        Enter your email address and we'll send you a link to reset your password.
      </Text>

      <TextInput
        style={{
          borderWidth: 1,
          borderColor: '#ddd',
          borderRadius: 8,
          padding: 15,
          fontSize: 16,
          marginBottom: 20,
          backgroundColor: 'white'
        }}
        placeholder="Enter your email"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
      />

      <TouchableOpacity
        style={{ backgroundColor: '#4CAF50', padding: 15, borderRadius: 8, marginBottom: 20 }}
        onPress={handleReset}
      >
        <Text style={{ color: 'white', fontSize: 16, fontWeight: 'bold', textAlign: 'center' }}>
          Send Reset Link
        </Text>
      </TouchableOpacity>

      <TouchableOpacity onPress={() => navigation.goBack()}>
        <Text style={{ color: '#666', textAlign: 'center', fontSize: 16 }}>
          Back to Sign In
        </Text>
      </TouchableOpacity>
    </View>
  );
}