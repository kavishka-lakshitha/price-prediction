import { StyleSheet, Platform } from "react-native";
import { colors, spacing, radius, fonts, shadow } from "../theme";

const TOP = Platform.OS === "ios" ? 56 : 38;

export const openPageStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.green900 },

  background: {
    flex: 1,
    justifyContent: "space-between",
  },

  // Darkening layers (Stacked to approximate a top→bottom gradient)
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(8, 22, 10, 0.38)",
  },

  // ── Brand ──
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingTop: TOP,
  },
  brandMark: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    backgroundColor: "rgba(255,255,255,0.18)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.32)",
    alignItems: "center",
    justifyContent: "center",
  },
  brandName: {
    fontFamily: fonts.bold,
    fontSize: 18,
    color: colors.onDark,
    letterSpacing: 0.2,
  },
  brandAccent: { color: colors.green300 },

  // ── Headline ──
  content: {
    flex: 1,
    justifyContent: "flex-end",
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.lg,
  },
  eyebrowPill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.16)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    marginBottom: spacing.md,
  },
  eyebrowText: {
    fontFamily: fonts.medium,
    fontSize: 11,
    color: colors.green100,
    letterSpacing: 0.3,
  },
  title: {
    fontFamily: fonts.extrabold,
    fontSize: 34,
    lineHeight: 40,
    color: colors.onDark,
    letterSpacing: -0.6,
  },
  greenText: { color: colors.green300 },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 23,
    color: "rgba(255,255,255,0.85)",
    marginTop: spacing.sm,
    maxWidth: 330,
  },

  // ── Action sheet ──
  sheet: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: Platform.OS === "ios" ? 42 : spacing.xl,
    backgroundColor: "rgba(12, 34, 16, 0.94)",
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    borderTopWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.green500,
    borderRadius: radius.lg,
    paddingVertical: 17,
    ...shadow.hero,
  },
  primaryBtnText: {
    fontFamily: fonts.bold,
    fontSize: 16,
    color: colors.green900,
    letterSpacing: 0.2,
  },
  secondaryBtn: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 15,
    marginTop: spacing.xs,
  },
  secondaryBtnText: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: colors.green100,
  },
  legal: {
    fontFamily: fonts.regular,
    fontSize: 10.5,
    color: "rgba(255,255,255,0.55)",
    textAlign: "center",
    marginTop: spacing.sm,
  },
});
