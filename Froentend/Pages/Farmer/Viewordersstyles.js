import { StyleSheet } from "react-native";

export const OS = StyleSheet.create({

  // ── Root ─────────────────────────────────────────────────────────────────────
  root: {
    flex: 1,
    backgroundColor: "#f0f4f0",
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40,
    gap: 12,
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
    gap: 4,
    marginBottom: 12,
  },
  backText: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 14,
    fontFamily: "Poppins_400Regular",
  },
  headerTitle: {
    color: "#fff",
    fontSize: 24,
    fontFamily: "Poppins_800ExtraBold",
    marginBottom: 2,
  },
  headerSub: {
    color: "rgba(255,255,255,0.65)",
    fontSize: 13,
    fontFamily: "Poppins_400Regular",
  },

  // ── Summary Tabs ─────────────────────────────────────────────────────────────
  summaryRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#e0ece0",
  },
  summaryTab: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1.5,
    gap: 2,
  },
  summaryCount: {
    fontSize: 20,
    fontFamily: "Poppins_800ExtraBold",
    lineHeight: 24,
  },
  summaryStatus: {
    fontSize: 10,
    fontFamily: "Poppins_600SemiBold",
  },

  // ── Card ─────────────────────────────────────────────────────────────────────
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#dce8dc",
    elevation: 2,
    shadowColor: "#1a4a2e",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 6,
  },

  // ── Collapsed header (always visible) ────────────────────────────────────────
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    gap: 12,
  },
  headerPhoto: {
    width: 62,
    height: 62,
    borderRadius: 12,
    backgroundColor: "#e8f5e9",
  },
  headerInfo: {
    flex: 1,
    gap: 5,
  },
  headerProductName: {
    fontSize: 17,
    fontFamily: "Poppins_700Bold",
    color: "#1a3a1a",
  },
  headerOrderId: {
    fontSize: 11,
    fontFamily: "Poppins_400Regular",
    color: "#7a9e76",
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 5,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusBadgeText: {
    fontSize: 12,
    fontFamily: "Poppins_700Bold",
  },
  headerRight: {
    alignItems: "flex-end",
    gap: 8,
  },
  headerTotal: {
    fontSize: 15,
    fontFamily: "Poppins_800ExtraBold",
    color: "#2d7a4f",
  },
  expandBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#f0f7f0",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#d0e8d0",
  },
  expandBtnActive: {
    backgroundColor: "#e0f2e0",
    borderColor: "#2d7a4f",
  },

  // ── Expand divider ────────────────────────────────────────────────────────────
  expandDivider: {
    height: 1,
    backgroundColor: "#f0f7f0",
    marginHorizontal: 14,
  },

  // ── 3 Info boxes ─────────────────────────────────────────────────────────────
  infoBoxRow: {
    flexDirection: "row",
    margin: 14,
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#e0ece0",
  },
  infoBox: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 14,
    gap: 5,
    backgroundColor: "#f8fdf8",
  },
  infoBoxMiddle: {
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: "#e0ece0",
  },
  infoBoxLast: {
    backgroundColor: "#eef7ee",
  },
  infoBoxValue: {
    fontSize: 14,
    fontFamily: "Poppins_700Bold",
    color: "#1a3a1a",
  },
  infoBoxTotalText: {
    fontSize: 15,
    color: "#2d7a4f",
    fontFamily: "Poppins_800ExtraBold",
  },
  infoBoxLabel: {
    fontSize: 10,
    fontFamily: "Poppins_400Regular",
    color: "#7a9e76",
  },

  // ── Buyer section ─────────────────────────────────────────────────────────────
  buyerSection: {
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  sectionLabel: {
    fontSize: 10,
    fontFamily: "Poppins_600SemiBold",
    color: "#7a9e76",
    letterSpacing: 1,
    marginBottom: 10,
  },
  buyerCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f8fdf8",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#e0ece0",
    gap: 12,
  },
  buyerAvatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#2d7a4f",
    alignItems: "center",
    justifyContent: "center",
  },
  buyerAvatarText: {
    fontSize: 20,
    fontFamily: "Poppins_700Bold",
    color: "#fff",
  },
  buyerTextBlock: {
    flex: 1,
    gap: 3,
  },
  buyerName: {
    fontSize: 14,
    fontFamily: "Poppins_700Bold",
    color: "#1a3a1a",
  },
  buyerMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  buyerMeta: {
    fontSize: 12,
    fontFamily: "Poppins_400Regular",
    color: "#5a7a5a",
  },
  callBtn: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#eef7ee",
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "#b0d8b0",
    gap: 2,
  },
  callBtnText: {
    fontSize: 10,
    fontFamily: "Poppins_600SemiBold",
    color: "#2d7a4f",
  },

  // ── Action buttons ────────────────────────────────────────────────────────────
  actionRow: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 14,
    paddingBottom: 14,
    paddingTop: 12,
  },
  cancelBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 13,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: "#fca5a5",
    backgroundColor: "#fff5f5",
  },
  cancelBtnText: {
    fontSize: 13,
    fontFamily: "Poppins_700Bold",
    color: "#dc2626",
  },
  confirmBtn: {
    flex: 1.6,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 13,
    borderRadius: 11,
    backgroundColor: "#2d7a4f",
    elevation: 3,
    shadowColor: "#2d7a4f",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  confirmBtnText: {
    fontSize: 13,
    fontFamily: "Poppins_700Bold",
    color: "#fff",
  },
});