// Pages/Home.js
// FreshLanka — welcome / role selection landing screen.

import React from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  StyleSheet,
  Dimensions,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { colors, spacing, radius, fonts, shadow } from "../theme";
import { AppImage } from "../components/ui";
import { remote } from "../constants/images";

const { height } = Dimensions.get("window");
const HERO_H = Math.min(Math.max(height * 0.46, 340), 480);

function RoleCard({ tint, icon, title, subtitle, onPress }) {
  return (
    <TouchableOpacity activeOpacity={0.9} onPress={onPress} style={styles.roleCard}>
      <View style={[styles.roleIcon, { backgroundColor: tint.bg }]}>
        <Ionicons name={icon} size={24} color={tint.fg} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.roleTitle}>{title}</Text>
        <Text style={styles.roleSubtitle}>{subtitle}</Text>
      </View>
      <View style={[styles.roleChevron, { backgroundColor: tint.bg }]}>
        <Ionicons name="arrow-forward" size={16} color={tint.fg} />
      </View>
    </TouchableOpacity>
  );
}

function Feature({ icon, label }) {
  return (
    <View style={styles.feature}>
      <Ionicons name={icon} size={13} color={colors.green200} />
      <Text style={styles.featureText}>{label}</Text>
    </View>
  );
}

export default function Home() {
  const navigation = useNavigation();

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: spacing.xxl }} bounces={false}>

        {/* ── Hero ── */}
        <View style={styles.hero}>
          <AppImage source={remote.freshMarket} radius={0} style={StyleSheet.absoluteFill} />
          <View style={styles.heroScrim} />

          {/* Brand mark */}
          <View style={styles.brandRow}>
            <View style={styles.brandMark}>
              <Ionicons name="leaf" size={17} color={colors.onDark} />
            </View>
            <Text style={styles.brandName}>
              Fresh<Text style={styles.brandAccent}>Lanka</Text>
            </Text>
          </View>

          {/* Headline */}
          <View style={styles.heroContent}>
            <View style={styles.eyebrowPill}>
              <Ionicons name="sparkles-outline" size={12} color={colors.green200} />
              <Text style={styles.eyebrowText}>Farm to table, island-wide</Text>
            </View>
            <Text style={styles.heroTitle}>Fresh from Sri Lankan farms</Text>
            <Text style={styles.heroSubtitle}>
              Fair prices for farmers, fresh produce for buyers.
            </Text>
            <View style={styles.featureRow}>
              <Feature icon="leaf-outline" label="Direct from farms" />
              <Feature icon="shield-checkmark-outline" label="Fair & trusted" />
            </View>
          </View>
        </View>

        {/* ── Action sheet ── */}
        <View style={styles.sheet}>
          <View style={styles.grabber} />
          <Text style={styles.sheetTitle}>Continue as</Text>

          <RoleCard
            tint={{ bg: colors.green100, fg: colors.green700 }}
            icon="leaf"
            title="I'm a Farmer"
            subtitle="List your harvest and sell to buyers island-wide."
            onPress={() => navigation.navigate("SignInFarmer")}
          />

          <RoleCard
            tint={{ bg: colors.amberBg, fg: colors.amberText }}
            icon="storefront"
            title="I'm a Buyer"
            subtitle="Source fresh vegetables directly from farmers."
            onPress={() => navigation.navigate("SignInBuyer")}
          />

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => navigation.navigate("SignUp")}
            style={styles.createBtn}
          >
            <Ionicons name="person-add-outline" size={17} color="#fff" />
            <Text style={styles.createBtnText}>Create a new account</Text>
          </TouchableOpacity>

          <Text style={styles.legal}>
            Connecting surplus harvests to valuable markets everywhere.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.green900 },

  // ── Hero ──
  hero: { height: HERO_H, width: "100%", backgroundColor: colors.green900, justifyContent: "space-between" },
  heroScrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(9, 22, 11, 0.42)",
  },

  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingTop: 54,
  },
  brandMark: {
    width: 34, height: 34, borderRadius: radius.sm,
    backgroundColor: "rgba(255,255,255,0.18)",
    borderWidth: 1, borderColor: "rgba(255,255,255,0.32)",
    alignItems: "center", justifyContent: "center",
  },
  brandName: { fontFamily: fonts.bold, fontSize: 18, color: colors.onDark, letterSpacing: 0.2 },
  brandAccent: { color: colors.green300 },

  heroContent: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxl },
  eyebrowPill: {
    flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 6,
    backgroundColor: "rgba(255,255,255,0.16)",
    borderWidth: 1, borderColor: "rgba(255,255,255,0.28)",
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill,
    marginBottom: spacing.md,
  },
  eyebrowText: { fontFamily: fonts.medium, fontSize: 11, color: colors.green100, letterSpacing: 0.3 },
  heroTitle: { fontFamily: fonts.extrabold, fontSize: 32, lineHeight: 38, color: colors.onDark, letterSpacing: -0.5 },
  heroSubtitle: {
    fontFamily: fonts.regular, fontSize: 14, lineHeight: 21,
    color: "rgba(255,255,255,0.85)", marginTop: spacing.xs, maxWidth: 320,
  },
  featureRow: { flexDirection: "row", gap: spacing.md, marginTop: spacing.md },
  feature: { flexDirection: "row", alignItems: "center", gap: 6 },
  featureText: { fontFamily: fonts.medium, fontSize: 11.5, color: "rgba(255,255,255,0.9)" },

  // ── Sheet ──
  sheet: {
    marginTop: -radius.xxl,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    ...shadow.card,
  },
  grabber: {
    alignSelf: "center", width: 40, height: 4, borderRadius: 2,
    backgroundColor: colors.border, marginBottom: spacing.md,
  },
  sheetTitle: { fontFamily: fonts.bold, fontSize: 16, color: colors.textDark, marginBottom: spacing.md },

  roleCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm + 4,
    ...shadow.soft,
  },
  roleIcon: { width: 50, height: 50, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  roleTitle: { fontFamily: fonts.bold, fontSize: 16, color: colors.textDark },
  roleSubtitle: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.textSub, marginTop: 3, lineHeight: 18 },
  roleChevron: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },

  createBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 15,
    borderRadius: radius.md,
    backgroundColor: colors.green600,
    marginTop: spacing.xs,
    ...shadow.soft,
  },
  createBtnText: { fontFamily: fonts.semibold, fontSize: 14.5, color: "#fff" },

  legal: {
    textAlign: "center",
    fontFamily: fonts.regular,
    fontSize: 11,
    color: colors.textMuted,
    marginTop: spacing.lg,
    lineHeight: 16,
  },
});