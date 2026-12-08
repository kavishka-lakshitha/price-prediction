import React, { useState, useEffect, useCallback } from "react";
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
  RefreshControl,
  Linking,
} from "react-native";
import { OS } from "./Viewordersstyles";
import { MaterialIcons, MaterialCommunityIcons, Ionicons } from "@expo/vector-icons";
import { FARMER_URL } from "../../config";
import { useSession } from "../../context/AuthContext";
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

// ── Status config ──────────────────────────────────────────────────────────────
const STATUS_CONFIG = {
  Pending:   { color: "#92400e", bg: "#fef3c7", border: "#fcd34d", icon: "schedule",       dot: "#f59e0b" },
  Confirmed: { color: "#065f46", bg: "#d1fae5", border: "#6ee7b7", icon: "check-circle",   dot: "#10b981" },
  Delivered: { color: "#1e3a8a", bg: "#dbeafe", border: "#93c5fd", icon: "local-shipping", dot: "#3b82f6" },
  Cancelled: { color: "#7f1d1d", bg: "#fee2e2", border: "#fca5a5", icon: "cancel",         dot: "#ef4444" },
};

// ── Order Card ─────────────────────────────────────────────────────────────────
function OrderCard({ order, onConfirm, onCancel, onDeliver, onMessage }) {
  const [expanded, setExpanded] = useState(false);
  const sc = STATUS_CONFIG[order.status] || STATUS_CONFIG.Pending;
  const total = order.quantity * order.pricePerKg;
  const isPending = order.status === "Pending";
  const isConfirmed = order.status === "Confirmed";
  const phone = order.buyer.phone && order.buyer.phone !== "—" ? order.buyer.phone : null;
  const photoUri = order.product?.photo
    ? (String(order.product.photo).startsWith("http") ? order.product.photo : `${FARMER_URL}${order.product.photo}`)
    : null;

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
        {photoUri ? (
          <Image source={{ uri: photoUri }} style={OS.headerPhoto} resizeMode="cover" />
        ) : (
          <View style={[OS.headerPhoto, { backgroundColor: "#e8f0e6", alignItems: "center", justifyContent: "center" }]}>
            <MaterialCommunityIcons name="food-apple-outline" size={22} color="#7a9e76" />
          </View>
        )}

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
              <View style={{ gap: 6 }}>
                <TouchableOpacity style={[OS.callBtn, !phone && { opacity: 0.4 }]} disabled={!phone} onPress={() => Linking.openURL(`tel:${phone}`)}>
                  <MaterialIcons name="call" size={20} color="#2d7a4f" />
                  <Text style={OS.callBtnText}>Call</Text>
                </TouchableOpacity>
                <TouchableOpacity style={OS.callBtn} onPress={() => onMessage(order)}>
                  <MaterialIcons name="chat-bubble-outline" size={18} color="#2d7a4f" />
                  <Text style={OS.callBtnText}>Chat</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Delivery & payment */}
          <View style={OS.buyerSection}>
            <Text style={OS.sectionLabel}>DELIVERY & PAYMENT</Text>
            <View style={{ backgroundColor: "#f7faf6", borderRadius: 12, padding: 12, gap: 6 }}>
              <View style={OS.buyerMetaRow}>
                <MaterialIcons name="home" size={14} color="#7a9e76" />
                <Text style={[OS.buyerMeta, { flex: 1 }]}>{order.deliveryAddress || "Address not given — call the buyer"}</Text>
              </View>
              <View style={OS.buyerMetaRow}>
                <MaterialIcons name={order.paymentMethod === "PayHere" ? "credit-card" : "payments"} size={14} color="#7a9e76" />
                <Text style={OS.buyerMeta}>
                  {order.paymentMethod === "PayHere" ? `Online (PayHere) · ${order.paymentStatus}` : "Cash on delivery — collect the payment"}
                </Text>
              </View>
              {order.note ? (
                <View style={OS.buyerMetaRow}>
                  <MaterialIcons name="sticky-note-2" size={14} color="#7a9e76" />
                  <Text style={[OS.buyerMeta, { flex: 1 }]}>“{order.note}”</Text>
                </View>
              ) : null}
            </View>
          </View>

          {/* Confirmed: deliver or cancel */}
          {isConfirmed && (
            <>
              <View style={OS.expandDivider} />
              <View style={OS.actionRow}>
                <TouchableOpacity style={OS.cancelBtn} onPress={() => onCancel(order.id)}>
                  <MaterialIcons name="close" size={17} color="#dc2626" />
                  <Text style={OS.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={OS.confirmBtn} onPress={() => onDeliver(order.id)}>
                  <MaterialIcons name="local-shipping" size={17} color="#fff" />
                  <Text style={OS.confirmBtnText}>Mark Delivered</Text>
                </TouchableOpacity>
              </View>
            </>
          )}

          {/* Pending: confirm or cancel */}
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
          <View key={status} style={[OS.summaryTab, { backgroundColor: STATUS_CONFIG[status]?.bg, borderColor: STATUS_CONFIG[status]?.border }]}>
            <Text style={[OS.summaryCount, { color: STATUS_CONFIG[status]?.color }]}>{count}</Text>
            <Text style={[OS.summaryStatus, { color: STATUS_CONFIG[status]?.color }]}>{status}</Text>
          </View>
        );
      })}
    </View>
  );
}

