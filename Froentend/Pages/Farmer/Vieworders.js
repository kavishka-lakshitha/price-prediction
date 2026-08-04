import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Image,
  StatusBar,
  ActivityIndicator,
  Alert,
  LayoutAnimation,
  Platform,
  UIManager,
} from "react-native";
import { OS } from "./Viewordersstyles";
import { MaterialIcons, MaterialCommunityIcons, Ionicons } from "@expo/vector-icons";
import {
  useFonts,
  Poppins_400Regular,
  Poppins_600SemiBold,
  Poppins_700Bold,
  Poppins_800ExtraBold,
} from "@expo-google-fonts/poppins";

// Enable LayoutAnimation on Android
if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// ── Mock Data ──────────────────────────────────────────────────────────────────
const MOCK_ORDERS = [
  {
    id: "ORD-1041",
    date: "2025-03-12",
    product: { name: "Tomato", photo: "https://upload.wikimedia.org/wikipedia/commons/8/89/Tomato_je.jpg" },
    quantity: 20,
    pricePerKg: 220,
    status: "Pending",
    buyer: { name: "Kamal Perera", phone: "077 123 4567", district: "Colombo" },
  },
  {
    id: "ORD-1038",
    date: "2025-03-10",
    product: { name: "Carrot", photo: "https://upload.wikimedia.org/wikipedia/commons/a/a2/Vegetable-Carrot-Bundle-wShadow.jpg" },
    quantity: 50,
    pricePerKg: 180,
    status: "Confirmed",
    buyer: { name: "Nimal Silva", phone: "071 987 6543", district: "Kandy" },
  },
  {
    id: "ORD-1031",
    date: "2025-03-07",
    product: { name: "Cabbage", photo: "https://upload.wikimedia.org/wikipedia/commons/6/6e/Cabbage_and_cross_section_on_white.jpg" },
    quantity: 30,
    pricePerKg: 120,
    status: "Delivered",
    buyer: { name: "Saman Fernando", phone: "076 555 8899", district: "Galle" },
  },
  {
    id: "ORD-1027",
    date: "2025-03-04",
    product: { name: "Beans", photo: "https://upload.wikimedia.org/wikipedia/commons/thumb/3/35/Phaseolus_vulgaris_6.jpg/1200px-Phaseolus_vulgaris_6.jpg" },
    quantity: 15,
    pricePerKg: 300,
    status: "Cancelled",
    buyer: { name: "Dilani Wickrama", phone: "070 222 3344", district: "Kurunegala" },
  },
];

// ── Status config ──────────────────────────────────────────────────────────────
const STATUS_CONFIG = {
  Pending:   { color: "#92400e", bg: "#fef3c7", border: "#fcd34d", icon: "schedule",       dot: "#f59e0b" },
  Confirmed: { color: "#065f46", bg: "#d1fae5", border: "#6ee7b7", icon: "check-circle",   dot: "#10b981" },
  Delivered: { color: "#1e3a8a", bg: "#dbeafe", border: "#93c5fd", icon: "local-shipping", dot: "#3b82f6" },
  Cancelled: { color: "#7f1d1d", bg: "#fee2e2", border: "#fca5a5", icon: "cancel",         dot: "#ef4444" },
};

