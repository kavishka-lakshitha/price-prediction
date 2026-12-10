// components/ui.js
// ─────────────────────────────────────────────────────────────────────────────
// Small, reusable UI primitives for FreshLanka. Every screen should build from
// these so spacing, colours and typography stay consistent across the app.
// ─────────────────────────────────────────────────────────────────────────────

import React from "react";
import { View, TouchableOpacity, ActivityIndicator, Image, StatusBar as RNStatusBar, Platform, StyleSheet } from "react-native";
import { Text } from "../i18n/autoTranslate"; // shows the text in Sinhala when Sinhala is selected
import { Ionicons } from "@expo/vector-icons";
import { colors, spacing, radius, type, shadow } from "../theme";

export const STATUS_TOP =
  Platform.OS === "ios" ? 52 : (RNStatusBar.currentHeight || 24) + 6;

// ── Screen ────────────────────────────────────────────────────────────────────
export function Screen({ children, style, bg = colors.bg }) {
  return <View style={[styles.screen, { backgroundColor: bg }, style]}>{children}</View>;
}

// ── AppBar ────────────────────────────────────────────────────────────────────
export function AppBar({ title, subtitle, onBack, right, style }) {
  return (
    <View style={[styles.appBar, style]}>
      {onBack ? (
        <TouchableOpacity onPress={onBack} style={styles.iconBtn} activeOpacity={0.7}>
          <Ionicons name="arrow-back" size={20} color={colors.textStrong} />
        </TouchableOpacity>
      ) : null}
      <View style={{ flex: 1 }}>
        {title ? <Text style={styles.appBarTitle} numberOfLines={1}>{title}</Text> : null}
        {subtitle ? <Text style={styles.appBarSub} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {right ? <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>{right}</View> : null}
    </View>
  );
}

// ── Card ──────────────────────────────────────────────────────────────────────
export function Card({ children, style, padded = true, elevation = "soft" }) {
  return (
    <View
      style={[
        styles.card,
        padded && { padding: spacing.md },
        shadow[elevation] || shadow.soft,
        style,
      ]}
    >
      {children}
    </View>
  );
}

// ── Button ────────────────────────────────────────────────────────────────────
const buttonTones = {
  primary:   { bg: colors.green600, fg: colors.onDark, border: "transparent" },
  secondary: { bg: colors.green100, fg: colors.green700, border: "transparent" },
  outline:   { bg: "transparent",   fg: colors.green700, border: colors.green600 },
  ghost:     { bg: "transparent",   fg: colors.textSub, border: "transparent" },
  danger:    { bg: colors.danger,   fg: colors.onDark, border: "transparent" },
  dark:      { bg: colors.green800, fg: colors.onDark, border: "transparent" },
};

export function AppButton({
  label,
  onPress,
  variant = "primary",
  size = "md",
  icon,
  iconRight,
  loading = false,
  disabled = false,
  fullWidth = false,
  style,
  textStyle,
}) {
  const tone = buttonTones[variant] || buttonTones.primary;
  const sizing =
    size === "sm"
      ? { paddingVertical: 9, paddingHorizontal: spacing.md, fontSize: 13 }
      : size === "lg"
      ? { paddingVertical: 16, paddingHorizontal: spacing.xl, fontSize: 16 }
      : { paddingVertical: 13, paddingHorizontal: spacing.lg, fontSize: 14 };

  const isDisabled = disabled || loading;

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={isDisabled ? undefined : onPress}
      style={[
        styles.btn,
        {
          backgroundColor: tone.bg,
          borderColor: tone.border,
          borderWidth: tone.border === "transparent" ? 0 : 1.5,
          paddingVertical: sizing.paddingVertical,
          paddingHorizontal: sizing.paddingHorizontal,
          opacity: isDisabled ? 0.55 : 1,
        },
        fullWidth && { width: "100%" },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={tone.fg} size="small" />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={sizing.fontSize + 3} color={tone.fg} style={{ marginRight: 6 }} /> : null}
          {label ? (
            <Text style={[{ color: tone.fg, fontFamily: type.title.fontFamily, fontSize: sizing.fontSize }, textStyle]}>
              {label}
            </Text>
          ) : null}
          {iconRight ? <Ionicons name={iconRight} size={sizing.fontSize + 3} color={tone.fg} style={{ marginLeft: 6 }} /> : null}
        </>
      )}
    </TouchableOpacity>
  );
}

// ── IconButton ────────────────────────────────────────────────────────────────
export function IconButton({ name, onPress, color = colors.green700, bg = colors.green100, size = 18, style }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.75} style={[styles.iconBtnSolid, { backgroundColor: bg }, style]}>
      <Ionicons name={name} size={size} color={color} />
    </TouchableOpacity>
  );
}

// ── Badge ─────────────────────────────────────────────────────────────────────
const badgeTones = {
  neutral: { bg: "#EDF2EC", fg: colors.textSub },
  success: { bg: colors.green100, fg: colors.green700 },
  warning: { bg: colors.amberBg, fg: colors.amberText },
  danger:  { bg: colors.dangerBg, fg: colors.danger },
  info:    { bg: colors.infoBg, fg: colors.info },
};

export function Badge({ label, tone = "neutral", style, textStyle }) {
  const t = badgeTones[tone] || badgeTones.neutral;
  return (
    <View style={[{ backgroundColor: t.bg, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill }, style]}>
      <Text style={[{ fontFamily: type.label.fontFamily, fontSize: 11, color: t.fg }, textStyle]}>{label}</Text>
    </View>
  );
}

