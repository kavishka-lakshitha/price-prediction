import React, { useEffect, useRef } from "react";
import {
  View, Text, TouchableOpacity, StyleSheet,
  SafeAreaView, StatusBar, Animated,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

export default function PaymentSuccessScreen({ navigation, route }) {
  const { orderId, method, total, isCOD } = route?.params || {};

  const scaleAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim  = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.spring(scaleAnim, {
        toValue: 1, friction: 5, tension: 100, useNativeDriver: true,
      }),
      Animated.timing(fadeAnim, {
        toValue: 1, duration: 400, useNativeDriver: true,
      }),
    ]).start();
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.inner}>

        {/* ── SUCCESS ICON ──────────────────────────────────────────────── */}
        <Animated.View style={[styles.iconWrap, { transform: [{ scale: scaleAnim }] }]}>
          <Ionicons
            name={isCOD ? "bicycle-outline" : "checkmark-circle"}
            size={80}
            color="#4CAF50"
          />
        </Animated.View>

        {/* ── TEXT ─────────────────────────────────────────────────────── */}
        <Animated.View style={{ opacity: fadeAnim, alignItems: "center" }}>
          <Text style={styles.title}>
            {isCOD ? "Order Placed!" : "Payment Successful!"}
          </Text>
          <Text style={styles.subtitle}>
            {isCOD
              ? "Pay when your order arrives"
              : `Paid via ${method}`}
          </Text>

          {/* Order ID */}
          <View style={styles.orderIdCard}>
            <Text style={styles.orderIdLabel}>Order ID</Text>
            <Text style={styles.orderIdVal}>{orderId}</Text>
          </View>

          {/* Amount */}
          <View style={styles.amountRow}>
            <Text style={styles.amountLabel}>
              {isCOD ? "Amount to pay" : "Amount paid"}
            </Text>
            <Text style={styles.amountVal}>Rs. {(total || 0).toLocaleString()}</Text>
          </View>

          {/* Steps */}
          <View style={styles.steps}>
            {[
              { icon: "checkmark-circle", label: "Order confirmed", done: true },
              { icon: "cube-outline",     label: "Being prepared",  done: false },
              { icon: "bicycle-outline",  label: "Out for delivery", done: false },
              { icon: "home-outline",     label: "Delivered",        done: false },
            ].map((step, i) => (
              <View key={i} style={styles.stepRow}>
                <Ionicons
                  name={step.icon}
                  size={18}
                  color={step.done ? "#4CAF50" : "#ccc"}
                />
                <Text style={[styles.stepLabel, step.done && styles.stepLabelDone]}>
                  {step.label}
                </Text>
              </View>
            ))}
          </View>
        </Animated.View>

        {/* ── BUTTONS ──────────────────────────────────────────────────── */}
        <View style={styles.btns}>
          <TouchableOpacity
            style={styles.trackBtn}
            onPress={() => navigation.navigate("OrderTracking", { orderId })}
          >
            <Ionicons name="location-outline" size={18} color="#4CAF50" />
            <Text style={styles.trackText}> Track Order</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.homeBtn}
            onPress={() => navigation.navigate("Home")}
          >
            <Text style={styles.homeText}>Back to Home</Text>
          </TouchableOpacity>
        </View>

      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  inner: {
    flex: 1, alignItems: "center", justifyContent: "center",
    paddingHorizontal: 24,
  },

  iconWrap: { marginBottom: 20 },

  title: { fontSize: 26, fontWeight: "700", color: "#111", textAlign: "center" },
  subtitle: { fontSize: 14, color: "#888", marginTop: 6, textAlign: "center" },

  orderIdCard: {
    backgroundColor: "#F1F8E9", borderRadius: 12,
    paddingHorizontal: 20, paddingVertical: 12,
    alignItems: "center", marginTop: 24, marginBottom: 8,
    borderWidth: 0.5, borderColor: "#C8E6C9", minWidth: 220,
  },
  orderIdLabel: { fontSize: 11, color: "#888", marginBottom: 4 },
  orderIdVal:   { fontSize: 15, fontWeight: "700", color: "#2E7D32", fontFamily: "monospace" },

  amountRow: {
    flexDirection: "row", gap: 8, alignItems: "center", marginBottom: 24,
  },
  amountLabel: { fontSize: 14, color: "#888" },
  amountVal:   { fontSize: 20, fontWeight: "700", color: "#111" },

  steps: {
    width: "100%", backgroundColor: "#FAFAFA",
    borderRadius: 14, padding: 16, gap: 12,
    borderWidth: 0.5, borderColor: "#eee",
  },
  stepRow:      { flexDirection: "row", alignItems: "center", gap: 10 },
  stepLabel:    { fontSize: 13, color: "#bbb" },
  stepLabelDone:{ color: "#2E7D32", fontWeight: "600" },

  btns: { width: "100%", marginTop: 32, gap: 12 },
  trackBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    borderWidth: 1.5, borderColor: "#4CAF50",
    borderRadius: 14, paddingVertical: 14,
  },
  trackText: { color: "#4CAF50", fontSize: 15, fontWeight: "700" },
  homeBtn: {
    backgroundColor: "#4CAF50", borderRadius: 14,
    paddingVertical: 14, alignItems: "center",
  },
  homeText: { color: "#fff", fontSize: 15, fontWeight: "700" },
});