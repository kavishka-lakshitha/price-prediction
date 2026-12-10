// components/feedback.js
// Cross-platform feedback and form controls (work the same on Android, iOS and web):
//   • useFeedback().toast("Saved", "success")         small message at the bottom
//   • await useFeedback().confirm({ title, message })  Yes/No dialog, returns true/false
//   • <FormField>  text input with label, hint and an inline error under it
//   • <SelectField> pick one option from a list (with search for long lists)
//   • <QuantityStepper>, <ErrorState>, <InfoBanner>
import React, { createContext, useCallback, useContext, useRef, useState } from "react";
import { View, TouchableOpacity, Modal, FlatList, Animated, StyleSheet, Platform, Pressable } from "react-native";
import { Text, TextInput } from "../i18n/autoTranslate"; // shows the text in Sinhala when Sinhala is selected
import { Ionicons } from "@expo/vector-icons";
import { colors, spacing, radius, fonts, shadow } from "../theme";
import { AppButton } from "./ui";

const FeedbackContext = createContext({ toast: () => {}, confirm: async () => false });
export const useFeedback = () => useContext(FeedbackContext);

const TONES = {
  success: { bg: colors.green700, icon: "checkmark-circle" },
  error: { bg: "#B3261E", icon: "alert-circle" },
  info: { bg: "#1F3B2A", icon: "information-circle" },
};

export function FeedbackProvider({ children }) {
  const [toastState, setToastState] = useState(null);
  const [dialog, setDialog] = useState(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const timer = useRef(null);

  const toast = useCallback((message, tone = "info") => {
    clearTimeout(timer.current);
    setToastState({ message, tone });
    Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: Platform.OS !== "web" }).start();
    timer.current = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 220, useNativeDriver: Platform.OS !== "web" }).start(() => setToastState(null));
    }, tone === "error" ? 4200 : 2800);
  }, [opacity]);

  const confirm = useCallback((opts) => new Promise((resolve) => setDialog({ ...opts, resolve })), []);
  const close = (answer) => { dialog?.resolve(answer); setDialog(null); };
  const tone = TONES[toastState?.tone] || TONES.info;

  return (
    <FeedbackContext.Provider value={{ toast, confirm }}>
      {children}
      {toastState ? (
        <Animated.View pointerEvents="none" style={[s.toastWrap, { opacity }]} accessibilityLiveRegion="polite">
          <View style={[s.toast, { backgroundColor: tone.bg }]} testID="toast">
            <Ionicons name={tone.icon} size={18} color="#fff" />
            <Text style={s.toastText}>{toastState.message}</Text>
          </View>
        </Animated.View>
      ) : null}
      <Modal visible={!!dialog} transparent animationType="fade" onRequestClose={() => close(false)}>
        <View style={s.backdrop}>
          <View style={s.dialog} accessibilityRole="alert">
            {dialog?.icon ? (
              <View style={[s.dialogIcon, dialog.destructive && { backgroundColor: colors.dangerBg }]}>
                <Ionicons name={dialog.icon} size={24} color={dialog.destructive ? colors.danger : colors.green600} />
              </View>
            ) : null}
            <Text style={s.dialogTitle}>{dialog?.title}</Text>
            {dialog?.message ? <Text style={s.dialogMsg}>{dialog.message}</Text> : null}
            <View style={s.dialogBtns}>
              {dialog?.cancelLabel !== null ? (
                <AppButton label={dialog?.cancelLabel || "Cancel"} variant="ghost" onPress={() => close(false)} style={{ flex: 1 }} />
              ) : null}
              <AppButton
                label={dialog?.confirmLabel || "OK"}
                variant={dialog?.destructive ? "danger" : "primary"}
                onPress={() => close(true)}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </FeedbackContext.Provider>
  );
}