// ── Main Screen ────────────────────────────────────────────────────────────────
export default function ViewOrders({ navigation, route }) {
  const { farmerId, token } = useSession(route);

  const [fontsLoaded] = useFonts({
    Poppins_400Regular,
    Poppins_600SemiBold,
    Poppins_700Bold,
    Poppins_800ExtraBold,
  });

  const [orders, setOrders]         = useState([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const headers = {
    "Content-Type": "application/json",
    "ngrok-skip-browser-warning": "true",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  const mapOrder = (o) => ({
    id: `#${o.id}`,
    rawId: o.id,
    date: o.date ? new Date(o.date).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "",
    product: { name: o.product?.name || "Vegetable", photo: o.product?.photo || null },
    quantity: Number(o.quantity) || 0,
    pricePerKg: Number(o.pricePerKg) || 0,
    status: o.status,
    paymentMethod: o.paymentMethod || "COD",
    paymentStatus: o.paymentStatus || "Unpaid",
    deliveryAddress: o.deliveryAddress,
    note: o.note,
    buyer: {
      id: o.buyer?.id,
      name: o.buyer?.name || "Buyer",
      phone: o.buyer?.phone || "—",
      district: o.buyer?.district || "—",
    },
  });

  const load = useCallback(async (isRefresh = false) => {
    if (!farmerId) { setLoading(false); setError("Missing farmer session. Please sign in again."); return; }
    if (!isRefresh) setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${FARMER_URL}/orders/farmer/${farmerId}?limit=100`, { headers });
      const data = await res.json();
      if (res.ok && data.success) {
        setOrders((data.data || []).map(mapOrder));
      } else {
        setError(data.error || "Could not load orders.");
      }
    } catch {
      setError("Could not reach the server. Check your connection.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [farmerId, token]);

  useEffect(() => { load(); }, [load]);

  const updateStatus = (rawId, status, title, message) => {
    Alert.alert(title, message, [
      { text: "No", style: "cancel" },
      {
        text: "Yes",
        onPress: async () => {
          try {
            const res = await fetch(`${FARMER_URL}/orders/${rawId}/status`, {
              method: "PATCH",
              headers,
              body: JSON.stringify({ status, farmerId }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
              setOrders(prev => prev.map(o => o.rawId === rawId ? { ...o, status } : o));
            } else {
              Alert.alert("Error", data.error || "Could not update the order.");
            }
          } catch {
            Alert.alert("Error", "Could not reach the server. Check your connection.");
          }
        },
      },
    ]);
  };

  const handleConfirm = (id) => {
    const rawId = orders.find(o => o.id === id)?.rawId;
    if (rawId != null) updateStatus(rawId, "Confirmed", "Confirm Order", "Mark this order as confirmed?");
  };

  const handleCancel = (id) => {
    const o = orders.find(x => x.id === id);
    if (o) updateStatus(o.rawId, "Cancelled", "Cancel order?", `The buyer will be notified and ${o.quantity} kg goes back into your stock.${o.paymentStatus === "Paid" ? " This order was paid online — you must refund the buyer." : ""}`);
  };

  const handleDeliver = (id) => {
    const rawId = orders.find(o => o.id === id)?.rawId;
    if (rawId != null) updateStatus(rawId, "Delivered", "Mark as delivered?", "Only do this after the buyer has received the order. This cannot be changed later.");
  };

  const handleMessage = (order) => {
    if (!order.buyer.id) return;
    navigation.navigate("FarmerChatScreen", { buyerId: order.buyer.id, buyerName: order.buyer.name, farmerId, token, orderId: order.rawId });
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
        <TouchableOpacity accessibilityLabel="Back" style={OS.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color="rgba(255,255,255,0.8)" />
          <Text style={OS.backText}>Back</Text>
        </TouchableOpacity>
        <Text style={OS.headerTitle}>My Orders 📦</Text>
        <Text style={OS.headerSub}>
          {loading ? "Loading orders..." : `${orders.length} total orders received`}
        </Text>
      </View>

      <SummaryTabs orders={orders} />

      <ScrollView
        style={OS.scroll}
        contentContainerStyle={OS.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); load(true); }}
            tintColor="#2d7a4f"
          />
        }
      >
        {loading ? (
          <View style={{ alignItems: "center", marginTop: 50 }}>
            <ActivityIndicator size="large" color="#2d7a4f" />
          </View>
        ) : error ? (
          <View style={{ alignItems: "center", marginTop: 50, gap: 10, paddingHorizontal: 30 }}>
            <MaterialIcons name="cloud-off" size={36} color="#7a9e76" />
            <Text style={{ color: "#7a9e76", textAlign: "center" }}>{error}</Text>
            <TouchableOpacity onPress={() => load()}>
              <Text style={{ color: "#2d7a4f", fontWeight: "700" }}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : orders.length === 0 ? (
          <View style={{ alignItems: "center", marginTop: 50, gap: 10, paddingHorizontal: 30 }}>
            <MaterialCommunityIcons name="clipboard-text-outline" size={40} color="#7a9e76" />
            <Text style={{ color: "#7a9e76", textAlign: "center" }}>No orders yet</Text>
            <Text style={{ color: "#a0b8a0", textAlign: "center", fontSize: 12 }}>
              Orders from buyers will appear here once they purchase your listings.
            </Text>
          </View>
        ) : (
          orders.map(order => (
            <OrderCard
              key={order.rawId}
              order={order}
              onConfirm={handleConfirm}
              onCancel={handleCancel}
              onDeliver={handleDeliver}
              onMessage={handleMessage}
            />
          ))
        )}
      </ScrollView>
    </View>
  );
}