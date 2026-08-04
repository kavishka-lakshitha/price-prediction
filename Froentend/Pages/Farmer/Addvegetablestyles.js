import { StyleSheet } from "react-native";

export const AS = StyleSheet.create({

  // ── Root & Layout ────────────────────────────────────────────────────────────
  root: {
    flex: 1,
    backgroundColor: "#faf8f4",
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 20,
    paddingBottom: 40,
  },

  // ── Header ───────────────────────────────────────────────────────────────────
  header: {
    backgroundColor: "#1a4a2e",
    paddingTop: 52,
    paddingBottom: 22,
    paddingHorizontal: 18,
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    gap: 4,
  },
  backText: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 14,
    fontFamily: "Poppins_400Regular",
  },
  headerTitle: {
    color: "#fff",
    fontSize: 26,
    fontFamily: "Poppins_800ExtraBold",
    marginBottom: 2,
    
  },
  headerSub: {
    color: "rgba(255,255,255,0.65)",
    fontSize: 13,
    fontFamily: "Poppins_400Regular",
  },

  // ── Fields ───────────────────────────────────────────────────────────────────
  field: {
    marginBottom: 16,
  },
  fieldRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 0,
  },
  fieldLabel: {
    fontSize: 11,
    fontFamily: "Poppins_600SemiBold",
    color: "#7a9e76",
    letterSpacing: 0.8,
    marginBottom: 6,
  },

  // ── Text Input ───────────────────────────────────────────────────────────────
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#d7edda",
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  input: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Poppins_400Regular",
    color: "#1a3a1a",
  },

  // ── Text Area ────────────────────────────────────────────────────────────────
  textAreaWrapper: {
    backgroundColor: "#fff",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#d7edda",
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  textArea: {
    fontSize: 14,
    fontFamily: "Poppins_400Regular",
    color: "#1a3a1a",
    minHeight: 90,
  },

  // ── Dropdown ─────────────────────────────────────────────────────────────────
  dropdownBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#fff",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#d7edda",
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  dropdownBtnText: {
    fontSize: 14,
    fontFamily: "Poppins_400Regular",
    color: "#1a3a1a",
    flex: 1,
  },
  dropdownList: {
    backgroundColor: "#fff",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#d7edda",
    marginTop: 4,
    overflow: "hidden",
    elevation: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
  },
  dropdownItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f7f0",
  },
  dropdownItemText: {
    fontSize: 14,
    fontFamily: "Poppins_400Regular",
    color: "#1a3a1a",
    flex: 1,
  },

  // ── Submit Button ─────────────────────────────────────────────────────────────
  submitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#2d7a4f",
    borderRadius: 12,
    paddingVertical: 15,
    marginTop: 8,
    elevation: 2,
    shadowColor: "#2d7a4f",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
  },
  submitBtnText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: "Poppins_700Bold",
  },
  submitHint: {
    textAlign: "center",
    fontSize: 12,
    color: "#7a9e76",
    fontFamily: "Poppins_400Regular",
    marginTop: 10,
  },

  // ── Photo Uploader ────────────────────────────────────────────────────────────
  photoInfoBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 10,
  },
  photoInfoText: {
    fontSize: 12,
    color: "#7a9e76",
    fontFamily: "Poppins_400Regular",
  },
  photoRow: {
    flexDirection: "row",
    gap: 10,
    paddingBottom: 4,
  },

  // Thumbnail frame — change width/height here to resize photo tiles
  photoThumbWrap: {
    width: 140,
    height: 140,
    borderRadius: 14,
    overflow: "hidden",
    position: "relative",
    borderWidth: 1.5,
    borderColor: "#2d7a4f",
  },
  photoThumb: {
    width: "100%",
    height: "100%",
  },

  // Cover badge (bottom-left of first photo)
  photoPrimaryBadge: {
    position: "absolute",
    bottom: 5,
    left: 5,
    backgroundColor: "#2d7a4f",
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  photoPrimaryBadgeText: {
    color: "#fff",
    fontSize: 9,
    fontFamily: "Poppins_700Bold",
    letterSpacing: 0.5,
  },

  // Remove (✕) button — top-right of each photo
  photoRemoveBtn: {
    position: "absolute",
    top: 5,
    right: 5,
    backgroundColor: "rgba(0,0,0,0.55)",
    borderRadius: 99,
    width: 20,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
  },

  // Star button — bottom-right of non-cover photos
  photoStarBtn: {
    position: "absolute",
    bottom: 5,
    right: 5,
    backgroundColor: "rgba(0,0,0,0.45)",
    borderRadius: 99,
    width: 22,
    height: 22,
    alignItems: "center",
    justifyContent: "center",
  },

  // Empty add slot — change width/height to match photoThumbWrap
  photoAddSlot: {
    width: 140,
    height: 140,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "#b0c8b0",
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f4faf4",
  },
  // First slot (cover) matches same size
  photoAddSlotPrimary: {
    width: 375,
    height: 140,
    borderColor: "#7a9e76",
    borderWidth: 2,
    backgroundColor: "#eef7ee",
  },
  photoAddSlotInner: {
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  photoAddIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "#d7edda",
    alignItems: "center",
    justifyContent: "center",
  },
  photoAddSlotLabel: {
    fontSize: 12,
    color: "#2d7a4f",
    fontFamily: "Poppins_600SemiBold",
    textAlign: "center",
  },
  photoAddSlotCount: {
    fontSize: 11,
    color: "#7a9e76",
    fontFamily: "Poppins_400Regular",
  },

  // Tips box shown when no photos added yet
  photoTipsBox: {
    marginTop: 12,
    backgroundColor: "#f4faf4",
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: "#d7edda",
  },
  photoTipsTitle: {
    fontSize: 12,
    fontFamily: "Poppins_600SemiBold",
    color: "#2d7a4f",
    marginBottom: 4,
  },
  photoTipItem: {
    fontSize: 11.5,
    color: "#5a7a5a",
    fontFamily: "Poppins_400Regular",
    lineHeight: 19,
  },
});