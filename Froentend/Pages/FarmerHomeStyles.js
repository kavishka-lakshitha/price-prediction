import { StyleSheet, Platform } from "react-native";

// ── Design Tokens ─────────────────────────────────────────────────────────────
const C = {
  // Primary greens — agriculture palette
  green900: "#0f2d0c",
  green800: "#1c3d1a",
  green700: "#2e5c29",
  green600: "#3a6b35",
  green500: "#4d8a46",
  green400: "#6aaa62",
  green300: "#9aca94",
  green200: "#c4e0c1",
  green100: "#e0ede0",
  green50:  "#f0f5f0",

  // Surface & background
  bg:       "#f7f9f4",   // app background — soft natural white
  surface:  "#ffffff",
  border:   "#e8f0e8",
  divider:  "#f0f5f0",

  // Text
  textDark:   "#1c3d1a",
  textMid:    "#3a6b35",
  textSub:    "#5a7a58",
  textMuted:  "#7a9e76",
  textLight:  "#9ab59a",

  // Status
  pendingBg:   "#fff8e1",
  pendingText: "#f59e0b",
  successBg:   "#e8f5ee",
  successText: "#1a7a3c",

  // Farm card (dark green hero)
  cardBg:      "#1e4d1a",
  cardBg2:     "#163b13",
};

const RADIUS = {
  sm: 10,
  md: 14,
  lg: 16,
  xl: 20,
  xxl: 24,
};

const SHADOW = {
  soft: Platform.select({
    ios: {
      shadowColor: "#2d5a27",
      shadowOpacity: 0.08,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 3 },
    },
    android: { elevation: 3 },
  }),
  card: Platform.select({
    ios: {
      shadowColor: "#0f2d0c",
      shadowOpacity: 0.18,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 6 },
    },
    android: { elevation: 8 },
  }),
};

