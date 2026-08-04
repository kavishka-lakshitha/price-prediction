import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { useNavigation } from "@react-navigation/native";

export default function Home() {
  const navigation = useNavigation();

  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f7f9f4' }}>
      <Text style={{ fontSize: 24, fontWeight: 'bold', color: '#2d5a27', marginBottom: 20 }}>
        Welcome to Fresh Lanka!
      </Text>
      <Text style={{ fontSize: 16, color: '#666', textAlign: 'center', marginBottom: 30 }}>
        Your dashboard will be here soon.
      </Text>
      <TouchableOpacity
        style={{ backgroundColor: '#4CAF50', padding: 15, borderRadius: 8 }}
        onPress={() => navigation.goBack()}
      >
        <Text style={{ color: 'white', fontSize: 16, fontWeight: 'bold' }}>Go Back</Text>
      </TouchableOpacity>
    </View>
  );
}