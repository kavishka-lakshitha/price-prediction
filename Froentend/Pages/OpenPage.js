import React from "react";
import { View, Text, ImageBackground, TouchableOpacity } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { openPageStyles as styles } from "./OpenPageStyles"; // import separated styles

export default function OpenPage() {
  const navigation = useNavigation();

  return (
    <ImageBackground
      source={require("../assets/Images/OpenpageImage.png")}
      style={styles.background}
      resizeMode="cover"
    >
      <View style={styles.container}>
        <Text style={styles.title}>
          <Text style={styles.greenText}>Empowering</Text> Farmers,{" "}
          Connecting <Text style={styles.greenText}>Buyers</Text>
        </Text>

        <Text style={styles.subtitle}>
          Connect Surplus to Valuable Markets Everywhere
        </Text>

        <TouchableOpacity
          style={styles.button}
          onPress={() => navigation.navigate("SignUp")}
        >
          <Text style={styles.buttonText}>Get Started</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, { backgroundColor: '#666', marginTop: 20 }]}
          onPress={() => navigation.navigate("FarmerHome")}
        >
          <Text style={styles.buttonText}>Sign In</Text>
        </TouchableOpacity>
        
      </View>
    </ImageBackground>
  );
}