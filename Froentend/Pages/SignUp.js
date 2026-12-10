// SignUp.js
// VegLink LK — Farmer & Buyer Registration Screen

import React, { useState, useContext, useRef } from "react";
import { View, TouchableOpacity, ImageBackground, ScrollView, Platform, KeyboardAvoidingView, ActivityIndicator, StatusBar } from "react-native";
import { Text, TextInput, Alert } from "../i18n/autoTranslate"; // shows the text in Sinhala when Sinhala is selected
import { Picker } from "@react-native-picker/picker";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import styles from "./SignUpStyle";
import { ConfigContext } from "../ConfigContext";
import { colors } from "../theme";
import { useAuth, homeParams } from "../context/AuthContext";
import { DISTRICTS as ALL_DISTRICTS } from "../utils/validation";

// ─── Sign-up artwork (different image per role) ────────────────────────────
const FARMER_IMAGE = require("../assets/Images/FarmerSignup.jpg");
const BUYER_IMAGE  = require("../assets/Images/BuyerSignup.jpg");

// ─── Districts ─────────────────────────────────────────────────────────────
const DISTRICTS = ["Select District", ...ALL_DISTRICTS];

// ─── Validation Helpers ────────────────────────────────────────────────────
const NAME_RE    = /^[A-Za-z\u0D80-\u0DFF\s.'-]{2,50}$/;
const EMAIL_RE   = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NIC_RE     = /^([0-9]{9}[VvXx]|[0-9]{12})$/;
const BIZ_REG_RE = /^[A-Za-z0-9][A-Za-z0-9\/\-. ]{3,49}$/;
const BIZ_NAME_RE = /^[A-Za-z0-9\u0D80-\u0DFF\s&.'-]{3,100}$/;

// Accepts 77 123 4567, 0771234567 or +94 77 123 4567.
const normalizePhone = (value) => {
  let digits = String(value).replace(/\D/g, "");
  if (digits.startsWith("94") && digits.length === 11) digits = digits.slice(2);
  if (digits.startsWith("0") && digits.length === 10) digits = digits.slice(1);
  return digits;
};

const cleanPhoneInput = (value) => value.replace(/[^\d\s+\-()]/g, "");

const validate = {
  name:     (v) => NAME_RE.test(v.trim()),
  nic:      (v) => NIC_RE.test(v.trim()),
  phone:    (v) => /^7\d{8}$/.test(normalizePhone(v)),
  email:    (v) => v.trim().length <= 100 && EMAIL_RE.test(v.trim()),
  password: (v) => v.length >= 8 && /[A-Za-z]/.test(v) && /\d/.test(v),
  bizName:  (v) => BIZ_NAME_RE.test(v.trim()),
  bizReg:   (v) => BIZ_REG_RE.test(v.trim()),
};

// ─── Safe JSON reader ──────────────────────────────────────────────────────
// Some infrastructure returns text/plain instead of JSON — an offline ngrok
// tunnel (⚠ "The endpoint ... is offline"), a captive portal, or an HTML error
// page. Calling response.json() on those throws a cryptic
// "JSON Parse error: Unexpected character" and hides the real problem.
async function readJson(response) {
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    const snippet = text.trim().slice(0, 120);
    const offline = /offline|ERR_NGROK/i.test(text);
    throw new Error(
      offline
        ? "The server tunnel is offline. Restart ngrok (ngrok http 5002) and try again."
        : `Unexpected server response (HTTP ${response.status}). ${snippet}`
    );
  }
}

// ─── Reusable Components ───────────────────────────────────────────────────
function Field({ label, placeholder, value, onChangeText, keyboardType,
  secureTextEntry, autoCapitalize, style, error, maxLength, onFocus,
  autoComplete, textContentType, editable = true }) {
  const [focused, setFocused] = useState(false);
  const [show, setShow] = useState(false); // password fields: show / hide the text
  return (
    <View style={[styles.formGroup, style]}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View style={{ justifyContent: "center" }}>
      <TextInput
        style={[
          styles.input,
          focused && styles.inputFocused,
          error  && { borderColor: "#e53935", borderWidth: 1.5 },
          !editable && { backgroundColor: "#eef2ea", color: "#5b6b50" },
          secureTextEntry && { paddingRight: 46 },
        ]}
        editable={editable}
        placeholder={placeholder}
        placeholderTextColor="#a0b090"
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType || "default"}
        secureTextEntry={secureTextEntry && !show}
        autoCapitalize={autoCapitalize || "words"}
        maxLength={maxLength}
        autoComplete={autoComplete}
        textContentType={textContentType}
        onFocus={() => { setFocused(true); onFocus && onFocus(); }}
        onBlur={() => setFocused(false)}
      />
      {secureTextEntry ? (
        <TouchableOpacity
          onPress={() => setShow((v) => !v)}
          accessibilityLabel={show ? "Hide password" : "Show password"}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={{ position: "absolute", right: 14 }}
        >
          <Ionicons name={show ? "eye-off-outline" : "eye-outline"} size={20} color="#6b7f5e" />
        </TouchableOpacity>
      ) : null}
      </View>
      {error && (
        <Text style={{ color: "#e53935", fontSize: 11, marginTop: 3 }}>
          {error}
        </Text>
      )}
    </View>
  );
}

