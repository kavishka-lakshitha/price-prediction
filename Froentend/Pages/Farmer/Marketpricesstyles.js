import { StyleSheet } from "react-native";

export const MP = StyleSheet.create({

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
    paddingTop: 14,
    paddingBottom: 40,
    gap: 14,
  },

  // ── Header ───────────────────────────────────────────────────────────────────
  header: {
    backgroundColor: "#1a4a2e",
    paddingTop: 52,
    paddingBottom: 18,
    paddingHorizontal: 18,
  },
  headerTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 14,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.12)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    color: "#fff",
    fontSize: 21,
    fontFamily: "Poppins_800ExtraBold",
    marginBottom: 1,
  },
  headerSub: {
    color: "rgba(255,255,255,0.65)",
    fontSize: 11.5,
    fontFamily: "Poppins_400Regular",
  },
  livePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(255,255,255,0.12)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)",
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#86efac" },
  liveText: { fontSize: 9.5, fontFamily: "Poppins_700Bold", color: "#fff", letterSpacing: 0.5 },
  headerStats: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.1)",
    alignSelf: "flex-start",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 6,
    gap: 10,
  },
  headerStat: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  headerStatText: {
    fontSize: 12,
    fontFamily: "Poppins_600SemiBold",
    color: "#fff",
  },
  headerStatDivider: {
    width: 1,
    height: 14,
    backgroundColor: "rgba(255,255,255,0.3)",
  },

  // ── Search ────────────────────────────────────────────────────────────────────
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    marginHorizontal: 16,
    marginTop: 14,
    marginBottom: 4,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: "#d7edda",
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Poppins_400Regular",
    color: "#1a3a1a",
  },

  // ── Category filter ───────────────────────────────────────────────────────────
  filterRow: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#d7edda",
  },
  filterChipActive: {
    backgroundColor: "#2d7a4f",
    borderColor: "#2d7a4f",
  },
  filterChipText: {
    fontSize: 12,
    fontFamily: "Poppins_600SemiBold",
    color: "#5a7a5a",
  },
  filterChipTextActive: {
    color: "#fff",
  },

  // ── Card ─────────────────────────────────────────────────────────────────────
  card: {
    backgroundColor: "#fff",
    borderRadius: 18,
    overflow: "hidden",
    borderWidth: 1.5,
    borderColor: "#dce8dc",
    elevation: 2,
    shadowColor: "#1a4a2e",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 6,
    padding: 16,
    gap: 14,
  },

  // ── Card top row ──────────────────────────────────────────────────────────────
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  emojiWrap: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: "#f0f7f0",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: "#d7edda",
  },
  emoji: {
    fontSize: 28,
  },
  cardTopInfo: {
    flex: 1,
    gap: 4,
  },
  vegName: {
    fontSize: 18,
    fontFamily: "Poppins_700Bold",
    color: "#1a3a1a",
  },
  districtRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  districtText: {
    fontSize: 12,
    fontFamily: "Poppins_400Regular",
    color: "#7a9e76",
  },

  // ── Trend badge ───────────────────────────────────────────────────────────────
  trendBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  trendBadgeText: {
    fontSize: 13,
    fontFamily: "Poppins_700Bold",
  },

  // ── Price row ─────────────────────────────────────────────────────────────────
  priceRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f8fdf8",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e0ece0",
    padding: 14,
    gap: 8,
  },
  priceBlock: {
    alignItems: "flex-start",
    gap: 2,
  },
  priceBlockRight: {
    alignItems: "flex-end",
  },
  priceLabel: {
    fontSize: 9,
    fontFamily: "Poppins_700Bold",
    color: "#7a9e76",
    letterSpacing: 0.8,
  },
  priceValue: {
    fontSize: 18,
    fontFamily: "Poppins_800ExtraBold",
    color: "#1a3a1a",
  },
  priceUnit: {
    fontSize: 10,
    fontFamily: "Poppins_400Regular",
    color: "#7a9e76",
  },

  // ── Sparkline ─────────────────────────────────────────────────────────────────
  sparkWrap: {
    flex: 1,
    alignItems: "center",
    gap: 4,
  },
  sparkLabel: {
    fontSize: 9,
    fontFamily: "Poppins_400Regular",
    color: "#aac8aa",
  },

  // ── Best sell suggestion ──────────────────────────────────────────────────────
  sellBox: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  sellText: {
    flex: 1,
    gap: 1,
  },
  sellTitle: {
    fontSize: 13,
    fontFamily: "Poppins_700Bold",
  },
  sellReason: {
    fontSize: 11,
    fontFamily: "Poppins_400Regular",
  },

  // ── Data source transparency note ───────────────────────────────────────────
  dataNote: {
    fontSize: 10,
    fontFamily: "Poppins_400Regular",
    color: "#b45309",
    marginTop: 8,
    textAlign: "center",
  },

  // ── Empty state ───────────────────────────────────────────────────────────────
  emptyBox: {
    alignItems: "center",
    paddingTop: 60,
    gap: 10,
  },
  emptyText: {
    fontSize: 14,
    fontFamily: "Poppins_500Medium",
    color: "#7a9e76",
    textAlign: "center",
    paddingHorizontal: 24,
  },
  retryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#2d7a4f",
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 4,
  },
  retryText: {
    fontSize: 12.5,
    fontFamily: "Poppins_700Bold",
    color: "#fff",
  },
});