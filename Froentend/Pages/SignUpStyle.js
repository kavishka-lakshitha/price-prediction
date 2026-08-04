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
    width: "110%",
    height: 265,
    justifyContent: "flex-end",
    alignItems: "flex-start",
    paddingHorizontal: 24,
    paddingBottom: 28,
  },
  title: {
    fontSize: 18,
    fontWeight: "800",
    color: C.white,
    letterSpacing: -0.5,
    textShadowColor: "rgba(0,0,0,0.35)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  subtitle: {
    fontSize: 32,
    fontWeight: "900",
    color: "rgba(255,255,255,0.88)",
    marginTop: 2,
    textShadowColor: "rgba(0,0,0,0.25)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },

  // ── Form card ──
  formCard: {
    backgroundColor: "#ffffff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    marginTop: -20,          // overlap image slightly
    paddingHorizontal: 20,
    paddingTop: 24,
    flex: 1,
  },

  // ── Role toggle ──
  roleToggle: {
    flexDirection: "row",
    backgroundColor: "#edf2e8",
    borderRadius: 12,
    padding: 4,
    marginBottom: 20,
  },
  roleBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 9,
    alignItems: "center",
  },
  roleBtnActiveGreen: {
    backgroundColor: "#1a7a3c",
    shadowColor: "#1a7a3c",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.28,
    shadowRadius: 8,
    elevation: 4,
  },
  roleBtnActiveGold: {
    backgroundColor: "#e6a817",
    shadowColor: "#e6a817",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.32,
    shadowRadius: 8,
    elevation: 4,
  },
  roleBtnText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6b7a5e",
  },
  roleBtnTextWhite: { color: "#ffffff" },
  roleBtnTextDark:  { color: "#1a2410" },

  infoBoxGold: {
    backgroundColor: "#fdf3d9",
    borderLeftColor: "#e6a817",
  },
  infoBoxTextGold: {
    color: "#b07d00",
  },

  // ── Info box ──
  infoBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: C.greenPale,
    borderLeftWidth: 3,
    borderLeftColor: C.green,
    borderRadius: 10,
    padding: 12,
    marginBottom: 18,
    gap: 8,
  },
  infoBoxCheck: {
    fontSize: 14,
    marginTop: 1,
  },
  infoBoxText: {
    flex: 1,
    fontSize: 13,
    color: C.green,
    lineHeight: 19,
    fontWeight: "500",
  },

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
    backgroundColor: "#e6a817",
    shadowColor: "#e6a817",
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
});