function PhoneField({ value, onChangeText, error, onFocus }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.formGroup}>
      <Text style={styles.label}>Mobile Number</Text>
      <View style={styles.phoneRow}>
        <View style={styles.phonePrefix}>
          <Text style={styles.phonePrefixText}>🇱🇰  +94</Text>
        </View>
        <TextInput
          style={[
            styles.phoneInput,
            focused && styles.inputFocused,
            error   && { borderColor: "#e53935", borderWidth: 1.5 },
          ]}
          placeholder="77 123 4567"
          placeholderTextColor="#a0b090"
          value={value}
          onChangeText={(v) => onChangeText(cleanPhoneInput(v))}
          keyboardType="phone-pad"
          autoCapitalize="none"
          maxLength={14}
          autoComplete="tel"
          textContentType="telephoneNumber"
          onFocus={() => { setFocused(true); onFocus && onFocus(); }}
          onBlur={() => setFocused(false)}
        />
      </View>
      {error && (
        <Text style={{ color: "#e53935", fontSize: 11, marginTop: 3 }}>
          {error}
        </Text>
      )}
    </View>
  );
}

function DistrictPicker({ value, onChange, error }) {
  return (
    <View style={styles.formGroup}>
      <Text style={styles.label}>District</Text>
      <View style={[
        styles.pickerWrapper,
        error && { borderColor: "#e53935", borderWidth: 1.5 },
      ]}>
        <Picker
          selectedValue={value}
          onValueChange={onChange}
          style={styles.picker}
          dropdownIconColor="#6b7a5e"
        >
          {DISTRICTS.map((d) => (
            <Picker.Item
              key={d} label={d} value={d}
              color={d === "Select District" ? "#a0b090" : "#1a2410"}
            />
          ))}
        </Picker>
      </View>
      {error && (
        <Text style={{ color: "#e53935", fontSize: 11, marginTop: 3 }}>
          {error}
        </Text>
      )}
    </View>
  );
}

function PickerField({ label, value, onChange, options, style }) {
  return (
    <View style={[styles.formGroup, style]}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.pickerWrapper}>
        <Picker
          selectedValue={value}
          onValueChange={onChange}
          style={styles.picker}
          dropdownIconColor="#6b7a5e"
        >
          {options.map((o) => (
            <Picker.Item key={o} label={o} value={o} color="#1a2410" />
          ))}
        </Picker>
      </View>
    </View>
  );
}