// ── Styles ────────────────────────────────────────────────────────────────────
export const S = StyleSheet.create({

  // ── Root & Layout ──────────────────────────────────────────────────────────
  root: {
    flex: 1,
    backgroundColor: C.bg,
  },

  // ── Header ─────────────────────────────────────────────────────────────────
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "ios" ? 56 : 20,
    paddingBottom: 14,
    backgroundColor: C.bg,

  },
  headerGreeting: {
    fontSize: 15,
    fontWeight: "600",
    color: C.textDark,
    letterSpacing: 0.4,
    marginBottom: 14,
    
    marginTop: 40,
  },
  headerName: {
    fontSize: 30,
    fontWeight: "600",
    color: C.textDark,
    letterSpacing: -0.4,
    lineHeight: 28,
  },
  headerSub: {
    fontSize: 12,
    fontWeight: "500",
    color: C.textDark,
    marginTop: 7,
    letterSpacing: 0.1,
  },

  // ── Notification Button ─────────────────────────────────────────────────────
  notifBtn: {
    width: 33,
    height: 33,
    borderRadius: RADIUS.md,
    backgroundColor: C.green50,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    ...SHADOW.soft,
  },
  notifIcon: {
    fontSize: 20,
  },
  notifDot: {
    position: "absolute",
    top: 9,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#e05c2e",
    borderWidth: 1.5,
    borderColor: C.bg,
  },

  // ── Farm Card (Dark Green Hero) ─────────────────────────────────────────────
  farmCardWrapper: {
    paddingHorizontal: 16,
    paddingBottom: 4,
  },
  farmCard: {
    backgroundColor: C.cardBg,
    borderRadius: RADIUS.xxl,
    paddingVertical: 24,
    paddingHorizontal: 26,
    overflow: "hidden",
    ...SHADOW.card,
    // subtle inner gradient feel via border
    borderWidth: 1,
    borderColor: "#2e6b28",
  },

  // Farm card label (optional top label)
  farmCardLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: "rgba(255,255,255,0.45)",
    letterSpacing: 1.2,
    textTransform: "uppercase",
    marginBottom: 16,
    
  },

  // Stats row
  farmCardStatsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  farmCardStat: {
    flex: 1,
    alignItems: "center",
  },
  farmCardStatValue: {
    fontSize: 24,
    fontWeight: "800",
    color: "#ffffff",
    letterSpacing: -0.5,
    lineHeight: 30,
  },
  farmCardStatLabel: {
    fontSize: 11,
    fontWeight: "500",
    color: "rgba(255,255,255,0.55)",
    marginTop: 4,
    letterSpacing: 0.3,
  },
  farmCardStatDivider: {
    width: 1,
    height: 36,
    backgroundColor: "rgba(255,255,255,0.15)",
    marginHorizontal: 8,
  },

  // ── Generic Section ─────────────────────────────────────────────────────────
  section: {
    paddingHorizontal: 16,
    paddingTop: 28,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: C.textDark,
    letterSpacing: 0.1,
  },
  seeAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: C.green100,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  seeAllText: {
    fontSize: 12,
    fontWeight: "700",
    color: C.green600,
  },

  // ── Status Badge ────────────────────────────────────────────────────────────
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "700",
  },

  // ── Generic Card Surface ─────────────────────────────────────────────────────
  card: {
    backgroundColor: C.surface,
    borderRadius: RADIUS.md,
    paddingVertical: 14,
    paddingHorizontal: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: C.border,
    ...SHADOW.soft,
  },

  // ── Scroll ──────────────────────────────────────────────────────────────────
  scroll: {
    flex: 1,
  },

  // ── Ticker / horizontal price scroll ────────────────────────────────────────
  tickerScroll: {
    marginTop: 4,
  },
  tickerCard: {
    backgroundColor: C.surface,
    borderRadius: RADIUS.lg,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginRight: 12,
    borderWidth: 1,
    borderColor: C.border,
    minWidth: 120,
    alignItems: "flex-start",
    ...SHADOW.soft,
  },
  tickerName: {
    fontSize: 13,
    fontWeight: "700",
    color: C.textDark,
    marginBottom: 1,
  },
  tickerSinhala: {
    fontSize: 10,
    color: C.textMuted,
    marginBottom: 8,
  },
  tickerPrice: {
    fontSize: 16,
    fontWeight: "800",
    color: C.textDark,
    letterSpacing: -0.3,
  },
  tickerChange: {
    fontSize: 12,
    fontWeight: "700",
    marginTop: 2,
  },
  tickerUnit: {
    fontSize: 10,
    color: C.textLight,
    marginTop: 2,
  },

  // ── Listing Card ─────────────────────────────────────────────────────────────
  listingCard: {
    backgroundColor: C.surface,
    borderRadius: RADIUS.md,
    paddingVertical: 14,
    paddingHorizontal: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: C.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    ...SHADOW.soft,
  },
  listingLeft: {
    flex: 1,
  },
  listingRight: {
    marginLeft: 12,
  },
  listingName: {
    fontSize: 14,
    fontWeight: "700",
    color: C.textDark,
    marginBottom: 3,
  },
  listingQty: {
    fontSize: 12,
    color: C.textSub,
    marginBottom: 3,
  },
  listingViews: {
    fontSize: 11,
    color: C.textMuted,
  },

  // ── Order Card ───────────────────────────────────────────────────────────────
  orderCard: {
    backgroundColor: C.surface,
    borderRadius: RADIUS.md,
    paddingVertical: 14,
    paddingHorizontal: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: C.border,
    ...SHADOW.soft,
  },
  orderTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  orderId: {
    fontSize: 13,
    fontWeight: "700",
    color: C.textDark,
  },
  orderBuyer: {
    fontSize: 12,
    color: C.textSub,
    marginBottom: 6,
  },
  orderBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: C.divider,
    marginTop: 4,
  },
  orderItem: {
    fontSize: 12,
    color: C.textSub,
  },
  orderAmount: {
    fontSize: 14,
    fontWeight: "800",
    color: C.green700,
  },
  orderDate: {
    fontSize: 11,
    color: C.textLight,
    marginTop: 6,
  },

});