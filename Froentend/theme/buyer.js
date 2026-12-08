// theme/buyer.js
// Buyer-side palette. Warm ochre/orange keeps buyer screens visually distinct
// from the farmer's green experience while preserving FreshLanka's natural feel.

import { Platform } from "react-native";
import { radius, fonts, type as baseType, shadow } from "./index";

export const colors = {
  // Brand oranges (green* keys keep legacy buyer screens working)
  green900: "#431407",
  green800: "#7C2D12",
  green700: "#9A3412",
  green600: "#C2410C",
  green500: "#EA580C",
  green400: "#F97316",
  green300: "#FDBA74",
  green200: "#FED7AA",
  green100: "#FFEDD5",
  green50:  "#FFF7ED",

  // Accent
  lime:      "#84CC16",
  amber:     "#D97706",
  amberBg:   "#FFF7ED",
  amberText: "#92400E",

  // Semantic
  danger:    "#D32F2F",
  dangerBg:  "#FDECEA",
  info:      "#1565C0",
  infoBg:    "#E3F2FD",

  // Neutrals
  bg:         "#FFF9F3",
  surface:    "#FFFFFF",
  surfaceAlt: "#FFFCF8",
  border:     "#F2D8C4",
  divider:    "#F7E6D8",

  // Text
  textDark:    "#3B2416",
  textStrong:  "#4A2A16",
  textMid:     "#8A4B2A",
  textSub:     "#7A5A45",
  textMuted:   "#A36B4C",
  textLight:   "#C08A6C",
  onDark:      "#FFFFFF",
  onDarkMuted: "rgba(255,255,255,0.66)",

  // Overlays / gradients
  scrim:    "rgba(59,36,22,0.55)",
  heroFrom: "#7C2D12",
  heroTo:   "#C2410C",
};

export const buyerColors = {
  primary:     "#C2410C",
  primaryDark: "#7C2D12",
  primaryBg:   "#FFF1E8",
  gold:        "#B45309",
  goldLight:   "#FFF7ED",
  bg:          "#FFF9F3",
  card:        "#FFFFFF",
  border:      "#F2D8C4",
  textDark:    "#3B2416",
  textMid:     "#8A4B2A",
  textLight:   "#A36B4C",
};

export const buyerShadow = {
  ...shadow,
  soft: Platform.select({
    ios: { shadowColor: "#7C2D12", shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
    android: { elevation: 2 },
    default: {},
  }),
  card: Platform.select({
    ios: { shadowColor: "#7C2D12", shadowOpacity: 0.12, shadowRadius: 16, shadowOffset: { width: 0, height: 8 } },
    android: { elevation: 5 },
    default: {},
  }),
};

export const type = {
  ...baseType,
  hero: { ...baseType.hero, color: colors.textDark },
  h1: { ...baseType.h1, color: colors.textDark },
  h2: { ...baseType.h2, color: colors.textDark },
  title: { ...baseType.title, color: colors.textDark },
  body: { ...baseType.body, color: colors.textSub },
  bodyMd: { ...baseType.bodyMd, color: colors.textDark },
  label: { ...baseType.label, color: colors.textSub },
  caption: { ...baseType.caption, color: colors.textMuted },
  eyebrow: { ...baseType.eyebrow, color: colors.textMuted },
};

export const theme = { colors, spacing: { xxs: 4, xs: 8, sm: 12, md: 16, lg: 20, xl: 24, xxl: 32, xxxl: 40 }, radius, fonts, type, shadow: buyerShadow };

export default theme;

// Named exports so screens can `import { colors, spacing, radius, fonts, shadow } from "../../theme/buyer"`
// (VegetableList.js crashed before these existed: `fonts` was undefined).
export const spacing = theme.spacing;
export { radius, fonts, buyerShadow as shadow };