function SectionDivider({ title }) {
  return (
    <View style={styles.sectionDivider}>
      <View style={styles.sectionLine} />
      <Text style={styles.sectionDividerText}>{title}</Text>
      <View style={styles.sectionLine} />
    </View>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// FARMER FORM — Farm details fields ඉවත් කළා ✅
// ═══════════════════════════════════════════════════════════════════════════
function FarmerForm({ navigation, onPasswordFocus, google }) {
  const auth = useAuth();
  const { baseUrl } = useContext(ConfigContext);
  const [loading,   setLoading]  = useState(false);
  const [firstName, setFirst]    = useState(google?.firstName || "");
  const [lastName,  setLast]     = useState(google?.lastName || "");
  const [nic,       setNic]      = useState("");
  const [phone,     setPhone]    = useState("");
  const [email,     setEmail]    = useState(google?.email || "");
  const [district,  setDistrict] = useState("Select District");
  const [password,  setPass]     = useState("");
  const [confirm,   setConfirm]  = useState("");

  // ── Errors state ──
  const [errors, setErrors] = useState({});

  const bind = (setter, key) => (value) => {
    setter(value);
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: null }));
  };

  const validateAll = () => {
    const e = {};
    if (!firstName.trim())
      e.firstName = "First name is required";
    else if (!validate.name(firstName))
      e.firstName = "Enter a valid first name (2–50 letters)";
    if (!lastName.trim())
      e.lastName = "Last name is required";
    else if (!validate.name(lastName))
      e.lastName = "Enter a valid last name (2–50 letters)";
    if (!nic.trim())
      e.nic = "NIC number is required";
    else if (!validate.nic(nic))
      e.nic = "Enter valid NIC (e.g. 891234567V or 199012345678)";
    if (!phone.trim())
      e.phone = "Mobile number is required";
    else if (!validate.phone(phone))
      e.phone = "Enter a valid mobile number (e.g. 77 123 4567)";
    if (!email.trim())
      e.email = "Email is required";
    else if (!validate.email(email))
      e.email = "Enter a valid email address";
    if (district === "Select District")
      e.district = "Please select your district";
    if (!google) { // Google sign-up needs no password
      if (!password)
        e.password = "Password is required";
      else if (!validate.password(password))
        e.password = "Use at least 8 characters with letters and numbers";
      if (!confirm)
        e.confirm = "Please confirm your password";
      else if (password !== confirm)
        e.confirm = "Passwords do not match";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleRegister = async () => {
    if (!validateAll()) return;

    setLoading(true);
    try {
      const response = await fetch(`${baseUrl}/api/auth/farmer`, {
        method:  "POST",
        headers: { "Content-Type": "application/json", "ngrok-skip-browser-warning": "true" },
        body: JSON.stringify({
          firstName: firstName.trim(),
          lastName:  lastName.trim(),
          nic:       nic.trim().toUpperCase(),
          phone:     normalizePhone(phone),
          email:     email.trim().toLowerCase(),
          district,
          ...(google ? { googleTicket: google.ticket } : { password }),
        }),
      });
      const data = await readJson(response);
      if (data.success && data.needsVerification) {
        // Email/password sign-up: confirm the email with the 6-digit code first
        navigation.replace("VerifyEmail", { role: "farmer", email: data.email, devCode: data.devCode, message: data.message });
      } else if (data.success) {
        // The server returns a token, so the new farmer is signed in straight away
        await auth.signIn("farmer", data.token, data.user);
        navigation.reset({ index: 0, routes: [{ name: "FarmerHome", params: homeParams("farmer", data.token, data.user) }] });
        Alert.alert("Welcome to FreshLanka!", `Your farmer account is ready, ${firstName}.`);
      } else if (data.fields) {
        setErrors((prev) => ({ ...prev, ...data.fields })); // show the server's message under each field
      } else {
        Alert.alert("Registration failed", data.error || "Failed to create account");
      }
    } catch (err) {
      console.error("Farmer register error:", err);
      Alert.alert("Connection problem", err.message || "Cannot connect to server. Check your connection.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <View style={styles.twoCol}>
        <Field
          label="First Name" placeholder="Ranjith"
          value={firstName} onChangeText={bind(setFirst, "firstName")}
          style={styles.halfField} error={errors.firstName} maxLength={50}
        />
        <Field
          label="Last Name" placeholder="Kumara"
          value={lastName} onChangeText={bind(setLast, "lastName")}
          style={styles.halfField} error={errors.lastName} maxLength={50}
        />
      </View>

      <Field
        label="NIC Number" placeholder="891234567V"
        value={nic} onChangeText={(v) => bind(setNic, "nic")(v.toUpperCase())}
        autoCapitalize="characters" error={errors.nic} maxLength={12}
      />

      <PhoneField
        value={phone} onChangeText={bind(setPhone, "phone")}
        error={errors.phone}
      />

      <Field
        label="Email" placeholder="yourname@gmail.com"
        value={email} onChangeText={bind(setEmail, "email")} editable={!google}
        keyboardType="email-address" autoCapitalize="none"
        autoComplete="email" textContentType="emailAddress"
        error={errors.email} maxLength={100}
      />

      <DistrictPicker
        value={district}
        onChange={(v) => { setDistrict(v); if (errors.district) setErrors((p) => ({ ...p, district: null })); }}
        error={errors.district}
      />

      {!google && (<>
      <SectionDivider title="Account Security" />

      <Field
        label="Password" placeholder="Min. 8 characters (letters & numbers)"
        value={password} onChangeText={bind(setPass, "password")}
        secureTextEntry autoCapitalize="none" error={errors.password}
        maxLength={64} onFocus={onPasswordFocus}
      />
      <Field
        label="Confirm Password" placeholder="Re-enter password"
        value={confirm} onChangeText={bind(setConfirm, "confirm")}
        secureTextEntry autoCapitalize="none" error={errors.confirm}
        maxLength={64} onFocus={onPasswordFocus}
      />
      </>)}

      <TouchableOpacity
        style={[styles.btnPrimary, loading && { opacity: 0.7 }]}
        onPress={handleRegister}
        activeOpacity={0.88}
        disabled={loading}
      >
        {loading
          ? <ActivityIndicator color="#ffffff" />
          : <Text style={styles.btnPrimaryText}>Create Farmer Account</Text>
        }
      </TouchableOpacity>
    </>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// BUYER FORM
// ═══════════════════════════════════════════════════════════════════════════
function BuyerForm({ navigation, onPasswordFocus, google }) {
  const auth = useAuth();
  const { baseUrl } = useContext(ConfigContext);
  const [loading,  setLoading]  = useState(false);
  const [firstName,setFirst]    = useState(google?.firstName || "");
  const [lastName, setLast]     = useState(google?.lastName || "");
  const [bizName,  setBizName]  = useState("");
  const [bizReg,   setBizReg]   = useState("");
  const [bizType,  setBizType]  = useState("Select Business Type");
  const [phone,    setPhone]    = useState("");
  const [email,    setEmail]    = useState(google?.email || "");
  const [district, setDistrict] = useState("Select District");
  const [password, setPass]     = useState("");
  const [confirm,  setConfirm]  = useState("");

  const [errors, setErrors] = useState({});

  const bind = (setter, key) => (value) => {
    setter(value);
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: null }));
  };

  const validateAll = () => {
    const e = {};
    if (!firstName.trim())
      e.firstName = "First name is required";
    else if (!validate.name(firstName))
      e.firstName = "Enter a valid first name (2–50 letters)";
    if (!lastName.trim())
      e.lastName = "Last name is required";
    else if (!validate.name(lastName))
      e.lastName = "Enter a valid last name (2–50 letters)";
    if (!bizName.trim())
      e.bizName = "Business name is required";
    else if (!validate.bizName(bizName))
      e.bizName = "Enter a valid business name (3–100 characters)";
    if (bizReg.trim() && !validate.bizReg(bizReg)) // optional, but must be valid if entered
      e.bizReg = "Enter a valid registration number (e.g. PV/1234/2023)";
    if (bizType === "Select Business Type")
      e.bizType = "Please select your business type";
    if (!phone.trim())
      e.phone = "Mobile number is required";
    else if (!validate.phone(phone))
      e.phone = "Enter a valid mobile number (e.g. 77 123 4567)";
    if (!email.trim())
      e.email = "Email is required";
    else if (!validate.email(email))
      e.email = "Enter a valid email address";
    if (district === "Select District")
      e.district = "Please select your district";
    if (!google) { // Google sign-up needs no password
      if (!password)
        e.password = "Password is required";
      else if (!validate.password(password))
        e.password = "Use at least 8 characters with letters and numbers";
      if (!confirm)
        e.confirm = "Please confirm your password";
      else if (password !== confirm)
        e.confirm = "Passwords do not match";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleRegister = async () => {
    if (!validateAll()) return;

    setLoading(true);
    try {
      const response = await fetch(`${baseUrl}/api/auth/buyer`, {
        method:  "POST",
        headers: { "Content-Type": "application/json", "ngrok-skip-browser-warning": "true" },
        body: JSON.stringify({
          firstName: firstName.trim(),
          lastName:  lastName.trim(),
          bizName:   bizName.trim(),
          ...(bizReg.trim() ? { bizReg: bizReg.trim().toUpperCase() } : {}),
          bizType,
          phone:     normalizePhone(phone),
          email:     email.trim().toLowerCase(),
          district,
          ...(google ? { googleTicket: google.ticket } : { password }),
        }),
      });
      const data = await readJson(response);
      if (data.success && data.needsVerification) {
        navigation.replace("VerifyEmail", { role: "buyer", email: data.email, devCode: data.devCode, message: data.message });
      } else if (data.success) {
        await auth.signIn("buyer", data.token, data.user);
        navigation.reset({ index: 0, routes: [{ name: "Buyerhome", params: homeParams("buyer", data.token, data.user) }] });
        Alert.alert("Welcome to FreshLanka!", `Your buyer account is ready, ${firstName}.`);
      } else if (data.fields) {
        setErrors((prev) => ({ ...prev, ...data.fields }));
      } else {
        Alert.alert("Registration failed", data.error || "Failed to create account");
      }
    } catch (err) {
      console.error("Buyer register error:", err);
      Alert.alert("Connection problem", err.message || "Cannot connect to server. Check your connection.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <View style={styles.twoCol}>
        <Field
          label="First Name" placeholder="Kamal"
          value={firstName} onChangeText={bind(setFirst, "firstName")}
          style={styles.halfField} error={errors.firstName} maxLength={50}
        />
        <Field
          label="Last Name" placeholder="Jayasinghe"
          value={lastName} onChangeText={bind(setLast, "lastName")}
          style={styles.halfField} error={errors.lastName} maxLength={50}
        />
      </View>

      <View style={styles.twoCol}>
        <Field
          label="Business Name" placeholder="FreshMart Kandy"
          value={bizName} onChangeText={bind(setBizName, "bizName")}
          style={styles.halfField} error={errors.bizName} maxLength={100}
        />
        <Field
          label="Business Reg. No (optional)" placeholder="PV/1234/2023"
          value={bizReg} onChangeText={(v) => bind(setBizReg, "bizReg")(v.toUpperCase())}
          style={styles.halfField} error={errors.bizReg} maxLength={50}
          autoCapitalize="characters"
        />
      </View>

      <PickerField
        label="Business Type"
        value={bizType}
        onChange={(v) => {
          setBizType(v);
          if (errors.bizType) setErrors(p => ({ ...p, bizType: null }));
        }}
        options={[
          "Select Business Type","Retailer","Restaurant / Hotel",
          "Supermarket","Wholesaler","Food Processor","Individual Buyer",
        ]}
      />
      {errors.bizType && (
        <Text style={{ color:"#e53935", fontSize:11, marginTop:-8, marginBottom:8, marginLeft:2 }}>
          {errors.bizType}
        </Text>
      )}

      <PhoneField
        value={phone} onChangeText={bind(setPhone, "phone")}
        error={errors.phone}
      />

      <Field
        label="Business Email" placeholder="info@freshmart.lk"
        value={email} onChangeText={bind(setEmail, "email")} editable={!google}
        keyboardType="email-address" autoCapitalize="none"
        autoComplete="email" textContentType="emailAddress"
        error={errors.email} maxLength={100}
      />

      <DistrictPicker
        value={district}
        onChange={(v) => { setDistrict(v); if (errors.district) setErrors((p) => ({ ...p, district: null })); }}
        error={errors.district}
      />

      {!google && (<>
      <SectionDivider title="Account Security" />

      <Field
        label="Password" placeholder="Min. 8 characters (letters & numbers)"
        value={password} onChangeText={bind(setPass, "password")}
        secureTextEntry autoCapitalize="none" error={errors.password}
        maxLength={64} onFocus={onPasswordFocus}
      />
      <Field
        label="Confirm Password" placeholder="Re-enter password"
        value={confirm} onChangeText={bind(setConfirm, "confirm")}
        secureTextEntry autoCapitalize="none" error={errors.confirm}
        maxLength={64} onFocus={onPasswordFocus}
      />
      </>)}

      <TouchableOpacity
        style={[styles.btnPrimary, styles.btnGold, loading && { opacity: 0.7 }]}
        onPress={handleRegister}
        activeOpacity={0.88}
        disabled={loading}
      >
        {loading
          ? <ActivityIndicator color="#ffffff" />
          : <Text style={styles.btnPrimaryText}>
              Create Buyer Account
            </Text>
        }
      </TouchableOpacity>
    </>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN SCREEN
// ═══════════════════════════════════════════════════════════════════════════
export default function SignUp({ navigation, route }) {
  // Set when the user came from "Continue with Google" and has no account yet
  const google = route?.params?.google || null;
  const [type, setType] = useState(google?.role === "buyer" ? "buyer" : "farmer");
  const isFarmer = type === "farmer";
  const scrollRef = useRef(null);
  const insets = useSafeAreaInsets();

  const scrollToPassword = () => {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 300);
  };

  const changeRole = (nextType) => {
    if (nextType === type) return;
    if (google) return; // the Google sign-up is for the role chosen on the sign-in screen
    setType(nextType);
    setTimeout(() => scrollRef.current?.scrollTo({ y: 0, animated: true }), 50);
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: "#f7f9f4" }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1, paddingBottom: 240 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >

        <ImageBackground
          source={isFarmer ? FARMER_IMAGE : BUYER_IMAGE}
          style={styles.topImage}
          resizeMode="cover"
        >
          <LinearGradient
            pointerEvents="none"
            colors={isFarmer
              ? ["rgba(5,20,8,0.62)", "rgba(5,20,8,0.12)", "rgba(5,20,8,0.9)"]
              : ["rgba(59,20,6,0.62)", "rgba(59,20,6,0.1)", "rgba(59,20,6,0.9)"]}
            locations={[0, 0.38, 1]}
            style={styles.heroGradient}
          />

          <View style={[styles.heroTop, { paddingTop: insets.top + 10 }]}>
            <TouchableOpacity accessibilityLabel="Back"
              style={styles.backBtn}
              onPress={() => navigation.goBack()}
              activeOpacity={0.8}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="arrow-back" size={20} color={colors.onDark} />
            </TouchableOpacity>

            <View style={styles.heroBrand}>
              <Ionicons name="leaf" size={14} color={isFarmer ? colors.green200 : "#FED7AA"} />
              <Text style={styles.heroBrandText}>
                Fresh<Text style={isFarmer ? styles.heroBrandAccent : styles.heroBrandAccentBuyer}>Lanka</Text>
              </Text>
            </View>

            <View style={styles.heroSpacer} />
          </View>

          <View style={styles.heroContent}>
            <View style={[styles.heroBadge, !isFarmer && styles.heroBadgeBuyer]}>
              <Text style={[styles.heroBadgeText, !isFarmer && styles.heroBadgeTextBuyer]}>
                {isFarmer ? "FARMER REGISTRATION" : "BUYER REGISTRATION"}
              </Text>
            </View>
            <Text style={styles.heroTitle}>
              {isFarmer ? "Sell your harvest" : "Source fresh produce"}
            </Text>
            <Text style={styles.heroSubtitle}>
              {isFarmer
                ? "Join FreshLanka and reach buyers island-wide."
                : "Buy directly from verified farmers at fair prices."}
            </Text>
          </View>
        </ImageBackground>

        <View style={styles.formCard}>

          {/* Role Toggle */}
          <View style={[styles.roleToggle, !isFarmer && styles.roleToggleBuyer]}>
            <TouchableOpacity
              style={[styles.roleBtn, isFarmer && styles.roleBtnActive]}
              onPress={() => changeRole("farmer")}
              activeOpacity={0.85}
            >
              <Ionicons
                name="leaf-outline"
                size={16}
                color={isFarmer ? colors.onDark : colors.green700}
              />
              <Text style={[styles.roleBtnText, isFarmer && styles.roleBtnTextActive]}>
                Farmer
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.roleBtn, !isFarmer && styles.roleBtnActive, !isFarmer && styles.roleBtnActiveBuyer]}
              onPress={() => changeRole("buyer")}
              activeOpacity={0.85}
            >
              <Ionicons
                name="cart-outline"
                size={16}
                color={!isFarmer ? colors.onDark : "#C2410C"}
              />
              <Text style={[styles.roleBtnText, !isFarmer && styles.roleBtnTextActive]}>
                Buyer
              </Text>
            </TouchableOpacity>
          </View>

          {/* Info Box */}
          <View style={[styles.infoBox, !isFarmer && styles.infoBoxBuyer]}>
            <View style={styles.infoIcon}>
              <Ionicons name="shield-checkmark" size={15} color={isFarmer ? colors.green700 : "#C2410C"} />
            </View>
            <Text style={[styles.infoBoxText, !isFarmer && styles.infoBoxTextBuyer]}>
              {isFarmer
                ? "Free registration. List your produce and reach verified buyers island-wide."
                : "Buy fresh produce directly from verified farmers at fair, transparent prices."}
            </Text>
          </View>

          {google && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#E8F0FE", borderRadius: 10, padding: 10, marginBottom: 12 }}>
              <Ionicons name="logo-google" size={16} color="#1A73E8" />
              <Text style={{ flex: 1, color: "#174EA6", fontSize: 12.5, fontWeight: "600" }}>
                Signing up with Google ({google.email}). Fill in the remaining details — no password needed.
              </Text>
            </View>
          )}

          {isFarmer
            ? <FarmerForm navigation={navigation} onPasswordFocus={scrollToPassword} google={google} />
            : <BuyerForm  navigation={navigation} onPasswordFocus={scrollToPassword} google={google} />
          }

          <TouchableOpacity
            style={styles.loginLink}
            onPress={() => navigation.navigate(isFarmer ? "SignInFarmer" : "SignInBuyer")}
          >
            <Text style={styles.loginLinkText}>
              Already have an account?{"  "}
              <Text style={[styles.loginLinkBold, !isFarmer && styles.loginLinkBoldBuyer]}>
                Sign In
              </Text>
            </Text>
          </TouchableOpacity>

          <View style={{ height: 32 }} />
        </View>

      </ScrollView>
    </KeyboardAvoidingView>
  );
}