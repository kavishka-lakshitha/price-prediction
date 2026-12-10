import React from "react";
import { View, ImageBackground, TouchableOpacity, StatusBar } from "react-native";
import { Text } from "../i18n/autoTranslate"; // shows the text in Sinhala when Sinhala is selected
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { openPageStyles as styles } from "./OpenPageStyles";
import { local } from "../constants/images";
import { useLanguage } from "../i18n/LanguageContext";
import { colors } from "../theme";

export default function OpenPage() {
  const navigation = useNavigation();
  const { language, setLanguage, t } = useLanguage();
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      <ImageBackground source={local.onboarding} style={styles.background} resizeMode="cover">
        <View style={styles.scrim} />
        <LinearGradient
          pointerEvents="none"
          colors={["rgba(4,16,7,0.92)", "rgba(4,16,7,0.52)", "transparent"]}
          locations={[0, 0.52, 1]}
          style={styles.topFade}
        />
        <LinearGradient
          pointerEvents="none"
          colors={["transparent", "rgba(4,16,7,0.52)", "rgba(4,16,7,0.94)"]}
          locations={[0, 0.42, 1]}
          style={styles.bottomFade}
        />

        <View style={[styles.brandRow, { paddingTop: insets.top + 14 }]}>
          <View style={styles.brandLeft}>
            <View style={styles.brandMark}>
              <Ionicons name="leaf" size={18} color={colors.green200} />
            </View>
            <Text style={styles.brandName}>
              Fresh<Text style={styles.brandAccent}>Lanka</Text>
            </Text>
          </View>

          <View style={styles.langSwitch}>
            <Ionicons name="language-outline" size={15} color={colors.green200} />
            <TouchableOpacity
              onPress={() => setLanguage("en")}
              activeOpacity={0.8}
              style={[styles.langBtn, language === "en" && styles.langBtnActive]}
            >
              <Text style={[styles.langText, language === "en" && styles.langTextActive]}>EN</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setLanguage("si")}
              activeOpacity={0.8}
              style={[styles.langBtn, language === "si" && styles.langBtnActive]}
            >
              <Text style={[styles.langText, language === "si" && styles.langTextActive]}>සිං</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.content}>
          <View style={styles.eyebrowPill}>
            <Ionicons name="sparkles-outline" size={12} color={colors.green200} />
            <Text style={styles.eyebrowText}>{t("onboardingEyebrow")}</Text>
          </View>

          <Text style={[styles.title, language === "si" && styles.titleSi]}>
            {t("onboardingTitle1")}
            <Text style={styles.greenText}>{t("onboardingTitleHighlight1")}</Text>
            {t("onboardingTitle2")}
            <Text style={styles.greenText}>{t("onboardingTitleHighlight2")}</Text>
          </Text>

          <View style={styles.featureRow}>
            <View style={styles.featureItem}>
              <Ionicons name="checkmark-circle" size={14} color={colors.green300} />
              <Text style={styles.featureText}>{t("directFromFarms")}</Text>
            </View>
            <View style={styles.featureItem}>
              <Ionicons name="checkmark-circle" size={14} color={colors.green300} />
              <Text style={styles.featureText}>{t("fairPrices")}</Text>
            </View>
          </View>
        </View>

        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 18) + 8 }]}>
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetKicker}>{t("sheetKicker")}</Text>

          <TouchableOpacity
            style={styles.primaryBtn}
            activeOpacity={0.9}
            onPress={() => navigation.navigate("SignUp")}
          >
            <Text style={styles.primaryBtnText}>{t("getStarted")}</Text>
            <Ionicons name="arrow-forward" size={19} color={colors.onDark} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryBtn}
            activeOpacity={0.8}
            onPress={() => navigation.navigate("Home")}
          >
            <Ionicons name="log-in-outline" size={18} color={colors.green700} />
            <Text style={styles.secondaryBtnText}>{t("haveAccount")}</Text>
          </TouchableOpacity>

          <Text style={styles.legal}>{t("legalNotice")}</Text>
        </View>
      </ImageBackground>
    </View>
  );
}