// ── SectionHeader ─────────────────────────────────────────────────────────────
export function SectionHeader({ icon = "leaf-outline", title, actionLabel = "See All", onAction, style }) {
  return (
    <View style={[styles.sectionHeader, style]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
        <View style={styles.sectionIcon}>
          <Ionicons name={icon} size={18} color={colors.green600} />
        </View>
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {onAction ? (
        <TouchableOpacity onPress={onAction} style={styles.seeAll} activeOpacity={0.7}>
          <Text style={styles.seeAllText}>{actionLabel}</Text>
          <Ionicons name="chevron-forward" size={13} color={colors.green700} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

// ── StatTile ──────────────────────────────────────────────────────────────────
export function StatTile({ icon, value, label, tone = "success", style }) {
  const t = badgeTones[tone] || badgeTones.success;
  return (
    <View style={[styles.statTile, style]}>
      {icon ? (
        <View style={[styles.statIcon, { backgroundColor: t.bg }]}>
          <Ionicons name={icon} size={16} color={t.fg} />
        </View>
      ) : null}
      <Text style={styles.statValue} numberOfLines={1}>{value}</Text>
      <Text style={styles.statLabel} numberOfLines={1}>{label}</Text>
    </View>
  );
}

// ── EmptyState ────────────────────────────────────────────────────────────────
export function EmptyState({ icon = "sprout-outline", title, message, actionLabel, onAction, style }) {
  return (
    <View style={[styles.empty, style]}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={34} color={colors.green500} />
      </View>
      {title ? <Text style={styles.emptyTitle}>{title}</Text> : null}
      {message ? <Text style={styles.emptyMsg}>{message}</Text> : null}
      {onAction && actionLabel ? (
        <AppButton label={actionLabel} onPress={onAction} variant="secondary" size="sm" style={{ marginTop: spacing.md }} />
      ) : null}
    </View>
  );
}

// ── Loader ────────────────────────────────────────────────────────────────────
export function Loader({ label, style }) {
  return (
    <View style={[styles.loader, style]}>
      <ActivityIndicator size="large" color={colors.green600} />
      {label ? <Text style={styles.loaderLabel}>{label}</Text> : null}
    </View>
  );
}

// ── AppImage (remote/local with graceful icon fallback) ───────────────────────
export function AppImage({ source, style, fallbackIcon = "image-outline", radius: r = radius.md, overlay = false }) {
  const [failed, setFailed] = React.useState(false);
  const uri = typeof source === "string" ? { uri: source } : source;

  if (!uri || failed) {
    return (
      <View style={[styles.imgFallback, { borderRadius: r }, style]}>
        <Ionicons name={fallbackIcon} size={30} color={colors.green400} />
      </View>
    );
  }
  return (
    <View style={[{ borderRadius: r, overflow: "hidden" }, style]}>
      <Image
        source={uri}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
        onError={() => setFailed(true)}
      />
      {overlay ? <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]} /> : null}
    </View>
  );
}

// ── Divider ───────────────────────────────────────────────────────────────────
export function Divider({ style }) {
  return <View style={[styles.divider, style]} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },

  appBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: STATUS_TOP,
    paddingBottom: spacing.sm,
  },
  appBarTitle: { fontFamily: type.h2.fontFamily, fontSize: 18, color: colors.textDark },
  appBarSub: { fontFamily: type.body.fontFamily, fontSize: 12, color: colors.textMuted, marginTop: 1 },

  iconBtn: {
    width: 38, height: 38, borderRadius: radius.md,
    backgroundColor: colors.surface, alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderColor: colors.border, ...shadow.soft,
  },
  iconBtnSolid: {
    width: 40, height: 40, borderRadius: radius.md,
    alignItems: "center", justifyContent: "center",
  },

  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },

  btn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.sm,
  },
  sectionIcon: {
    width: 36, height: 36, borderRadius: radius.sm,
    backgroundColor: colors.green100, alignItems: "center", justifyContent: "center",
  },
  sectionTitle: { fontFamily: type.h2.fontFamily, fontSize: 16, color: colors.textDark },
  seeAll: {
    flexDirection: "row", alignItems: "center", gap: 2,
    backgroundColor: colors.green100, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill,
  },
  seeAllText: { fontFamily: type.label.fontFamily, fontSize: 12, color: colors.green700 },

  statTile: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    alignItems: "center",
  },
  statIcon: {
    width: 32, height: 32, borderRadius: radius.sm,
    alignItems: "center", justifyContent: "center", marginBottom: 6,
  },
  statValue: { fontFamily: type.h2.fontFamily, fontSize: 18, color: colors.textDark },
  statLabel: { fontFamily: type.label.fontFamily, fontSize: 10, color: colors.textMuted, marginTop: 2 },

  empty: { alignItems: "center", paddingVertical: spacing.xl, paddingHorizontal: spacing.lg },
  emptyIcon: {
    width: 68, height: 68, borderRadius: radius.pill,
    backgroundColor: colors.green50, alignItems: "center", justifyContent: "center", marginBottom: spacing.sm,
    borderWidth: 1, borderColor: colors.green100,
  },
  emptyTitle: { fontFamily: type.title.fontFamily, fontSize: 15, color: colors.textDark, textAlign: "center" },
  emptyMsg: { fontFamily: type.body.fontFamily, fontSize: 13, color: colors.textMuted, textAlign: "center", marginTop: 4, lineHeight: 19 },

  loader: { alignItems: "center", justifyContent: "center", paddingVertical: spacing.xl },
  loaderLabel: { fontFamily: type.body.fontFamily, fontSize: 13, color: colors.textMuted, marginTop: spacing.sm },

  imgFallback: {
    backgroundColor: colors.green50,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.green100,
  },

  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.divider },
});

export default {
  Screen, AppBar, Card, AppButton, IconButton, Badge, SectionHeader,
  StatTile, EmptyState, Loader, AppImage, Divider, STATUS_TOP,
};
