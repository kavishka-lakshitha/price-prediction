// SignInStyle.js
// VegLink LK — Styles for SignIn screen

import { StyleSheet, Platform } from "react-native";

export default StyleSheet.create({

  // ── Top image ──────────────────────────────────────────────────────────────
  topImage: {
    width: "100%",
    height: 260,
    justifyContent: "flex-end",
  },
  imageOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(10, 40, 18, 0.45)",
  },
  imageContent: {
    paddingHorizontal: 24,
    paddingBottom: 32,
  },
  logoBadge: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.3)",
  },
  logoLeaf: {
    fontSize: 24,
  },
  title: {
    fontSize: 30,
    fontWeight: "800",
    color: "#ffffff",
    letterSpacing: -0.5,
    textShadowColor: "rgba(0,0,0,0.3)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  subtitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "rgba(255,255,255,0.85)",
    marginTop: 2,
  },
  tagline: {
    fontSize: 13,
    color: "rgba(255,255,255,0.65)",
    marginTop: 4,
  },

  // ── Form card ──────────────────────────────────────────────────────────────
  formCard: {
    backgroundColor: "#f7f9f4",
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    marginTop: -22,
    paddingHorizontal: 20,
    paddingTop: 26,
    flex: 1,
  },

  // ── Role toggle ────────────────────────────────────────────────────────────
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

  // ── Welcome text ───────────────────────────────────────────────────────────
  welcomeText: {
    fontSize: 20,
    fontWeight: "800",
    color: "#1a7a3c",
    marginBottom: 4,
    letterSpacing: -0.3,
  },
  welcomeTextGold: {
    color: "#b07d00",
  },
  welcomeSub: {
    fontSize: 13,
    color: "#6b7a5e",
    marginBottom: 22,
    lineHeight: 19,
  },

  // ── Form fields ────────────────────────────────────────────────────────────
  formGroup: {
    marginBottom: 16,
  },
  labelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  label: {
    fontSize: 12.5,
    fontWeight: "600",
    color: "#6b7a5e",
    marginBottom: 6,
  },
  forgotText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: "#1a7a3c",
  },
  forgotTextGold: {
    color: "#b07d00",
  },

  // Input with icon wrapper
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderWidth: 1.5,
    borderColor: "#d4ddc8",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === "ios" ? 13 : 10,
    gap: 10,
  },
  inputWrapperFocused: {
    borderColor: "#1a7a3c",
    shadowColor: "#1a7a3c",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.14,
    shadowRadius: 6,
    elevation: 2,
  },
  inputWrapperFocusedGold: {
    borderColor: "#e6a817",
    shadowColor: "#e6a817",
  },
  inputIcon: {
    fontSize: 16,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: "#1a2410",
    padding: 0,
  },
  eyeBtn: {
    padding: 2,
  },
  eyeIcon: {
    fontSize: 16,
  },

  // ── Buttons ────────────────────────────────────────────────────────────────
  btnPrimary: {
    backgroundColor: "#1a7a3c",
    borderRadius: 13,
    paddingVertical: 15,
    alignItems: "center",
    marginBottom: 6,
    shadowColor: "#1a7a3c",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 10,
    elevation: 5,
  },
  btnGold: {
    backgroundColor: "#e6a817",
    shadowColor: "#e6a817",
  },
  btnLoading: {
    opacity: 0.8,
  },
  btnPrimaryText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: 0.2,
  },

  // ── OR divider ─────────────────────────────────────────────────────────────
  orRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginVertical: 18,
  },
  orLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#d4ddc8",
  },
  orText: {
    fontSize: 12,
    color: "#6b7a5e",
    fontWeight: "500",
  },

  // ── Google button ──────────────────────────────────────────────────────────
  googleBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ffffff",
    borderWidth: 1.5,
    borderColor: "#d4ddc8",
    borderRadius: 13,
    paddingVertical: 14,
    gap: 10,
    marginBottom: 18,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  googleIconWrap: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#4285F4",
    alignItems: "center",
    justifyContent: "center",
  },
  googleIconText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "800",
  },
  googleBtnText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#1a2410",
  },

  // ── Info strip ─────────────────────────────────────────────────────────────
  infoStrip: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "#e8f5ee",
    borderLeftWidth: 3,
    borderLeftColor: "#1a7a3c",
    borderRadius: 10,
    padding: 12,
    gap: 8,
    marginBottom: 20,
  },
  infoStripGold: {
    backgroundColor: "#fdf3d9",
    borderLeftColor: "#e6a817",
  },
  infoStripIcon: {
    fontSize: 14,
    marginTop: 1,
  },
  infoStripText: {
    flex: 1,
    fontSize: 12.5,
    color: "#1a7a3c",
    fontWeight: "500",
    lineHeight: 18,
  },
  infoStripTextGold: {
    color: "#b07d00",
  },

  // ── Register link ──────────────────────────────────────────────────────────
  registerLink: {
    alignItems: "center",
    paddingVertical: 8,
  },
  registerLinkText: {
    fontSize: 13.5,
    color: "#6b7a5e",
  },
  registerLinkBold: {
    color: "#1a7a3c",
    fontWeight: "700",
  },
});