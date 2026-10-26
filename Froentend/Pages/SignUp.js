// SignUp.js
// VegLink LK — Farmer & Buyer Registration Screen

import React, { useState, useContext } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ImageBackground,
  ScrollView,
  Platform,
  KeyboardAvoidingView,
  Alert,
  ActivityIndicator,
} from "react-native";
import { Picker } from "@react-native-picker/picker";
import styles from "./SignUpStyle";
import { ConfigContext } from "../ConfigContext";

// ─── Districts ─────────────────────────────────────────────────────────────
const DISTRICTS = [
  "Select District",
  "Nuwara Eliya", "Kandy", "Colombo", "Galle", "Jaffna",
  "Badulla", "Kurunegala", "Matara", "Ratnapura", "Anuradhapura",
  "Polonnaruwa", "Trincomalee", "Batticaloa", "Ampara", "Hambantota",
  "Vavuniya", "Puttalam", "Kegalle", "Monaragala", "Kalutara",
  "Gampaha", "Matale",
];

// ─── Validation Helpers ────────────────────────────────────────────────────
const validate = {
  name:     (v) => /^[A-Za-z\s]{2,50}$/.test(v.trim()),
  nic:      (v) => /^([0-9]{9}[VvXx]|[0-9]{12})$/.test(v.trim()),
  phone:    (v) => /^[0-9]{9,10}$/.test(v.trim()),
  email:    (v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()),
  password: (v) => v.length >= 6,
  bizReg:   (v) => v.trim().length >= 3,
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
  secureTextEntry, autoCapitalize, style, error }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.formGroup, style]}>
      {label && <Text style={styles.label}>{label}</Text>}
      <TextInput
        style={[
          styles.input,
          focused && styles.inputFocused,
          error  && { borderColor: "#e53935", borderWidth: 1.5 },
        ]}
        placeholder={placeholder}
        placeholderTextColor="#a0b090"
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType || "default"}
        secureTextEntry={secureTextEntry}
        autoCapitalize={autoCapitalize || "words"}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      />
      {error && (
        <Text style={{ color: "#e53935", fontSize: 11, marginTop: 3 }}>
          {error}
        </Text>
      )}
    </View>
  );
}