// ── Form field with inline error ─────────────────────────────────────────────
export function FormField({ label, error, hint, required, left, right, style, inputStyle, multiline, testID, ...inputProps }) {
  const [focused, setFocused] = useState(false);
  const [show, setShow] = useState(false);
  // Password fields get a show / hide eye button (unless the screen gives its own `right`)
  const eye = inputProps.secureTextEntry && !right ? (
    <TouchableOpacity
      onPress={() => setShow((v) => !v)}
      accessibilityLabel={show ? "Hide password" : "Show password"}
      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
    >
      <Ionicons name={show ? "eye-off-outline" : "eye-outline"} size={19} color={colors.textMuted} />
    </TouchableOpacity>
  ) : null;
  return (
    <View style={[{ marginBottom: spacing.md }, style]}>
      {label ? (
        <Text style={s.label}>
          {label}{required ? <Text style={{ color: colors.danger }}> *</Text> : null}
        </Text>
      ) : null}
      <View style={[s.inputBox, focused && s.inputFocused, !!error && s.inputError, multiline && { alignItems: "flex-start" }]}>
        {left}
        <TextInput
          placeholderTextColor={colors.textLight}
          {...inputProps}
          secureTextEntry={inputProps.secureTextEntry && !show}
          multiline={multiline}
          testID={testID}
          accessibilityLabel={label}
          onFocus={(e) => { setFocused(true); inputProps.onFocus?.(e); }}
          onBlur={(e) => { setFocused(false); inputProps.onBlur?.(e); }}
          style={[s.input, multiline && { minHeight: 84, textAlignVertical: "top", paddingTop: 12 }, inputStyle]}
        />
        {right || eye}
      </View>
      {error ? (
        <View style={s.errRow}>
          <Ionicons name="alert-circle" size={13} color={colors.danger} />
          <Text style={s.errText}>{error}</Text>
        </View>
      ) : hint ? <Text style={s.hint}>{hint}</Text> : null}
    </View>
  );
}

