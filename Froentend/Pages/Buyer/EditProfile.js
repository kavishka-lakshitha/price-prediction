// Pages/Buyer/EditProfile.js
import React, { useState, useEffect } from "react";
import { View, ScrollView, TouchableOpacity, StatusBar, ActivityIndicator, StyleSheet } from "react-native";
import { Text, TextInput, Alert } from "../../i18n/autoTranslate"; // shows the text in Sinhala when Sinhala is selected
import {
  useFonts, Poppins_400Regular, Poppins_500Medium,
  Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold,
} from "@expo-google-fonts/poppins";
import { Ionicons } from "@expo/vector-icons";
import { BASE_URL } from "../../config";
import { useSession, useAuth } from "../../context/AuthContext";
import { useFeedback } from "../../components/feedback";
import { is, msg, normalizeMobile, DISTRICTS } from "../../utils/validation";
import { buyerColors } from "../../theme/buyer";

const THEME = {
  ...buyerColors,
  red:"#c0392b", redBg:"#fdecea",
};

const SRI_LANKA_DISTRICTS = DISTRICTS; // all 25 districts (shared list)

// ─── INPUT FIELD ─────────────────────────────────────────────────────────────
function Field({ label, value, onChange, placeholder, keyboardType, secure, icon, editable = true }) {
  const [focused, setFocused] = useState(false);
  const [show, setShow]       = useState(false);

  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={[
        styles.inputBox,
        focused && styles.inputBoxFocused,
        !editable && styles.inputBoxDisabled,
      ]}>
        {icon && <Ionicons name={icon} size={18} color={focused ? THEME.primary : THEME.textLight} />}
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor={THEME.textLight}
          keyboardType={keyboardType || "default"}
          secureTextEntry={secure && !show}
          editable={editable}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        {secure && (
          <TouchableOpacity onPress={() => setShow(s => !s)}>
            <Ionicons name={show ? "eye-outline" : "eye-off-outline"} size={18} color={THEME.textLight} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

// ─── DISTRICT PICKER ─────────────────────────────────────────────────────────
function DistrictPicker({ value, onChange }) {
  const [open, setOpen] = useState(false);

  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>District</Text>
      <TouchableOpacity
        style={[styles.inputBox, open && styles.inputBoxFocused]}
        onPress={() => setOpen(o => !o)}
        activeOpacity={0.8}
      >
        <Ionicons name="map-outline" size={18} color={open ? THEME.primary : THEME.textLight} />
        <Text style={[styles.input, { paddingVertical: 0, color: value ? THEME.textDark : THEME.textLight }]}>
          {value || "Select district"}
        </Text>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={16} color={THEME.textLight} />
      </TouchableOpacity>

      {open && (
        <View style={styles.dropDown}>
          <ScrollView style={{ maxHeight: 200 }} nestedScrollEnabled showsVerticalScrollIndicator={false}>
            {SRI_LANKA_DISTRICTS.map(d => (
              <TouchableOpacity
                key={d}
                style={[styles.dropItem, value === d && styles.dropItemActive]}
                onPress={() => { onChange(d); setOpen(false); }}
              >
                <Text style={[styles.dropItemText, value === d && styles.dropItemTextActive]}>
                  {d}
                </Text>
                {value === d && <Ionicons name="checkmark" size={14} color={THEME.primary} />}
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

// ─── MAIN COMPONENT ───────────────────────────────────────────────────────────
export default function EditProfile({ navigation, route }) {
  const { token, buyerId } = useSession(route);
  const { updateUser } = useAuth();
  const { toast } = useFeedback();

  const [form, setForm] = useState({
    firstName: "", lastName: "", mobile: "",
    district: "", email: "",
    currentPassword: "", newPassword: "", confirmPassword: "",
  });
  const [loading,  setLoading]  = useState(true);
  const [saving,   setSaving]   = useState(false);
  const [errors,   setErrors]   = useState({});

  const [fontsLoaded] = useFonts({
    Poppins_400Regular, Poppins_500Medium,
    Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold,
  });

  useEffect(() => { fetchProfile(); }, []);

  // ─── FETCH ──────────────────────────────────────────────────────────────────
  async function fetchProfile() {
    try {
      const res  = await fetch(`${BASE_URL}/buyers/${buyerId}/profile`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        const p = data.data;
        setForm(f => ({
          ...f,
          firstName: p.first_name  || "",
          lastName:  p.last_name   || "",
          mobile:    p.mobile      || "",
          district:  p.district    || "",
          email:     p.email       || "",
        }));
      } else {
        Alert.alert("Error", data.error || "Could not load profile");
      }
    } catch (err) {
      Alert.alert("Error", "Network error: " + err.message);
    } finally {
      setLoading(false);
    }
  }

  // ─── VALIDATE ───────────────────────────────────────────────────────────────
  function validate() {
    const e = {};
    if (!is.name(form.firstName)) e.firstName = msg.name;
    if (form.lastName.trim() && !is.name(form.lastName)) e.lastName = msg.name;
    if (!is.mobile(form.mobile)) e.mobile = msg.mobile;
    if (form.district && !DISTRICTS.includes(form.district)) e.district = msg.district;
    if (form.newPassword && !is.password(form.newPassword))
      e.newPassword = msg.password;
    if (form.newPassword && form.newPassword !== form.confirmPassword)
      e.confirmPassword = "Passwords do not match";
    if (form.newPassword && !form.currentPassword)
      e.currentPassword = "Enter current password to change password";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  // ─── SAVE ───────────────────────────────────────────────────────────────────
  async function handleSave() {
    if (!validate()) return;
    setSaving(true);

    // Build payload - only send password fields if user filled them
    const payload = {
      firstName: form.firstName.trim(),
      lastName:  form.lastName.trim(),
      mobile:     normalizeMobile(form.mobile),
      district:   form.district,
    };
    if (form.newPassword) {
      payload.currentPassword = form.currentPassword;
      payload.newPassword     = form.newPassword;
    }

    try {
      const res  = await fetch(`${BASE_URL}/buyers/${buyerId}/profile`, {
        method:  "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization:  `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (data.success) {
        updateUser(data.data);          // keep the saved session in step
        toast("Your profile has been saved.", "success");
        navigation.goBack();
      } else if (data.fields) {
        setErrors(data.fields);
      } else {
        Alert.alert("Could not save", data.error || "Could not save changes");
      }
    } catch {
      Alert.alert("Error", "Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  const set = key => val => {
    setForm(f => ({ ...f, [key]: val }));
    if (errors[key]) setErrors(e => ({ ...e, [key]: undefined }));
  };

  // ─── LOADING ────────────────────────────────────────────────────────────────
  if (!fontsLoaded || loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color={THEME.primary} />
        <Text style={{ fontFamily:"Poppins_500Medium", color: THEME.textLight, marginTop: 10 }}>
          Loading profile...
        </Text>
      </View>
    );
  }

  // ─── UI ─────────────────────────────────────────────────────────────────────
  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={THEME.bg} />

      {/* ── HEADER ──────────────────────────────────────────────────────── */}
      <View style={styles.header}>
        <TouchableOpacity accessibilityLabel="Back" onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={THEME.textDark} />
        </TouchableOpacity>
        <View>
          <Text style={styles.headerTitle}>Edit Profile</Text>
          <Text style={styles.headerSub}>Update your information</Text>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>

        {/* ── AVATAR INITIALS ─────────────────────────────────────────── */}
        <View style={styles.avatarWrap}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {(form.firstName[0] || "?").toUpperCase()}
              {(form.lastName[0]  || "").toUpperCase()}
            </Text>
          </View>
          <Text style={styles.avatarName}>
            {form.firstName} {form.lastName}
          </Text>
          <Text style={styles.avatarEmail}>{form.email}</Text>
        </View>

        {/* ── PERSONAL INFO ───────────────────────────────────────────── */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Personal Information</Text>

          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Field
                label="First Name" value={form.firstName}
                onChange={set("firstName")} placeholder="First name"
                icon="person-outline"
              />
              {errors.firstName && <Text style={styles.errorText}>{errors.firstName}</Text>}
            </View>
            <View style={{ width: 12 }} />
            <View style={{ flex: 1 }}>
              <Field
                label="Last Name" value={form.lastName}
                onChange={set("lastName")} placeholder="Last name"
                icon="person-outline"
              />
            </View>
          </View>

          <Field
            label="Email (cannot change)" value={form.email}
            onChange={() => {}} placeholder="Email"
            icon="mail-outline" editable={false}
          />

          <Field
            label="Mobile Number" value={form.mobile}
            onChange={set("mobile")} placeholder="07X XXXXXXX"
            icon="call-outline" keyboardType="phone-pad"
          />
          {errors.mobile && <Text style={styles.errorText}>{errors.mobile}</Text>}

          <DistrictPicker value={form.district} onChange={set("district")} />
        </View>

        {/* ── CHANGE PASSWORD ─────────────────────────────────────────── */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Change Password</Text>
          <Text style={styles.sectionSub}>Leave blank to keep current password</Text>

          <Field
            label="Current Password" value={form.currentPassword}
            onChange={set("currentPassword")} placeholder="Enter current password"
            icon="lock-closed-outline" secure
          />
          {errors.currentPassword && <Text style={styles.errorText}>{errors.currentPassword}</Text>}

          <Field
            label="New Password" value={form.newPassword}
            onChange={set("newPassword")} placeholder="Min. 6 characters"
            icon="lock-open-outline" secure
          />
          {errors.newPassword && <Text style={styles.errorText}>{errors.newPassword}</Text>}

          <Field
            label="Confirm New Password" value={form.confirmPassword}
            onChange={set("confirmPassword")} placeholder="Repeat new password"
            icon="checkmark-circle-outline" secure
          />
          {errors.confirmPassword && <Text style={styles.errorText}>{errors.confirmPassword}</Text>}
        </View>

        {/* ── SAVE BUTTON ─────────────────────────────────────────────── */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleSave}
          disabled={saving}
          style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
        >
          {saving
            ? <ActivityIndicator color="#fff" />
            : <>
                <Ionicons name="checkmark-circle-outline" size={20} color="#fff" />
                <Text style={styles.saveBtnText}>Save Changes</Text>
              </>
          }
        </TouchableOpacity>

        {/* ── CANCEL ──────────────────────────────────────────────────── */}
        <TouchableOpacity accessibilityLabel="Back"
          onPress={() => navigation.goBack()}
          style={styles.cancelBtn}
        >
          <Text style={styles.cancelText}>Cancel</Text>
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

// ─── STYLES ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.bg },

  loader: {
    flex: 1, alignItems:"center", justifyContent:"center", backgroundColor: THEME.bg,
  },

  header: {
    flexDirection:"row", alignItems:"center",
    paddingHorizontal: 20, paddingTop: 52, paddingBottom: 16, gap: 12,
  },
  backBtn:     { marginRight: 4 },
  headerTitle: { fontSize: 20, fontFamily:"Poppins_800ExtraBold", color: THEME.textDark },
  headerSub:   { fontSize: 12, fontFamily:"Poppins_400Regular",   color: THEME.textLight },

  scroll: { paddingHorizontal: 20, paddingBottom: 40 },

  avatarWrap: { alignItems:"center", marginBottom: 24, marginTop: 8 },
  avatar: {
    width: 72, height: 72, borderRadius: 36,
    backgroundColor: THEME.primary,
    alignItems:"center", justifyContent:"center",
    marginBottom: 10,
  },
  avatarText:  { fontSize: 24, fontFamily:"Poppins_700Bold", color:"#fff" },
  avatarName:  { fontSize: 16, fontFamily:"Poppins_700Bold", color: THEME.textDark },
  avatarEmail: { fontSize: 12, fontFamily:"Poppins_400Regular", color: THEME.textLight, marginTop: 2 },

  section: {
    backgroundColor: THEME.card, borderRadius: 18,
    padding: 16, marginBottom: 16,
    borderWidth: 1, borderColor: THEME.border,
  },
  sectionTitle: { fontSize: 14, fontFamily:"Poppins_700Bold", color: THEME.textDark, marginBottom: 4 },
  sectionSub:   { fontSize: 12, fontFamily:"Poppins_400Regular", color: THEME.textLight, marginBottom: 12 },

  row: { flexDirection:"row" },

  fieldWrap:  { marginBottom: 14 },
  fieldLabel: { fontSize: 12, fontFamily:"Poppins_600SemiBold", color: THEME.textDark, marginBottom: 6 },
  inputBox: {
    flexDirection:"row", alignItems:"center",
    backgroundColor:"#fafafa", borderRadius: 14,
    borderWidth: 1.5, borderColor: THEME.border,
    paddingHorizontal: 14, paddingVertical: 11, gap: 10,
  },
  inputBoxFocused:  { borderColor: THEME.primary, backgroundColor:"#fff" },
  inputBoxDisabled: { backgroundColor:"#f0f0f0", opacity: 0.7 },
  input: {
    flex: 1, fontSize: 14,
    fontFamily:"Poppins_400Regular", color: THEME.textDark,
  },

  // District dropdown
  dropDown: {
    backgroundColor: THEME.card, borderRadius: 12,
    borderWidth: 1, borderColor: THEME.border,
    marginTop: 4, overflow:"hidden",
    elevation: 4, shadowColor:"#000",
    shadowOpacity: 0.08, shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  dropItem: {
    flexDirection:"row", justifyContent:"space-between",
    alignItems:"center", paddingHorizontal: 16, paddingVertical: 11,
    borderBottomWidth: 0.5, borderBottomColor: THEME.border,
  },
  dropItemActive:     { backgroundColor: THEME.primaryBg },
  dropItemText:       { fontSize: 13, fontFamily:"Poppins_400Regular", color: THEME.textDark },
  dropItemTextActive: { fontFamily:"Poppins_600SemiBold", color: THEME.primary },

  errorText: { fontSize: 11, fontFamily:"Poppins_500Medium", color: THEME.red, marginTop: -10, marginBottom: 8 },

  saveBtn: {
    backgroundColor: THEME.primary, borderRadius: 16,
    paddingVertical: 15, flexDirection:"row",
    alignItems:"center", justifyContent:"center",
    gap: 8, marginBottom: 12,
  },
  saveBtnDisabled: { backgroundColor: THEME.textLight },
  saveBtnText:  { fontSize: 15, fontFamily:"Poppins_700Bold", color:"#fff" },

  cancelBtn:    { alignItems:"center", paddingVertical: 10 },
  cancelText:   { fontSize: 14, fontFamily:"Poppins_500Medium", color: THEME.textLight },
});