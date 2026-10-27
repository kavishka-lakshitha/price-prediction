import React, { useState } from "react";
import {
  View, Text, TouchableOpacity, StyleSheet,
  SafeAreaView, ScrollView, StatusBar,
  ActivityIndicator, Alert, Linking, TextInput,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { BASE_URL } from "../../config";

// ─── CONFIG ───────────────────────────────────────────────────────────────────
const API_BASE_URL = BASE_URL;

// PayHere Merchant credentials (ඔබේ PayHere merchant account ගෙන් ගන්නවා)
const PAYHERE_MERCHANT_ID  = "YOUR_PAYHERE_MERCHANT_ID";
const PAYHERE_SANDBOX_MODE = true;  // production ේදී false

// iPay credentials
const IPAY_MERCHANT_ID = "YOUR_IPAY_MERCHANT_ID";

// ─── PAYMENT METHODS ─────────────────────────────────────────────────────────
const PAYMENT_METHODS = [
  {
    id: "payhere",
    label: "PayHere",
    subtitle: "Visa, Master, AMEX, eZ Cash",
    icon: "card-outline",
    color: "#1565C0",
    bg: "#E3F2FD",
    popular: true,
  },
  {
    id: "ipay",
    label: "iPay",
    subtitle: "Sri Lanka's online payment",
    icon: "phone-portrait-outline",
    color: "#E65100",
    bg: "#FFF3E0",
    popular: false,
  },
  {
    id: "card",
    label: "Credit / Debit Card",
    subtitle: "Visa • Mastercard • AMEX",
    icon: "card",
    color: "#4527A0",
    bg: "#EDE7F6",
    popular: false,
  },
  {
    id: "cod",
    label: "Cash on Delivery",
    subtitle: "Pay when you receive",
    icon: "cash-outline",
    color: "#C2410C",
    bg: "#FFF1E8",
    popular: false,
  },
];

// ─── COMPONENT ────────────────────────────────────────────────────────────────
export default function PaymentScreen({ navigation, route }) {
  const { cartItems = [], subtotal = 0, delivery = 150, total = 0, token: routeToken, buyerId: routeBuyerId } =
    route?.params || {};

  const [selectedMethod, setSelectedMethod] = useState("payhere");
  const [processing, setProcessing]         = useState(false);
  const [address, setAddress]               = useState("");
  const [mobile, setMobile]                 = useState("");

  // ─── PLACE ORDER ────────────────────────────────────────────────────────────
  async function placeOrder() {
    if (!address.trim()) {
      Alert.alert("Address Required", "Please enter your delivery address.");
      return;
    }
    if (!mobile.trim() || mobile.length < 9) {
      Alert.alert("Mobile Required", "Please enter a valid mobile number.");
      return;
    }

    setProcessing(true);

    try {
      const token  = routeToken  || await AsyncStorage.getItem("userToken");
      const buyerId = routeBuyerId || await AsyncStorage.getItem("buyerId");

      if (!token || !buyerId) {
        Alert.alert("Sign in required", "Please sign in to place an order.");
        setProcessing(false);
        return;
      }

      // Create one real order per cart item (backend POST /orders accepts single items)
      let lastOrderId = null;
      for (const item of cartItems) {
        const orderRes = await fetch(`${API_BASE_URL}/orders`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            buyer_id:     Number(buyerId),
            vegetable_id: item.vegetable_id || item.id,
            quantity:     item.quantity,
          }),
        });
        const order = await orderRes.json();
        if (order.success && order.data?.id) lastOrderId = order.data.id;
      }

      const orderId = lastOrderId || "FL" + Date.now();

      // 2. Route to correct payment flow
      switch (selectedMethod) {
        case "payhere": handlePayHere(orderId); break;
        case "ipay":    handleIPay(orderId);    break;
        case "card":    handleCardPayment(orderId); break;
        case "cod":     handleCOD(orderId);     break;
      }

    } catch (err) {
      Alert.alert("Error", "Could not place the order. Check your connection and try again.");
    } finally {
      setProcessing(false);
    }
  }

  // ─── PAYHERE ────────────────────────────────────────────────────────────────
  // PayHere checkout URL open කරනවා - expo-web-browser or react-native-payhere use කරන්න
  async function handlePayHere(orderId) {
    const baseUrl = PAYHERE_SANDBOX_MODE
      ? "https://sandbox.payhere.lk/pay/checkout"
      : "https://www.payhere.lk/pay/checkout";

    const params = new URLSearchParams({
      merchant_id:  PAYHERE_MERCHANT_ID,
      return_url:   `${API_BASE_URL}/payment/payhere/return`,
      cancel_url:   `${API_BASE_URL}/payment/payhere/cancel`,
      notify_url:   `${API_BASE_URL}/payment/payhere/notify`,
      order_id:     orderId,
      items:        "FreshLanka Vegetables",
      currency:     "LKR",
      amount:       total.toFixed(2),
      first_name:   "Customer",
      last_name:    "",
      email:        "customer@email.com",
      phone:        mobile,
      address,
      city:         "Colombo",
      country:      "Sri Lanka",
    });

    const url = `${baseUrl}?${params.toString()}`;

    try {
      await Linking.openURL(url);
      // After payment, navigate to success screen
      navigation.navigate("PaymentSuccess", {
        orderId,
        method: "PayHere",
        total,
      });
    } catch {
      Alert.alert("Error", "Could not open PayHere. Please try again.");
    }
  }

  // ─── IPAY ────────────────────────────────────────────────────────────────────
  async function handleIPay(orderId) {
    const url = `https://www.ipay.lk/checkout?merchant=${IPAY_MERCHANT_ID}&order=${orderId}&amount=${total.toFixed(2)}&currency=LKR`;
    try {
      await Linking.openURL(url);
      navigation.navigate("PaymentSuccess", {
        orderId,
        method: "iPay",
        total,
      });
    } catch {
      Alert.alert("Error", "Could not open iPay. Please try again.");
    }
  }

  // ─── CARD (direct card form) ─────────────────────────────────────────────────
  function handleCardPayment(orderId) {
    navigation.navigate("CardPayment", {
      orderId,
      total,
      cartItems,
      address,
      mobile,
    });
  }

  // ─── COD ─────────────────────────────────────────────────────────────────────
  function handleCOD(orderId) {
    navigation.navigate("PaymentSuccess", {
      orderId,
      method: "Cash on Delivery",
      total,
      isCOD: true,
    });
  }

  // ─── RENDER ──────────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      {/* ── HEADER ──────────────────────────────────────────────────────── */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={26} color="#000" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Payment</Text>
        <View style={{ width: 30 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        {/* ── ORDER SUMMARY ───────────────────────────────────────────────── */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Order Summary</Text>
          <View style={styles.summaryCard}>
            {cartItems.map((item, idx) => (
              <View key={idx} style={styles.orderRow}>
                <Text style={styles.orderItem}>
                  {item.name} × {item.quantity} kg
                </Text>
                <Text style={styles.orderItemPrice}>
                  Rs. {(item.price * item.quantity).toLocaleString()}
                </Text>
              </View>
            ))}
            <View style={styles.divider} />
            <View style={styles.orderRow}>
              <Text style={styles.orderLabel}>Subtotal</Text>
              <Text style={styles.orderVal}>Rs. {subtotal.toLocaleString()}</Text>
            </View>
            <View style={styles.orderRow}>
              <Text style={styles.orderLabel}>Delivery</Text>
              <Text style={styles.orderVal}>Rs. {delivery.toLocaleString()}</Text>
            </View>
            <View style={[styles.orderRow, styles.totalRow]}>
              <Text style={styles.totalLabel}>Total</Text>
              <Text style={styles.totalVal}>Rs. {total.toLocaleString()}</Text>
            </View>
          </View>
        </View>

        {/* ── DELIVERY INFO ───────────────────────────────────────────────── */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Delivery Details</Text>
          <View style={styles.inputCard}>
            <View style={styles.inputRow}>
              <Ionicons name="location-outline" size={18} color="#C2410C" />
              <TextInput
                style={styles.input}
                placeholder="Delivery address"
                value={address}
                onChangeText={setAddress}
                multiline
                placeholderTextColor="#bbb"
              />
            </View>
            <View style={styles.inputDivider} />
            <View style={styles.inputRow}>
              <Ionicons name="call-outline" size={18} color="#C2410C" />
              <TextInput
                style={styles.input}
                placeholder="Mobile number  (07X XXXXXXX)"
                value={mobile}
                onChangeText={setMobile}
                keyboardType="phone-pad"
                maxLength={10}
                placeholderTextColor="#bbb"
              />
            </View>
          </View>
        </View>

        {/* ── PAYMENT METHOD ──────────────────────────────────────────────── */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Select Payment Method</Text>
          {PAYMENT_METHODS.map(method => (
            <TouchableOpacity
              key={method.id}
              style={[
                styles.methodCard,
                selectedMethod === method.id && styles.methodCardActive,
              ]}
              onPress={() => setSelectedMethod(method.id)}
              activeOpacity={0.7}
            >
              {/* Icon */}
              <View style={[styles.methodIcon, { backgroundColor: method.bg }]}>
                <Ionicons name={method.icon} size={22} color={method.color} />
              </View>

              {/* Labels */}
              <View style={styles.methodText}>
                <View style={styles.methodTitleRow}>
                  <Text style={styles.methodLabel}>{method.label}</Text>
                  {method.popular && (
                    <View style={styles.popularBadge}>
                      <Text style={styles.popularText}>Popular</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.methodSubtitle}>{method.subtitle}</Text>
              </View>

              {/* Radio */}
              <View style={[
                styles.radio,
                selectedMethod === method.id && styles.radioActive,
              ]}>
                {selectedMethod === method.id && (
                  <View style={styles.radioDot} />
                )}
              </View>
            </TouchableOpacity>
          ))}
        </View>

        {/* ── SECURE NOTE ─────────────────────────────────────────────────── */}
        <View style={styles.secureNote}>
          <Ionicons name="shield-checkmark-outline" size={14} color="#C2410C" />
          <Text style={styles.secureText}>
            {" "}Payments are 256-bit SSL encrypted and secure
          </Text>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* ── PAY BUTTON ──────────────────────────────────────────────────── */}
      <View style={styles.payWrap}>
        <TouchableOpacity
          style={[styles.payBtn, processing && styles.payBtnDisabled]}
          onPress={placeOrder}
          disabled={processing}
        >
          {processing
            ? <ActivityIndicator color="#fff" />
            : <>
                <Ionicons
                  name={selectedMethod === "cod" ? "cash-outline" : "lock-closed-outline"}
                  size={18} color="#fff"
                />
                <Text style={styles.payText}>
                  {selectedMethod === "cod"
                    ? `Place Order • Rs. ${total.toLocaleString()}`
                    : `Pay Rs. ${total.toLocaleString()}`}
                </Text>
              </>
          }
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

// ─── STYLES ───────────────────────────────────────────────────────────────────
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
  section: { marginBottom: 18 },
  sectionTitle: { fontSize: 13, fontWeight: "600", color: "#666", marginBottom: 8 },

  summaryCard: {
    backgroundColor: "#fff", borderRadius: 14, padding: 14,
    elevation: 2, shadowColor: "#000", shadowOpacity: 0.05,
    shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
  },
  orderRow: {
    flexDirection: "row", justifyContent: "space-between", marginBottom: 6,
  },
  orderItem:      { fontSize: 13, color: "#333", flex: 1 },
  orderItemPrice: { fontSize: 13, color: "#333", fontWeight: "600" },
  orderLabel:     { fontSize: 13, color: "#888" },
  orderVal:       { fontSize: 13, color: "#333" },
  divider: { height: 0.5, backgroundColor: "#eee", marginVertical: 8 },
  totalRow: {
    borderTopWidth: 0.5, borderTopColor: "#eee", paddingTop: 8, marginTop: 2,
  },
  totalLabel: { fontSize: 15, fontWeight: "700" },
  totalVal:   { fontSize: 15, fontWeight: "700", color: "#C2410C" },

  inputCard: {
    backgroundColor: "#fff", borderRadius: 14, padding: 6,
    elevation: 2, shadowColor: "#000", shadowOpacity: 0.05,
    shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
  },
  inputRow: { flexDirection: "row", alignItems: "flex-start", padding: 10, gap: 10 },
  input: { flex: 1, fontSize: 14, color: "#333", paddingVertical: 0 },
  inputDivider: { height: 0.5, backgroundColor: "#eee", marginHorizontal: 10 },

  methodCard: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: "#fff", borderRadius: 14,
    padding: 14, marginBottom: 10,
    borderWidth: 1.5, borderColor: "transparent",
    elevation: 2, shadowColor: "#000", shadowOpacity: 0.05,
    shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
  },
    methodCardActive: { borderColor: "#EA580C", backgroundColor: "#FFF9F3" },
  methodIcon: {
    width: 44, height: 44, borderRadius: 12,
    justifyContent: "center", alignItems: "center", marginRight: 12,
  },
  methodText:     { flex: 1 },
  methodTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  methodLabel:    { fontSize: 15, fontWeight: "600", color: "#111" },
  methodSubtitle: { fontSize: 12, color: "#888", marginTop: 2 },
  popularBadge: {
    backgroundColor: "#FFF1E8", paddingHorizontal: 6,
    paddingVertical: 2, borderRadius: 5,
  },
  popularText: { fontSize: 10, color: "#C2410C", fontWeight: "600" },

  radio: {
    width: 20, height: 20, borderRadius: 10,
    borderWidth: 2, borderColor: "#ddd",
    justifyContent: "center", alignItems: "center",
  },
    radioActive: { borderColor: "#EA580C" },
  radioDot: {
    width: 10, height: 10, borderRadius: 5, backgroundColor: "#EA580C",
  },

  secureNote: {
    flexDirection: "row", justifyContent: "center",
    alignItems: "center", marginTop: 4, marginBottom: 8,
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