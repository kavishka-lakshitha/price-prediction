import React from "react";
import {
  View,
  Text,
  ImageBackground,
  TouchableOpacity,
  StatusBar,
  Dimensions,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { openPageStyles as styles } from "./OpenPageStyles";
import { local } from "../constants/images";
import { colors, spacing } from "../theme";

const { width } = Dimensions.get("window");

export default function OpenPage() {
  const navigation = useNavigation();

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      <ImageBackground source={local.onboarding} style={styles.background} resizeMode="cover">
        {/* Dark scrim so text is always readable over the photo */}
        <View style={styles.scrim} />

        {/* Brand mark */}
        <View style={styles.brandRow}>
          <View style={styles.brandMark}>
            <Ionicons name="leaf" size={18} color={colors.onDark} />
          </View>
          <Text style={styles.brandName}>
            Fresh<Text style={styles.brandAccent}>Lanka</Text>
          </Text>
        </View>

        {/* Headline block */}
        <View style={styles.content}>
          <View style={styles.eyebrowPill}>
            <Ionicons name="sparkles-outline" size={12} color={colors.green200} />
            <Text style={styles.eyebrowText}>Farm to table, island-wide</Text>
          </View>

          <Text style={styles.title}>
            Empowering{" "}
            <Text style={styles.greenText}>Farmers</Text>,{"\n"}
            Connecting{" "}
            <Text style={styles.greenText}>Buyers</Text>
          </Text>

          <Text style={styles.subtitle}>
            Turn surplus harvests into real income and deliver fresh produce
            straight to the people who need it.
          </Text>
        </View>

        {/* Action sheet */}
        <View style={styles.sheet}>
          <TouchableOpacity
            style={styles.primaryBtn}
            activeOpacity={0.9}
            onPress={() => navigation.navigate("SignUp")}
          >
            <Text style={styles.primaryBtnText}>Get Started</Text>
            <Ionicons name="arrow-forward" size={19} color={colors.green800} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryBtn}
            activeOpacity={0.8}
            onPress={() => navigation.navigate("SignInFarmer")}
          >
            <Text style={styles.secondaryBtnText}>I already have an account</Text>
          </TouchableOpacity>

          <Text style={styles.legal}>By continuing you agree to our Terms & Privacy Policy</Text>
        </View>
      </ImageBackground>
    </View>
  );
}
