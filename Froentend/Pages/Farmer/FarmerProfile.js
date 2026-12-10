// Pages/Farmer/FarmerProfile.js — view/edit the farmer's account, change password, sign out.
import React, { useEffect, useState } from "react";
import { View, TouchableOpacity, ScrollView, StyleSheet, StatusBar, KeyboardAvoidingView, Platform, ActivityIndicator } from "react-native";
import { Text } from "../../i18n/autoTranslate"; // shows the text in Sinhala when Sinhala is selected
import { Ionicons } from "@expo/vector-icons";
import { colors, spacing, radius, fonts, shadow } from "../../theme";
import { useAuth, useSession } from "../../context/AuthContext";
import { useFeedback, FormField, SelectField, ErrorState } from "../../components/feedback";
import { Loader } from "../../components/ui";
import { farmerApi } from "../../services/api";
import { is, msg, collect, DISTRICTS, normalizeMobile } from "../../utils/validation";

const PRACTICES = ["Organic", "Conventional", "Mixed", "Hydroponic"];

export default function FarmerProfile({ navigation, route }) {
  const session = useSession(route);
  const { signOut, updateUser } = useAuth();
  const { toast, confirm } = useFeedback();
  const [form, setForm] = useState(null);
  const [account, setAccount] = useState(null);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });

  async function load() {
    setError(null);
    try {
      const r = await farmerApi.get("/api/farmers/me", { token: session.token });
      const u = r.data;
      setAccount(u);
      setForm({ firstName: u.first_name || "", lastName: u.last_name || "", mobile: u.mobile || "", district: u.district || "", farmName: u.farm_name || "", practice: u.farming_practice || "" });
    } catch (e) { setError(e.message); }
  }
  useEffect(() => { load(); }, []);

  const set = (k) => (v) => { setForm((f) => ({ ...f, [k]: v })); if (errors[k]) setErrors((e) => ({ ...e, [k]: null })); };

  async function save() {
    const changingPw = !!(pw.current || pw.next || pw.confirm);
    const e = collect([
      ["firstName", is.name(form.firstName), msg.name],
      ["lastName", is.name(form.lastName), msg.name],
      ["mobile", is.mobile(form.mobile), msg.mobile],
      ["district", DISTRICTS.includes(form.district), msg.district],
      ["farmName", form.farmName.trim().length >= 2 && form.farmName.trim().length <= 150, "Farm name must be 2–150 characters."],
      ["currentPassword", !changingPw || pw.current.length > 0, "Enter your current password."],
      ["newPassword", !changingPw || is.password(pw.next), msg.password],
      ["confirmPassword", !changingPw || pw.next === pw.confirm, "Passwords do not match."],
    ]);
    setErrors(e);
    if (Object.keys(e).length) { toast("Please fix the highlighted fields.", "error"); return; }
    setSaving(true);
    try {
      const body = { firstName: form.firstName.trim(), lastName: form.lastName.trim(), mobile: normalizeMobile(form.mobile), district: form.district, farmName: form.farmName.trim(), practice: form.practice || undefined };
      if (changingPw) { body.currentPassword = pw.current; body.newPassword = pw.next; }
      const r = await farmerApi.put("/api/farmers/me", body, { token: session.token });
      setAccount(r.data);
      updateUser(r.data);
      setPw({ current: "", next: "", confirm: "" });
      toast(changingPw ? "Profile and password updated." : "Profile updated.", "success");
    } catch (err) {
      if (err.fields) setErrors(err.fields);
      toast(err.message, "error");
    } finally { setSaving(false); }
  }

  async function logout() {
    const ok = await confirm({ title: "Sign out?", message: "You will need to sign in again to manage your farm.", confirmLabel: "Sign out", destructive: true, icon: "log-out-outline" });
    if (!ok) return;
    await signOut();
    navigation.reset({ index: 0, routes: [{ name: "OpenPage" }] });
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <StatusBar barStyle="dark-content" />
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.iconBtn} accessibilityLabel="Back"><Ionicons name="arrow-back" size={20} color={colors.textStrong} /></TouchableOpacity>
        <Text style={s.title}>My Profile</Text>
      </View>
      {error ? (
        // Profile could not load — still let the farmer sign out
        <View style={{ flex: 1, padding: spacing.lg }}>
          <ErrorState message={error} onRetry={load} />
          <TouchableOpacity style={s.logout} onPress={logout} testID="farmer-logout-error">
            <Ionicons name="log-out-outline" size={18} color={colors.danger} /><Text style={s.logoutText}>Sign out</Text>
          </TouchableOpacity>
        </View>
      ) : !form ? <Loader label="Loading profile…" /> : (
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
          <View style={s.hero}>
            <View style={s.avatar}><Text style={s.avatarText}>{(account.first_name?.[0] || "F") + (account.last_name?.[0] || "")}</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={s.heroName}>{account.first_name} {account.last_name}</Text>
              <Text style={s.heroMeta}>{account.email}</Text>
              <Text style={s.heroMeta}>NIC {account.nic}{account.created_at ? ` · member since ${new Date(account.created_at).getFullYear()}` : ""}</Text>
            </View>
          </View>

          <View style={s.card}>
            <Text style={s.cardTitle}>Farm details</Text>
            <View style={{ flexDirection: "row", gap: spacing.sm }}>
              <FormField style={{ flex: 1 }} label="First name" required value={form.firstName} onChangeText={set("firstName")} maxLength={50} error={errors.firstName} />
              <FormField style={{ flex: 1 }} label="Last name" required value={form.lastName} onChangeText={set("lastName")} maxLength={50} error={errors.lastName} />
            </View>
            <FormField label="Farm name" required value={form.farmName} onChangeText={set("farmName")} maxLength={150} error={errors.farmName} />
            <FormField label="Mobile" required value={form.mobile} onChangeText={(v) => set("mobile")(v.replace(/[^\d+\s-]/g, ""))} keyboardType="phone-pad" maxLength={15} error={errors.mobile} />
            <SelectField label="District" required value={form.district} options={DISTRICTS} onChange={set("district")} searchable error={errors.district} />
            <SelectField label="Farming practice" value={form.practice} options={PRACTICES} onChange={set("practice")} style={{ marginBottom: 0 }} />
          </View>

          <View style={s.card}>
            <Text style={s.cardTitle}>Change password <Text style={s.optional}>(optional)</Text></Text>
            <FormField label="Current password" value={pw.current} onChangeText={(v) => setPw({ ...pw, current: v })} secureTextEntry error={errors.currentPassword} />
            <FormField label="New password" value={pw.next} onChangeText={(v) => setPw({ ...pw, next: v })} secureTextEntry error={errors.newPassword} hint={msg.password} />
            <FormField label="Confirm new password" value={pw.confirm} onChangeText={(v) => setPw({ ...pw, confirm: v })} secureTextEntry error={errors.confirmPassword} style={{ marginBottom: 0 }} />
          </View>

          <TouchableOpacity style={[s.primary, saving && { opacity: 0.6 }]} onPress={save} disabled={saving}>
            {saving ? <ActivityIndicator color="#fff" /> : <><Ionicons name="save-outline" size={18} color="#fff" /><Text style={s.primaryText}>Save changes</Text></>}
          </TouchableOpacity>
          <TouchableOpacity style={s.logout} onPress={logout} testID="farmer-logout">
            <Ionicons name="log-out-outline" size={18} color={colors.danger} /><Text style={s.logoutText}>Sign out</Text>
          </TouchableOpacity>
        </ScrollView>
      )}
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: 52, paddingBottom: spacing.sm },
  iconBtn: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center", ...shadow.soft },
  title: { fontFamily: fonts.bold, fontSize: 20, color: colors.textDark },
  hero: { flexDirection: "row", alignItems: "center", gap: spacing.md, backgroundColor: colors.green800, borderRadius: radius.xl, padding: spacing.lg, marginBottom: spacing.md },
  avatar: { width: 58, height: 58, borderRadius: 29, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#fff", fontFamily: fonts.extrabold, fontSize: 20 },
  heroName: { color: "#fff", fontFamily: fonts.bold, fontSize: 17 },
  heroMeta: { color: "rgba(255,255,255,0.72)", fontFamily: fonts.regular, fontSize: 12 },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.md, ...shadow.soft },
  cardTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.textDark, marginBottom: spacing.sm },
  optional: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted },
  primary: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: colors.green600, borderRadius: radius.md, paddingVertical: 15 },
  primaryText: { color: "#fff", fontFamily: fonts.bold, fontSize: 15 },
  logout: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: spacing.md, paddingVertical: 14, borderRadius: radius.md, backgroundColor: colors.dangerBg },
  logoutText: { color: colors.danger, fontFamily: fonts.bold, fontSize: 14.5 },
});
