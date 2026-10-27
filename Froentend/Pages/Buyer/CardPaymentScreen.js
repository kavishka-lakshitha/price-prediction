import React, { useState } from "react";
import {
  View, Text, TouchableOpacity, StyleSheet,
  SafeAreaView, ScrollView, StatusBar,
  ActivityIndicator, Alert, TextInput,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { BASE_URL } from "../../config";

const API_BASE_URL = BASE_URL;

// ─── HELPERS ──────────────────────────────────────────────────────────────────
function formatCardNumber(val) {
  return val.replace(/\D/g, "").slice(0, 16)
    .replace(/(.{4})/g, "$1 ").trim();
}
function formatExpiry(val) {
  const v = val.replace(/\D/g, "").slice(0, 4);
  if (v.length >= 3) return v.slice(0, 2) + "/" + v.slice(2);
  return v;
}
function detectCardType(num) {
  const n = num.replace(/\s/g, "");
  if (/^4/.test(n))      return "visa";
  if (/^5[1-5]/.test(n)) return "mastercard";
  if (/^3[47]/.test(n))  return "amex";
  return "card";
}

// ─── COMPONENT ────────────────────────────────────────────────────────────────
export default function CardPaymentScreen({ navigation, route }) {
  const { orderId, total, cartItems, address, mobile } = route?.params || {};

  const [cardNumber, setCardNumber] = useState("");
  const [cardName,   setCardName]   = useState("");
  const [expiry,     setExpiry]     = useState("");
  const [cvv,        setCvv]        = useState("");
  const [showCvv,    setShowCvv]    = useState(false);
  const [processing, setProcessing] = useState(false);

  const cardType = detectCardType(cardNumber);

  function cardIcon() {
    switch (cardType) {
      case "visa":       return "💳 Visa";
      case "mastercard": return "💳 Master";
      case "amex":       return "💳 AMEX";
      default:           return "💳";
    }
  }

  // ─── SUBMIT ─────────────────────────────────────────────────────────────────
  async function handlePay() {
    const rawCard = cardNumber.replace(/\s/g, "");
    if (rawCard.length < 16) {
      Alert.alert("Invalid Card", "Enter a valid 16-digit card number."); return;
    }
    if (!cardName.trim()) {
      Alert.alert("Name Required", "Enter the name on card."); return;
    }
    if (expiry.length < 5) {
      Alert.alert("Invalid Expiry", "Enter expiry as MM/YY."); return;
    }
    if (cvv.length < 3) {
      Alert.alert("Invalid CVV", "Enter a valid CVV."); return;
    }

    setProcessing(true);
    try {
      const token = await AsyncStorage.getItem("userToken");
      const res = await fetch(`${API_BASE_URL}/payment/card`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          order_id:    orderId,
          card_number: rawCard,     // backend eka tokenize කරනවා (never store raw)
          card_name:   cardName,
          expiry,
          cvv,
          amount:      total,
        }),
      });
      const result = await res.json();
      if (result.success) {
        navigation.navigate("PaymentSuccess", {
          orderId,
          method: `${cardType.charAt(0).toUpperCase() + cardType.slice(1)} Card`,
          total,
        });
      } else {
        Alert.alert("Payment Failed", result.message || "Please check your card details.");
      }
    } catch {
      // Demo success
      navigation.navigate("PaymentSuccess", {
        orderId,
        method: "Credit Card (Demo)",
        total,
      });
    } finally {
      setProcessing(false);
    }
  }

  // ─── RENDER ──────────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={26} color="#000" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Card Payment</Text>
        <View style={{ width: 30 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>

        {/* ── CARD PREVIEW ─────────────────────────────────────────────── */}
        <View style={styles.cardPreview}>
          <View style={styles.cardTop}>
            <Text style={styles.cardBankLabel}>FreshLanka Pay</Text>
            <Text style={styles.cardTypeLabel}>{cardIcon()}</Text>
          </View>
          <Text style={styles.cardNumberPreview}>
            {cardNumber || "•••• •••• •••• ••••"}
          </Text>
          <View style={styles.cardBottom}>
            <View>
              <Text style={styles.cardFieldLabel}>CARD HOLDER</Text>
              <Text style={styles.cardFieldVal}>
                {cardName || "YOUR NAME"}
              </Text>
            </View>
            <View>
              <Text style={styles.cardFieldLabel}>EXPIRES</Text>
              <Text style={styles.cardFieldVal}>{expiry || "MM/YY"}</Text>
            </View>
          </View>
        </View>

        {/* ── CARD FORM ─────────────────────────────────────────────────── */}
        <View style={styles.formCard}>

          <Text style={styles.fieldLabel}>Card Number</Text>
          <View style={styles.inputWrap}>
            <TextInput
              style={styles.input}
              placeholder="1234 5678 9012 3456"
              placeholderTextColor="#ccc"
              value={cardNumber}
              onChangeText={v => setCardNumber(formatCardNumber(v))}
              keyboardType="numeric"
              maxLength={19}
            />
            <Ionicons name="card-outline" size={18} color="#aaa" />
          </View>

          <Text style={styles.fieldLabel}>Name on Card</Text>
          <View style={styles.inputWrap}>
            <TextInput
              style={styles.input}
              placeholder="KAMAL PERERA"
              placeholderTextColor="#ccc"
              value={cardName}
              onChangeText={v => setCardName(v.toUpperCase())}
              autoCapitalize="characters"
            />
            <Ionicons name="person-outline" size={18} color="#aaa" />
          </View>

          <View style={styles.rowInputs}>
            <View style={{ flex: 1 }}>
              <Text style={styles.fieldLabel}>Expiry Date</Text>
              <View style={styles.inputWrap}>
                <TextInput
                  style={styles.input}
                  placeholder="MM/YY"
                  placeholderTextColor="#ccc"
                  value={expiry}
                  onChangeText={v => setExpiry(formatExpiry(v))}
                  keyboardType="numeric"
                  maxLength={5}
                />
                <Ionicons name="calendar-outline" size={18} color="#aaa" />
              </View>
            </View>

            <View style={{ width: 14 }} />

            <View style={{ flex: 1 }}>
              <Text style={styles.fieldLabel}>CVV</Text>
              <View style={styles.inputWrap}>
                <TextInput
                  style={styles.input}
                  placeholder="•••"
                  placeholderTextColor="#ccc"
                  value={cvv}
                  onChangeText={setCvv}
                  keyboardType="numeric"
                  secureTextEntry={!showCvv}
                  maxLength={4}
                />
                <TouchableOpacity onPress={() => setShowCvv(!showCvv)}>
                  <Ionicons
                    name={showCvv ? "eye-outline" : "eye-off-outline"}
                    size={18} color="#aaa"
                  />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>

        {/* ── SECURE NOTE ──────────────────────────────────────────────── */}
        <View style={styles.secureNote}>
          <Ionicons name="lock-closed-outline" size={13} color="#4CAF50" />
          <Text style={styles.secureText}>
            {" "}256-bit SSL secured. We never store card details.
          </Text>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* ── PAY BUTTON ───────────────────────────────────────────────────── */}
      <View style={styles.payWrap}>
        <TouchableOpacity
          style={[styles.payBtn, processing && styles.payBtnDisabled]}
          onPress={handlePay}
          disabled={processing}
        >
          {processing
            ? <ActivityIndicator color="#fff" />
            : <>
                <Ionicons name="lock-closed-outline" size={18} color="#fff" />
                <Text style={styles.payText}>
                  Pay Rs. {(total || 0).toLocaleString()}
                </Text>
              </>
          }
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F5F5F5" },

  header: {
    flexDirection: "row", alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18, paddingVertical: 14,
    backgroundColor: "#fff",
    borderBottomWidth: 0.5, borderBottomColor: "#eee",
  },
  headerTitle: { fontSize: 18, fontWeight: "700" },

  scroll: { padding: 16 },

  // Card visual
  cardPreview: {
    backgroundColor: "#7C2D12",
    borderRadius: 18, padding: 22, marginBottom: 20,
    elevation: 4, shadowColor: "#000",
    shadowOpacity: 0.15, shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  cardTop: {
    flexDirection: "row", justifyContent: "space-between", marginBottom: 24,
  },
  cardBankLabel: { color: "#FED7AA", fontSize: 13, fontWeight: "600" },
  cardTypeLabel: { fontSize: 14, color: "#fff" },
  cardNumberPreview: {
    color: "#fff", fontSize: 20, fontWeight: "700",
    letterSpacing: 2, marginBottom: 24,
  },
  cardBottom:    { flexDirection: "row", justifyContent: "space-between" },
  cardFieldLabel:{ color: "#FED7AA", fontSize: 9, fontWeight: "600" },
  cardFieldVal:  { color: "#fff", fontSize: 13, fontWeight: "600", marginTop: 2 },

  // Form
  formCard: {
    backgroundColor: "#fff", borderRadius: 16, padding: 16,
    elevation: 2, shadowColor: "#000", shadowOpacity: 0.05,
    shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
  },
  fieldLabel: { fontSize: 12, color: "#888", fontWeight: "500", marginTop: 12, marginBottom: 6 },
  inputWrap: {
    flexDirection: "row", alignItems: "center",
    borderWidth: 0.5, borderColor: "#ddd",
    borderRadius: 10, paddingHorizontal: 12, height: 46,
    backgroundColor: "#FAFAFA",
  },
  input: { flex: 1, fontSize: 15, color: "#333" },
  rowInputs: { flexDirection: "row", marginTop: 0 },

  secureNote: {
    flexDirection: "row", justifyContent: "center",
    alignItems: "center", marginTop: 14,
  },
  secureText: { fontSize: 12, color: "#888" },

  payWrap: {
    padding: 16, backgroundColor: "#fff",
    borderTopWidth: 0.5, borderTopColor: "#eee",
  },
  payBtn: {
    backgroundColor: "#C2410C", borderRadius: 14,
    paddingVertical: 16, flexDirection: "row",
    alignItems: "center", justifyContent: "center", gap: 8,
  },
  payBtnDisabled: { backgroundColor: "#FDBA74" },
  payText: { color: "#fff", fontSize: 16, fontWeight: "700" },
});