function PhoneField({ value, onChangeText, error }) {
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
          onChangeText={onChangeText}
          keyboardType="phone-pad"
          autoCapitalize="none"
          onFocus={() => setFocused(true)}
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
function FarmerForm({ navigation }) {
  const { baseUrl } = useContext(ConfigContext);
  const [loading,   setLoading]  = useState(false);
  const [firstName, setFirst]    = useState("");
  const [lastName,  setLast]     = useState("");
  const [nic,       setNic]      = useState("");
  const [phone,     setPhone]    = useState("");
  const [email,     setEmail]    = useState("");
  const [district,  setDistrict] = useState("Select District");
  const [farmName,  setFarmName] = useState(""); // required by backend — was missing
  const [password,  setPass]     = useState("");
  const [confirm,   setConfirm]  = useState("");

  // ── Errors state ──
  const [errors, setErrors] = useState({});

  const validateAll = () => {
    const e = {};
    if (!validate.name(firstName))
      e.firstName = "First name must be 2–50 letters only";
    if (!validate.name(lastName))
      e.lastName = "Last name must be 2–50 letters only";
    if (!validate.nic(nic))
      e.nic = "Enter valid NIC (e.g. 891234567V or 199012345678)";
    if (!validate.phone(phone))
      e.phone = "Enter valid 9–10 digit mobile number";
    if (!validate.email(email))
      e.email = "Enter a valid email address";
    if (district === "Select District")
      e.district = "Please select your district";
    if (!farmName.trim() || farmName.trim().length < 2)
      e.farmName = "Enter your farm name";
    if (!validate.password(password))
      e.password = "Password must be at least 6 characters";
    if (password !== confirm)
      e.confirm = "Passwords do not match";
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
          firstName, lastName, nic, phone, email,
          district, farmName, password,
        }),
      });
      const data = await readJson(response);
      if (data.success) {
        Alert.alert(
          "✅ Account Created!",
          `Welcome ${firstName} ${lastName}!\n\nYour farmer account is ready. You can now sign in.`,
          [{
            text: "Go to Sign In",
            onPress: () => {
              setFirst(""); setLast(""); setNic(""); setPhone("");
              setEmail(""); setDistrict("Select District"); setFarmName("");
              setPass(""); setConfirm(""); setErrors({});
              navigation.navigate("SignInFarmer");
            },
          }]
        );
      } else {
        Alert.alert("❌ Registration Failed", data.error || "Failed to create account");
      }
    } catch (err) {
      console.error("Farmer register error:", err);
      Alert.alert("Connection Problem", err.message || "Cannot connect to server. Check your connection.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <View style={styles.twoCol}>
        <Field
          label="First Name" placeholder="Ranjith"
          value={firstName} onChangeText={setFirst}
          style={styles.halfField} error={errors.firstName}
        />
        <Field
          label="Last Name" placeholder="Kumara"
          value={lastName} onChangeText={setLast}
          style={styles.halfField} error={errors.lastName}
        />
      </View>

      <Field
        label="NIC Number" placeholder="891234567V"
        value={nic} onChangeText={setNic}
        autoCapitalize="characters" error={errors.nic}
      />

      <PhoneField
        value={phone} onChangeText={setPhone}
        error={errors.phone}
      />

      <Field
        label="Email (Optional)" placeholder="yourname@gmail.com"
        value={email} onChangeText={setEmail}
        keyboardType="email-address" autoCapitalize="none"
        error={errors.email}
      />

      <DistrictPicker
        value={district} onChange={setDistrict}
        error={errors.district}
      />

      <Field
        label="Farm Name" placeholder="Green Valley Farm"
        value={farmName} onChangeText={setFarmName}
        error={errors.farmName}
      />

      <SectionDivider title="Account Security" />

      <Field
        label="Password" placeholder="Min. 6 characters"
        value={password} onChangeText={setPass}
        secureTextEntry autoCapitalize="none"
        error={errors.password}
      />
      <Field
        label="Confirm Password" placeholder="Re-enter password"
        value={confirm} onChangeText={setConfirm}
        secureTextEntry autoCapitalize="none"
        error={errors.confirm}
      />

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
function BuyerForm({ navigation }) {
  const { baseUrl } = useContext(ConfigContext);
  const [loading,  setLoading]  = useState(false);
  const [firstName,setFirst]    = useState("");
  const [lastName, setLast]     = useState("");
  const [bizName,  setBizName]  = useState("");
  const [bizReg,   setBizReg]   = useState("");
  const [bizType,  setBizType]  = useState("Select Business Type");
  const [phone,    setPhone]    = useState("");
  const [email,    setEmail]    = useState("");
  const [district, setDistrict] = useState("Select District");
  const [volume,   setVolume]   = useState("500 kg–2 T");
  const [payment,  setPayment]  = useState("Bank Transfer");
  const [password, setPass]     = useState("");
  const [confirm,  setConfirm]  = useState("");

  const [errors, setErrors] = useState({});

  const validateAll = () => {
    const e = {};
    if (!validate.name(firstName))
      e.firstName = "First name must be 2–50 letters only";
    if (!validate.name(lastName))
      e.lastName = "Last name must be 2–50 letters only";
    if (!bizName.trim() || bizName.trim().length < 3)
      e.bizName = "Business name must be at least 3 characters";
    if (!validate.bizReg(bizReg))
      e.bizReg = "Enter a valid business registration number";
    if (bizType === "Select Business Type")
      e.bizType = "Please select your business type";
    if (!validate.phone(phone))
      e.phone = "Enter valid 9–10 digit mobile number";
    if (!validate.email(email))
      e.email = "Enter a valid email address";
    if (district === "Select District")
      e.district = "Please select your district";
    if (!validate.password(password))
      e.password = "Password must be at least 6 characters";
    if (password !== confirm)
      e.confirm = "Passwords do not match";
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
          firstName, lastName, bizName, bizReg, bizType,
          phone, email, district, volume, payment, password,
        }),
      });
      const data = await readJson(response);
      if (data.success) {
        Alert.alert(
          "✅ Account Created!",
          `Welcome ${firstName} ${lastName}!\n\nYour buyer account is ready. You can now sign in.`,
          [{
            text: "Go to Sign In",
            onPress: () => {
              setFirst(""); setLast(""); setBizName(""); setBizReg("");
              setBizType("Select Business Type"); setPhone(""); setEmail("");
              setDistrict("Select District"); setVolume("500 kg–2 T");
              setPayment("Bank Transfer"); setPass(""); setConfirm("");
              setErrors({});
              navigation.navigate("SignInBuyer");
            },
          }]
        );
      } else {
        Alert.alert("❌ Registration Failed", data.error || "Failed to create account");
      }
    } catch (err) {
      console.error("Buyer register error:", err);
      Alert.alert("Connection Problem", err.message || "Cannot connect to server. Check your connection.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <View style={styles.twoCol}>
        <Field
          label="First Name" placeholder="Kamal"
          value={firstName} onChangeText={setFirst}
          style={styles.halfField} error={errors.firstName}
        />
        <Field
          label="Last Name" placeholder="Jayasinghe"
          value={lastName} onChangeText={setLast}
          style={styles.halfField} error={errors.lastName}
        />
      </View>

      <View style={styles.twoCol}>
        <Field
          label="Business Name" placeholder="FreshMart Kandy"
          value={bizName} onChangeText={setBizName}
          style={styles.halfField} error={errors.bizName}
        />
        <Field
          label="Business Reg. No" placeholder="PV/1234/2023"
          value={bizReg} onChangeText={setBizReg}
          style={styles.halfField} error={errors.bizReg}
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

      <PhoneField value={phone} onChangeText={setPhone} error={errors.phone} />

      <Field
        label="Business Email" placeholder="info@freshmart.lk"
        value={email} onChangeText={setEmail}
        keyboardType="email-address" autoCapitalize="none"
        error={errors.email}
      />

      <DistrictPicker value={district} onChange={setDistrict} error={errors.district} />

      <SectionDivider title="Purchasing Details" />

      <View style={styles.twoCol}>
        <PickerField
          label="Monthly Volume" value={volume} onChange={setVolume}
          options={["< 500 kg","500 kg–2 T","2–10 Tons","10+ Tons"]}
          style={styles.halfField}
        />
        <PickerField
          label="Payment Method" value={payment} onChange={setPayment}
          options={["Bank Transfer","Cash on Delivery","Credit (30 days)","eZ Cash / FriMi"]}
          style={styles.halfField}
        />
      </View>

      <SectionDivider title="Account Security" />

      <Field
        label="Password" placeholder="Min. 6 characters"
        value={password} onChangeText={setPass}
        secureTextEntry autoCapitalize="none"
        error={errors.password}
      />
      <Field
        label="Confirm Password" placeholder="Re-enter password"
        value={confirm} onChangeText={setConfirm}
        secureTextEntry autoCapitalize="none"
        error={errors.confirm}
      />

      <TouchableOpacity
        style={[styles.btnPrimary, styles.btnGold, loading && { opacity: 0.7 }]}
        onPress={handleRegister}
        activeOpacity={0.88}
        disabled={loading}
      >
        {loading
          ? <ActivityIndicator color="#1a2410" />
          : <Text style={[styles.btnPrimaryText, { color: "#1a2410" }]}>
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
export default function SignUp({ navigation }) {
  const [type, setType] = useState("farmer");
  const isFarmer = type === "farmer";

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: "#f7f9f4" }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>

        <ImageBackground
          source={require("../assets/Images/OpenpageImage.png")}
          style={styles.topImage}
        >
          <Text style={styles.title}>Welcome</Text>
          <Text style={styles.subtitle}>Fresh Lanka</Text>
        </ImageBackground>

        <View style={styles.formCard}>

          {/* Role Toggle */}
          <View style={styles.roleToggle}>
            <TouchableOpacity
              style={[styles.roleBtn, isFarmer && styles.roleBtnActiveGreen]}
              onPress={() => setType("farmer")}
              activeOpacity={0.85}
            >
              <Text style={[styles.roleBtnText, isFarmer && styles.roleBtnTextWhite]}>
                🧑‍🌾  Farmer
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.roleBtn, !isFarmer && styles.roleBtnActiveGold]}
              onPress={() => setType("buyer")}
              activeOpacity={0.85}
            >
              <Text style={[styles.roleBtnText, !isFarmer && styles.roleBtnTextDark]}>
                🛒  Buyer
              </Text>
            </TouchableOpacity>
          </View>

          {/* Info Box */}
          <View style={[styles.infoBox, !isFarmer && styles.infoBoxGold]}>
            <Text style={styles.infoBoxCheck}>{isFarmer ? "🌿" : "🛒"}</Text>
            <Text style={[styles.infoBoxText, !isFarmer && styles.infoBoxTextGold]}>
              {isFarmer
                ? "Register free — list surplus vegetables and reach thousands of buyers island-wide."
                : "Source fresh surplus directly from verified farmers at below-market prices."}
            </Text>
          </View>

          {isFarmer
            ? <FarmerForm navigation={navigation} />
            : <BuyerForm  navigation={navigation} />
          }

          <TouchableOpacity
            style={styles.loginLink}
            onPress={() => navigation.navigate(isFarmer ? "SignInFarmer" : "SignInBuyer")}
          >
            <Text style={styles.loginLinkText}>
              Already have an account?{"  "}
              <Text style={[styles.loginLinkBold, !isFarmer && { color: "#b07d00" }]}>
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