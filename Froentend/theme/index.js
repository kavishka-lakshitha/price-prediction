// theme/index.js
// ─────────────────────────────────────────────────────────────────────────────
// FreshLanka single source of truth for design tokens.
// Every screen should import from here instead of hardcoding colors/spacing.
// ─────────────────────────────────────────────────────────────────────────────

import { Platform } from "react-native";

// ── Color palette ────────────────────────────────────────────────────────────
export const colors = {
  // Brand greens
  green900: "#0E2A0B",
  green800: "#17401A",
  green700: "#205C2B",
  green600: "#2E7D32",
  green500: "#43A047",
  green400: "#66BB6A",
  green300: "#A5D6A7",
  green200: "#C8E6C9",
  green100: "#E8F5E9",
  green50:  "#F1F8F0",

  // Accent
  lime:      "#8BC34A",
  amber:     "#F9A825",
  amberBg:   "#FFF8E1",
  amberText: "#8D6E00",

  // Semantic
  danger:    "#D32F2F",
  dangerBg:  "#FDECEA",
  info:      "#1565C0",
  infoBg:    "#E3F2FD",

  // Neutrals
  bg:      "#F6F8F4", // app background
  surface: "#FFFFFF",
  surfaceAlt: "#FAFBF8",
  border:  "#E4EAE0",
  divider: "#EEF2EB",

  // Text
  textDark:  "#12241B",
  textStrong:"#1C3D22",
  textMid:   "#4A6741",
  textSub:   "#5F7263",
  textMuted: "#8AA08C",
  textLight: "#A7B8A6",
  onDark:    "#FFFFFF",
  onDarkMuted: "rgba(255,255,255,0.62)",

  // Overlays / gradients (approximate)
  scrim: "rgba(10,26,12,0.55)",
  heroFrom: "#14381A",
  heroTo:   "#2E6B28",
};

// ── Spacing scale (4pt grid) ─────────────────────────────────────────────────
export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 40,
};

// ── Corner radii ─────────────────────────────────────────────────────────────
export const radius = {
  xs: 8,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 22,
  xxl: 28,
  pill: 999,
};

// ── Font family names (loaded once via theme/fonts.js) ───────────────────────
export const fonts = {
  regular:  "Poppins_400Regular",
  medium:   "Poppins_500Medium",
  semibold: "Poppins_600SemiBold",
  bold:     "Poppins_700Bold",
  extrabold:"Poppins_800ExtraBold",
};

// ── Typography presets ───────────────────────────────────────────────────────
export const type = {
  hero:    { fontFamily: fonts.extrabold, fontSize: 30, lineHeight: 36, color: colors.textDark, letterSpacing: -0.4 },
  h1:      { fontFamily: fonts.bold,      fontSize: 22, lineHeight: 28, color: colors.textDark, letterSpacing: -0.2 },
  h2:      { fontFamily: fonts.bold,      fontSize: 18, lineHeight: 24, color: colors.textDark },
  title:   { fontFamily: fonts.semibold,  fontSize: 15, lineHeight: 21, color: colors.textDark },
  body:    { fontFamily: fonts.regular,   fontSize: 14, lineHeight: 21, color: colors.textSub },
  bodyMd:  { fontFamily: fonts.medium,    fontSize: 14, lineHeight: 20, color: colors.textDark },
  label:   { fontFamily: fonts.semibold,  fontSize: 12, lineHeight: 16, color: colors.textSub },
  caption: { fontFamily: fonts.regular,   fontSize: 11, lineHeight: 15, color: colors.textMuted },
  eyebrow: { fontFamily: fonts.semibold,  fontSize: 11, lineHeight: 14, color: colors.textMuted, letterSpacing: 1.1, textTransform: "uppercase" },
};

// ── Shadows / elevation ──────────────────────────────────────────────────────
export const shadow = {
  none: {},
  soft: Platform.select({
    ios: { shadowColor: "#14381A", shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
    android: { elevation: 2 },
    default: {},
  }),
  card: Platform.select({
    ios: { shadowColor: "#10270F", shadowOpacity: 0.12, shadowRadius: 16, shadowOffset: { width: 0, height: 8 } },
    android: { elevation: 5 },
    default: {},
  }),
  hero: Platform.select({
    ios: { shadowColor: "#0E2A0B", shadowOpacity: 0.28, shadowRadius: 22, shadowOffset: { width: 0, height: 12 } },
    android: { elevation: 10 },
    default: {},
  }),
};

// ── Convenience aggregate + helper ───────────────────────────────────────────
export const theme = { colors, spacing, radius, fonts, type, shadow };

export default theme;