// ── Select one option from a list ────────────────────────────────────────────
export function SelectField({ label, value, options, onChange, placeholder = "Select…", error, required, searchable, style, testID }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const list = searchable && q ? options.filter((o) => o.toLowerCase().includes(q.toLowerCase())) : options;
  return (
    <View style={[{ marginBottom: spacing.md }, style]}>
      {label ? <Text style={s.label}>{label}{required ? <Text style={{ color: colors.danger }}> *</Text> : null}</Text> : null}
      <TouchableOpacity testID={testID} accessibilityRole="button" accessibilityLabel={label} activeOpacity={0.8}
        onPress={() => { setQ(""); setOpen(true); }}
        style={[s.inputBox, { paddingVertical: 13 }, !!error && s.inputError]}>
        <Text style={[s.input, { paddingVertical: 0 }, !value && { color: colors.textLight }]} numberOfLines={1}>{value || placeholder}</Text>
        <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
      </TouchableOpacity>
      {error ? (
        <View style={s.errRow}><Ionicons name="alert-circle" size={13} color={colors.danger} /><Text style={s.errText}>{error}</Text></View>
      ) : null}
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={s.sheetBackdrop} onPress={() => setOpen(false)}>
          <Pressable style={s.sheet} onPress={() => {}}>
            <View style={s.sheetHandle} />
            <Text style={s.sheetTitle}>{label || placeholder}</Text>
            {searchable ? (
              <View style={[s.inputBox, { marginBottom: spacing.sm }]}>
                <Ionicons name="search" size={16} color={colors.textMuted} />
                <TextInput value={q} onChangeText={setQ} placeholder="Search" placeholderTextColor={colors.textLight} style={s.input} autoFocus={Platform.OS === "web"} />
              </View>
            ) : null}
            <FlatList
              data={list}
              keyExtractor={(o) => o}
              style={{ maxHeight: 380 }}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={<Text style={[s.hint, { textAlign: "center", padding: spacing.md }]}>No matches</Text>}
              renderItem={({ item }) => (
                <TouchableOpacity style={s.option} onPress={() => { onChange(item); setOpen(false); }}>
                  <Text style={[s.optionText, item === value && { color: colors.green700, fontFamily: fonts.bold }]}>{item}</Text>
                  {item === value ? <Ionicons name="checkmark" size={18} color={colors.green600} /> : null}
                </TouchableOpacity>
              )}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

// ── − qty + ──────────────────────────────────────────────────────────────────
export function QuantityStepper({ value, onChange, min = 0.5, max = 100000, step = 1, unit = "kg", testID }) {
  const round = (n) => Math.round(n * 100) / 100;
  const dec = () => onChange(round(Math.max(min, value - step)));
  const inc = () => onChange(round(Math.min(max, value + step)));
  return (
    <View style={s.stepper} testID={testID}>
      <TouchableOpacity onPress={dec} disabled={value <= min} style={[s.stepBtn, value <= min && { opacity: 0.4 }]} accessibilityLabel="Decrease quantity">
        <Ionicons name="remove" size={18} color={colors.green700} />
      </TouchableOpacity>
      <Text style={s.stepValue}>{value} {unit}</Text>
      <TouchableOpacity onPress={inc} disabled={value >= max} style={[s.stepBtn, value >= max && { opacity: 0.4 }]} accessibilityLabel="Increase quantity">
        <Ionicons name="add" size={18} color={colors.green700} />
      </TouchableOpacity>
    </View>
  );
}

export function ErrorState({ message, onRetry, style }) {
  return (
    <View style={[s.errorState, style]}>
      <View style={s.errorIcon}><Ionicons name="cloud-offline-outline" size={30} color={colors.danger} /></View>
      <Text style={s.errorTitle}>Something went wrong</Text>
      <Text style={s.errorMsg}>{message}</Text>
      {onRetry ? <AppButton label="Try again" icon="refresh" variant="secondary" size="sm" onPress={onRetry} style={{ marginTop: spacing.md }} /> : null}
    </View>
  );
}

export function InfoBanner({ icon = "information-circle-outline", tone = "info", children, style }) {
  const t = { info: [colors.infoBg, colors.info], warn: [colors.amberBg, colors.amberText], success: [colors.green100, colors.green700], error: [colors.dangerBg, colors.danger] }[tone];
  return (
    <View style={[s.banner, { backgroundColor: t[0] }, style]}>
      <Ionicons name={icon} size={18} color={t[1]} style={{ marginTop: 1 }} />
      <Text style={[s.bannerText, { color: t[1] }]}>{children}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  toastWrap: { position: "absolute", left: 16, right: 16, bottom: 36, alignItems: "center", zIndex: 1000 },
  toast: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 12, borderRadius: radius.md, maxWidth: 480, ...shadow.card },
  toastText: { color: "#fff", fontFamily: fonts.semibold, fontSize: 13.5, flexShrink: 1 },
  backdrop: { flex: 1, backgroundColor: "rgba(8,20,10,0.5)", alignItems: "center", justifyContent: "center", padding: 24 },
  dialog: { width: "100%", maxWidth: 380, backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.xl, ...shadow.hero },
  dialogIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.green100, alignItems: "center", justifyContent: "center", marginBottom: spacing.sm },
  dialogTitle: { fontFamily: fonts.bold, fontSize: 18, color: colors.textDark, marginBottom: 6 },
  dialogMsg: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: colors.textSub },
  dialogBtns: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.lg },
  label: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.textStrong, marginBottom: 6 },
  inputBox: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: 14 },
  inputFocused: { borderColor: colors.green500, backgroundColor: "#FBFDFA" },
  inputError: { borderColor: colors.danger, backgroundColor: "#FFFAFA" },
  input: { flex: 1, fontFamily: fonts.medium, fontSize: 14.5, color: colors.textDark, paddingVertical: 12, outlineStyle: "none" },
  errRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 5 },
  errText: { color: colors.danger, fontFamily: fonts.medium, fontSize: 12, flexShrink: 1 },
  hint: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: 11.5, marginTop: 5 },
  sheetBackdrop: { flex: 1, backgroundColor: "rgba(8,20,10,0.45)", justifyContent: "flex-end" },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: radius.xxl, borderTopRightRadius: radius.xxl, padding: spacing.lg, paddingBottom: 32, maxHeight: "80%" },
  sheetHandle: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: spacing.sm },
  sheetTitle: { fontFamily: fonts.bold, fontSize: 16, color: colors.textDark, marginBottom: spacing.sm },
  option: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.divider },
  optionText: { fontFamily: fonts.medium, fontSize: 14.5, color: colors.textStrong },
  stepper: { flexDirection: "row", alignItems: "center", backgroundColor: colors.green50, borderRadius: radius.pill, padding: 4, alignSelf: "flex-start" },
  stepBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center", ...shadow.soft },
  stepValue: { minWidth: 70, textAlign: "center", fontFamily: fonts.bold, fontSize: 14, color: colors.textDark },
  errorState: { alignItems: "center", padding: spacing.xl },
  errorIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.dangerBg, alignItems: "center", justifyContent: "center", marginBottom: spacing.sm },
  errorTitle: { fontFamily: fonts.bold, fontSize: 16, color: colors.textDark },
  errorMsg: { fontFamily: fonts.regular, fontSize: 13.5, color: colors.textSub, textAlign: "center", marginTop: 4, lineHeight: 20 },
  banner: { flexDirection: "row", gap: 8, padding: spacing.sm, borderRadius: radius.md, alignItems: "flex-start" },
  bannerText: { flex: 1, fontFamily: fonts.medium, fontSize: 12.5, lineHeight: 18 },
});