// ── Order Card ─────────────────────────────────────────────────────────────────
function OrderCard({ order, onConfirm, onCancel }) {
  const [expanded, setExpanded] = useState(false);
  const sc = STATUS_CONFIG[order.status];
  const total = order.quantity * order.pricePerKg;
  const isPending = order.status === "Pending";

  const toggle = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpanded(prev => !prev);
  };

  return (
    <View style={OS.card}>

      {/* ── Collapsed header row — always visible ── */}
      <TouchableOpacity
        style={OS.cardHeader}
        activeOpacity={0.8}
        onPress={toggle}
      >
        {/* Product photo */}
        <Image source={{ uri: order.product.photo }} style={OS.headerPhoto} resizeMode="cover" />

        {/* Main info */}
        <View style={OS.headerInfo}>
          <Text style={OS.headerProductName}>{order.product.name}</Text>
          <Text style={OS.headerOrderId}>{order.id}  ·  {order.date}</Text>
          {/* Status badge */}
          <View style={[OS.statusBadge, { backgroundColor: sc.bg, borderColor: sc.border }]}>
            <View style={[OS.statusDot, { backgroundColor: sc.dot }]} />
            <MaterialIcons name={sc.icon} size={13} color={sc.color} />
            <Text style={[OS.statusBadgeText, { color: sc.color }]}>{order.status}</Text>
          </View>
        </View>

        {/* Total + expand button */}
        <View style={OS.headerRight}>
          <Text style={OS.headerTotal}>Rs {total.toLocaleString()}</Text>
          <View style={[OS.expandBtn, expanded && OS.expandBtnActive]}>
            <MaterialIcons
              name={expanded ? "keyboard-arrow-up" : "keyboard-arrow-down"}
              size={22}
              color={expanded ? "#fff" : "#2d7a4f"}
            />
          </View>
        </View>
      </TouchableOpacity>

      {/* ── Expanded details ── */}
      {expanded && (
        <View>
          <View style={OS.expandDivider} />

          {/* 3 info boxes */}
          <View style={OS.infoBoxRow}>
            <View style={OS.infoBox}>
              <MaterialCommunityIcons name="weight-kilogram" size={20} color="#7a9e76" />
              <Text style={OS.infoBoxValue}>{order.quantity} kg</Text>
              <Text style={OS.infoBoxLabel}>Quantity</Text>
            </View>
            <View style={[OS.infoBox, OS.infoBoxMiddle]}>
              <MaterialCommunityIcons name="tag-outline" size={20} color="#7a9e76" />
              <Text style={OS.infoBoxValue}>Rs {order.pricePerKg}</Text>
              <Text style={OS.infoBoxLabel}>Per kg</Text>
            </View>
            <View style={[OS.infoBox, OS.infoBoxLast]}>
              <MaterialCommunityIcons name="cash-multiple" size={20} color="#2d7a4f" />
              <Text style={[OS.infoBoxValue, OS.infoBoxTotalText]}>Rs {total.toLocaleString()}</Text>
              <Text style={OS.infoBoxLabel}>Total</Text>
            </View>
          </View>

          <View style={OS.expandDivider} />

          {/* Buyer details */}
          <View style={OS.buyerSection}>
            <Text style={OS.sectionLabel}>BUYER DETAILS</Text>
            <View style={OS.buyerCard}>
              <View style={OS.buyerAvatar}>
                <Text style={OS.buyerAvatarText}>{order.buyer.name.charAt(0)}</Text>
              </View>
              <View style={OS.buyerTextBlock}>
                <Text style={OS.buyerName}>{order.buyer.name}</Text>
                <View style={OS.buyerMetaRow}>
                  <MaterialIcons name="phone" size={13} color="#7a9e76" />
                  <Text style={OS.buyerMeta}>{order.buyer.phone}</Text>
                </View>
                <View style={OS.buyerMetaRow}>
                  <MaterialIcons name="location-on" size={13} color="#7a9e76" />
                  <Text style={OS.buyerMeta}>{order.buyer.district}</Text>
                </View>
              </View>
              <TouchableOpacity style={OS.callBtn}>
                <MaterialIcons name="call" size={20} color="#2d7a4f" />
                <Text style={OS.callBtnText}>Call</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Action buttons — Pending only */}
          {isPending && (
            <>
              <View style={OS.expandDivider} />
              <View style={OS.actionRow}>
                <TouchableOpacity style={OS.cancelBtn} onPress={() => onCancel(order.id)}>
                  <MaterialIcons name="close" size={17} color="#dc2626" />
                  <Text style={OS.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={OS.confirmBtn} onPress={() => onConfirm(order.id)}>
                  <MaterialIcons name="check" size={17} color="#fff" />
                  <Text style={OS.confirmBtnText}>Confirm Order</Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>
      )}

    </View>
  );
}

// ── Summary Tabs ───────────────────────────────────────────────────────────────
function SummaryTabs({ orders }) {
  const counts = {
    Pending:   orders.filter(o => o.status === "Pending").length,
    Confirmed: orders.filter(o => o.status === "Confirmed").length,
    Delivered: orders.filter(o => o.status === "Delivered").length,
    Cancelled: orders.filter(o => o.status === "Cancelled").length,
  };
  return (
    <View style={OS.summaryRow}>
      {Object.entries(counts).map(([status, count]) => {
        const sc = STATUS_CONFIG[status];
        return (
          <View key={status} style={OS.summaryTab}>
            <Text style={OS.summaryCount}>{count}</Text>
            <Text style={OS.summaryStatus}>{status}</Text>
          </View>
        );
      })}
    </View>
  );
}

// ── Main Screen ────────────────────────────────────────────────────────────────
export default function ViewOrders({ navigation }) {
  const [fontsLoaded] = useFonts({
    Poppins_400Regular,
    Poppins_600SemiBold,
    Poppins_700Bold,
    Poppins_800ExtraBold,
  });

  const [orders, setOrders] = useState(MOCK_ORDERS);

  const handleConfirm = (id) => {
    Alert.alert("Confirm Order", "Mark this order as confirmed?", [
      { text: "Cancel", style: "cancel" },
      { text: "Confirm", onPress: () =>
          setOrders(prev => prev.map(o => o.id === id ? { ...o, status: "Confirmed" } : o))
      },
    ]);
  };

  const handleCancel = (id) => {
    Alert.alert("Cancel Order", "Are you sure you want to cancel?", [
      { text: "No", style: "cancel" },
      { text: "Yes, Cancel", style: "destructive", onPress: () =>
          setOrders(prev => prev.map(o => o.id === id ? { ...o, status: "Cancelled" } : o))
      },
    ]);
  };

  if (!fontsLoaded) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#f0f4f0" }}>
        <ActivityIndicator size="large" color="#2d7a4f" />
      </View>
    );
  }

  return (
    <View style={OS.root}>
      <StatusBar barStyle="light-content" backgroundColor="#1a4a2e" />

      <View style={OS.header}>
        <TouchableOpacity style={OS.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color="rgba(255,255,255,0.8)" />
          <Text style={OS.backText}>Back</Text>
        </TouchableOpacity>
        <Text style={OS.headerTitle}>My Orders 📦</Text>
        <Text style={OS.headerSub}>{orders.length} total orders received</Text>
      </View>

      <SummaryTabs orders={orders} />

      <ScrollView
        style={OS.scroll}
        contentContainerStyle={OS.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {orders.map(order => (
          <OrderCard
            key={order.id}
            order={order}
            onConfirm={handleConfirm}
            onCancel={handleCancel}
          />
        ))}
      </ScrollView>
    </View>
  );
}