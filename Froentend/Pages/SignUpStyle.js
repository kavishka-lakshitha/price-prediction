// SignUpStyle.js
// VegLink LK — Styles for SignUp screen

import { StyleSheet, Platform } from "react-native";

const C = {
  green:      "#1a7a3c",
  greenLight: "#2da653",
  greenPale:  "#e8f5ee",
  greenDark:  "#0f4d24",
  bg:         "#f7f9f4",
  white:      "#ffffff",
  dark:       "#1a2410",
  gray:       "#6b7a5e",
  grayLight:  "#d4ddc8",
  border:     "#d4ddc8",
  placeholder:"#a0b090",
};

export default StyleSheet.create({

  // ── Top image ──
  topImage: {
    width: "100%",
    height: 260,
    justifyContent: "space-between",
    overflow: "hidden",
  },
  heroGradient: {
    ...StyleSheet.absoluteFillObject,
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingBottom: 12,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(5,20,8,0.36)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.3)",
    alignItems: "center",
    justifyContent: "center",
  },
  heroBrand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  heroBrandText: {
    fontSize: 14.5,
    fontWeight: "800",
    color: C.white,
    letterSpacing: -0.2,
    textShadowColor: "rgba(0,0,0,0.4)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  heroBrandAccent: { color: "#C8E6C9" },
  heroBrandAccentBuyer: { color: "#FED7AA" },
  heroSpacer: { width: 38, height: 38 },
  heroContent: {
    paddingHorizontal: 22,
    paddingBottom: 36,
  },
  heroBadge: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(255,255,255,0.16)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.34)",
    borderRadius: 6,
    paddingHorizontal: 9,
    paddingVertical: 4,
    marginBottom: 8,
  },
  heroBadgeText: {
    fontSize: 9.5,
    fontWeight: "700",
    color: "#E8F5E9",
    letterSpacing: 0.8,
  },
  heroBadgeBuyer: {
    backgroundColor: "rgba(124,45,18,0.26)",
    borderColor: "rgba(254,215,170,0.7)",
  },
  heroBadgeTextBuyer: { color: "#FFEDD5" },
  heroTitle: {
    fontSize: 27,
    fontWeight: "800",
    color: C.white,
    lineHeight: 33,
    letterSpacing: -0.6,
    textShadowColor: "rgba(0,0,0,0.38)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 7,
  },
  heroSubtitle: {
    fontSize: 12.5,
    color: "rgba(255,255,255,0.9)",
    lineHeight: 18,
    marginTop: 4,
    maxWidth: 310,
    textShadowColor: "rgba(0,0,0,0.3)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },

  // ── Form card ──
  formCard: {
    backgroundColor: "#ffffff",
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    marginTop: -22,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 8,
  },

  // ── Role toggle ──
  roleToggle: {
    flexDirection: "row",
    backgroundColor: "#F1F8F0",
    borderWidth: 1,
    borderColor: "#E4EAE0",
    borderRadius: 14,
    padding: 4,
    marginBottom: 18,
    gap: 4,
  },
  roleToggleBuyer: {
    backgroundColor: "#FFF7ED",
    borderColor: "#F2D8C4",
  },
  roleBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 11,
    borderRadius: 11,
  },
  roleBtnActive: {
    backgroundColor: "#2E7D32",
    shadowColor: "#1a7a3c",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.24,
    shadowRadius: 8,
    elevation: 4,
  },
  roleBtnText: {
    fontSize: 13.5,
    fontWeight: "600",
    color: "#5F7263",
  },
  roleBtnTextActive: { color: "#ffffff" },
  roleBtnActiveBuyer: {
    backgroundColor: "#C2410C",
    shadowColor: "#7C2D12",
  },

  // ── Info box ──
  infoBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.greenPale,
    borderWidth: 1,
    borderColor: "#DCEBDD",
    borderLeftWidth: 3,
    borderLeftColor: C.green,
    borderRadius: 12,
    padding: 12,
    marginBottom: 18,
    gap: 9,
  },
  infoIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: C.white,
    alignItems: "center",
    justifyContent: "center",
  },
  infoBoxText: {
    flex: 1,
    fontSize: 12.5,
    color: "#205C2B",
    lineHeight: 19,
    fontWeight: "500",
  },
  infoBoxBuyer: {
    backgroundColor: "#FFF1E8",
    borderColor: "#F2D8C4",
    borderLeftColor: "#C2410C",
  },
  infoBoxTextBuyer: { color: "#7C2D12" },

  // ── Form fields ──
  formGroup: {
    marginBottom: 14,
  },
  twoCol: {
    flexDirection: "row",
    gap: 10,
  },
  halfField: {
    flex: 1,
  },
  label: {
    fontSize: 12.5,
    fontWeight: "600",
    color: C.gray,
    marginBottom: 6,
  },
  input: {
    backgroundColor: C.white,
    borderWidth: 1.5,
    borderColor: C.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === "ios" ? 12 : 10,
    fontSize: 15,
    color: C.dark,
  },
  inputFocused: {
    borderColor: C.green,
    backgroundColor: C.white,
    shadowColor: C.green,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 2,
  },

  // ── Phone field ──
  phoneRow: {
    flexDirection: "row",
    gap: 8,
  },
  phonePrefix: {
    backgroundColor: C.white,
    borderWidth: 1.5,
    borderColor: C.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === "ios" ? 12 : 10,
    justifyContent: "center",
  },
  phonePrefixText: {
    fontSize: 14,
    fontWeight: "600",
    color: C.dark,
  },
  phoneInput: {
    flex: 1,
    backgroundColor: C.white,
    borderWidth: 1.5,
    borderColor: C.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === "ios" ? 12 : 10,
    fontSize: 15,
    color: C.dark,
  },

  // ── District picker ──
  pickerWrapper: {
    backgroundColor: C.white,
    borderWidth: 1.5,
    borderColor: C.border,
    borderRadius: 10,
    overflow: "hidden",
  },
  picker: {
    height: Platform.OS === "ios" ? 120 : 50,
    color: C.dark,
  },

  // ── Section divider ──
  sectionDivider: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginVertical: 16,
  },
  sectionLine: {
    flex: 1,
    height: 1,
    backgroundColor: C.grayLight,
  },
  sectionDividerText: {
    fontSize: 11.5,
    fontWeight: "600",
    color: C.gray,
    letterSpacing: 0.4,
  },

  // ── Buttons ──
  btnPrimary: {
    backgroundColor: C.green,
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: "center",
    marginTop: 6,
    marginBottom: 6,
    shadowColor: C.green,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 10,
    elevation: 5,
  },
  btnPrimaryText: {
    color: C.white,
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: 0.2,
  },

  btnGold: {
    backgroundColor: "#C2410C",
    shadowColor: "#7C2D12",
  },

  // ── Login link ──
  loginLink: {
    alignItems: "center",
    paddingVertical: 10,
  },
  loginLinkText: {
    fontSize: 13.5,
    color: C.gray,
  },
  loginLinkBold: {
    color: C.green,
    fontWeight: "700",
  },
  loginLinkBoldBuyer: { color: "#C2410C" },
});