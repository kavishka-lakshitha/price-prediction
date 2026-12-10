// Vieworders.js — the farmer's orders: filter by status, confirm, deliver, cancel,
// call or chat with the buyer, and arrange transport.
import React, { useState, useEffect, useCallback, useMemo } from "react";
import { View, ScrollView, TouchableOpacity, Image, StatusBar, ActivityIndicator, LayoutAnimation, Platform, UIManager, RefreshControl, Linking, StyleSheet } from "react-native";
import { Text, Alert } from "../../i18n/autoTranslate"; // shows the text in Sinhala when Sinhala is selected
import { LinearGradient } from "expo-linear-gradient";
import { MaterialIcons, MaterialCommunityIcons, Ionicons } from "@expo/vector-icons";
import { FARMER_URL } from "../../config";
import { useSession } from "../../context/AuthContext";
import { useAppFonts } from "../../theme/fonts";
import { fonts, shadow } from "../../theme";
import { vegetableImage } from "../../constants/images";

if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const C = {
  bg: "#F3F7F4", card: "#FFFFFF", line: "#E3ECE6", soft: "#F6FAF7",
  text: "#13261C", sub: "#5F7468", muted: "#8A9C91",
  green: "#1F6A45", greenDark: "#0F3322", red: "#C62828",
};

const STATUS = {
  Pending:   { color: "#9A5B00", bg: "#FFF4DE", icon: "schedule" },
  Confirmed: { color: "#1F6A45", bg: "#E3F4EA", icon: "check-circle" },
  Delivered: { color: "#1E4F9A", bg: "#E5EEFB", icon: "local-shipping" },
  Cancelled: { color: "#B3261E", bg: "#FDE8E6", icon: "cancel" },
};
const FILTERS = ["All", "Pending", "Confirmed", "Delivered", "Cancelled"];
const money = (n) => `Rs ${Number(n || 0).toLocaleString()}`;

function StatusPill({ status }) {
  const sc = STATUS[status] || STATUS.Pending;
  return (
    <View style={[s.pill, { backgroundColor: sc.bg }]}>
      <MaterialIcons name={sc.icon} size={12} color={sc.color} />
      <Text style={[s.pillText, { color: sc.color }]}>{status}</Text>
    </View>
  );
}

function OrderCard({ order, onConfirm, onCancel, onDeliver, onMessage, onTransport }) {
  const [open, setOpen] = useState(false);
  const total = order.quantity * order.pricePerKg;
  const isPending = order.status === "Pending";
  const isConfirmed = order.status === "Confirmed";
  const phone = order.buyer.phone && order.buyer.phone !== "—" ? order.buyer.phone : null;
  const photo = order.product?.photo
    ? (String(order.product.photo).startsWith("http") ? order.product.photo : `${FARMER_URL}${order.product.photo}`)
    : vegetableImage(order.product.name);
  const toggle = () => { LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut); setOpen((v) => !v); };

  return (
    <View style={s.card}>
      {/* Top: photo, product, status */}
      <View style={s.cardTop}>
        <Image source={{ uri: photo }} style={s.photo} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={s.product} numberOfLines={1}>{order.product.name}</Text>
          <Text style={s.meta}>{order.id} · {order.date}</Text>
        </View>
        <StatusPill status={order.status} />
      </View>

      {/* Amount line */}
      <View style={s.amountRow}>
        <Text style={s.amountCalc}>{order.quantity} kg × {money(order.pricePerKg)}</Text>
        <Text style={s.amountTotal}>{money(total)}</Text>
      </View>

      {/* Buyer */}
      <View style={s.buyerRow}>
        <View style={s.avatar}><Text style={s.avatarText}>{order.buyer.name.charAt(0).toUpperCase()}</Text></View>
        <View style={{ flex: 1 }}>
          <Text style={s.buyerName} numberOfLines={1}>{order.buyer.name}</Text>
          <Text style={s.meta} numberOfLines={1}>{order.buyer.district}</Text>
        </View>
        <TouchableOpacity accessibilityLabel="Call buyer" style={[s.roundBtn, !phone && { opacity: 0.35 }]} disabled={!phone} onPress={() => Linking.openURL(`tel:${phone}`)}>
          <MaterialIcons name="call" size={18} color={C.green} />
        </TouchableOpacity>
        <TouchableOpacity accessibilityLabel="Chat with buyer" style={s.roundBtn} onPress={() => onMessage(order)}>
          <MaterialIcons name="chat-bubble-outline" size={17} color={C.green} />
        </TouchableOpacity>
      </View>

      {/* Details toggle */}
      <TouchableOpacity style={s.detailsToggle} onPress={toggle} activeOpacity={0.7}>
        <Text style={s.detailsToggleText}>{open ? "Hide details" : "Delivery & payment"}</Text>
        <MaterialIcons name={open ? "expand-less" : "expand-more"} size={18} color={C.sub} />
      </TouchableOpacity>
      {open && (
        <View style={s.details}>
          <View style={s.detailRow}>
            <MaterialIcons name="place" size={15} color={C.muted} />
            <Text style={s.detailText}>{order.deliveryAddress || "Address not given — call the buyer"}</Text>
          </View>
          <View style={s.detailRow}>
            <MaterialIcons name={order.paymentMethod === "PayHere" ? "credit-card" : "payments"} size={15} color={C.muted} />
            <Text style={s.detailText}>
              {order.paymentMethod === "PayHere" ? `Online (PayHere) · ${order.paymentStatus}` : "Cash on delivery — collect the payment"}
            </Text>
          </View>
          {phone ? (
            <View style={s.detailRow}>
              <MaterialIcons name="phone" size={15} color={C.muted} />
              <Text style={s.detailText}>{phone}</Text>
            </View>
          ) : null}
          {order.note ? (
            <View style={s.detailRow}>
              <MaterialIcons name="sticky-note-2" size={15} color={C.muted} />
              <Text style={s.detailText}>“{order.note}”</Text>
            </View>
          ) : null}
        </View>
      )}

      {/* Actions */}
      {isPending && (
        <View style={s.actions}>
          <TouchableOpacity style={s.btnGhost} onPress={() => onCancel(order.id)} activeOpacity={0.8}>
            <Text style={s.btnGhostText}>Decline</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.btnPrimary} onPress={() => onConfirm(order.id)} activeOpacity={0.85}>
            <MaterialIcons name="check" size={17} color="#fff" />
            <Text style={s.btnPrimaryText}>Confirm order</Text>
          </TouchableOpacity>
        </View>
      )}
      {isConfirmed && (
        <View style={{ gap: 10, marginTop: 12 }}>
          {onTransport ? (
            <TouchableOpacity style={s.btnTransport} onPress={() => onTransport(order)} activeOpacity={0.85}>
              <MaterialCommunityIcons name="truck-fast-outline" size={18} color="#A35200" />
              <Text style={s.btnTransportText}>Arrange transport</Text>
            </TouchableOpacity>
          ) : null}
          <View style={[s.actions, { marginTop: 0 }]}>
            <TouchableOpacity style={s.btnGhost} onPress={() => onCancel(order.id)} activeOpacity={0.8}>
              <Text style={s.btnGhostText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.btnPrimary} onPress={() => onDeliver(order.id)} activeOpacity={0.85}>
              <MaterialIcons name="local-shipping" size={17} color="#fff" />
              <Text style={s.btnPrimaryText}>Mark delivered</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

export default function ViewOrders({ navigation, route }) {
  const { farmerId, token } = useSession(route);

  const fontsLoaded = useAppFonts();
  const [filter, setFilter] = useState("All");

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

  // Book a lorry for this order: load, buyer address and district are filled in
  const handleTransport = (order) => {
    navigation.navigate("FindTransport", {
      farmerId, token,
      order: {
        orderId: order.rawId, produce: order.product.name, loadKg: order.quantity,
        dropAddress: order.deliveryAddress || "", dropDistrict: order.buyer.district !== "—" ? order.buyer.district : "",
        buyerName: order.buyer.name,
      },
    });
  };

  const handleMessage = (order) => {
    if (!order.buyer.id) return;
    navigation.navigate("FarmerChatScreen", { buyerId: order.buyer.id, buyerName: order.buyer.name, farmerId, token, orderId: order.rawId });
  };

  const counts = useMemo(() => {
    const c = { All: orders.length };
    FILTERS.slice(1).forEach((f) => { c[f] = orders.filter((o) => o.status === f).length; });
    return c;
  }, [orders]);
  const visible = filter === "All" ? orders : orders.filter((o) => o.status === filter);
  const earned = orders.filter((o) => o.status === "Delivered").reduce((sum, o) => sum + o.quantity * o.pricePerKg, 0);

  if (!fontsLoaded) {
    return (
      <View style={[s.root, { alignItems: "center", justifyContent: "center" }]}>
        <ActivityIndicator size="large" color={C.green} />
      </View>
    );
  }

  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" backgroundColor={C.greenDark} />

      {/* Header */}
      <LinearGradient colors={["#0F3322", "#1F6A45"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.header}>
        <View style={s.headerTop}>
          <TouchableOpacity accessibilityLabel="Back" style={s.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={20} color="#fff" />
          </TouchableOpacity>
          <Text style={s.headerTitle}>My Orders</Text>
          <TouchableOpacity accessibilityLabel="Refresh" style={s.backBtn} onPress={() => load()}>
            <Ionicons name="refresh" size={19} color="#fff" />
          </TouchableOpacity>
        </View>
        <View style={s.summary}>
          <View style={s.summaryItem}>
            <Text style={s.summaryValue}>{counts.All}</Text>
            <Text style={s.summaryLabel}>Total orders</Text>
          </View>
          <View style={s.summaryDivider} />
          <View style={s.summaryItem}>
            <Text style={s.summaryValue}>{counts.Pending}</Text>
            <Text style={s.summaryLabel}>Need action</Text>
          </View>
          <View style={s.summaryDivider} />
          <View style={s.summaryItem}>
            <Text style={s.summaryValue} numberOfLines={1}>{money(earned)}</Text>
            <Text style={s.summaryLabel}>Delivered value</Text>
          </View>
        </View>
      </LinearGradient>

      {/* Status filter */}
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filters}>
          {FILTERS.map((f) => {
            const active = f === filter;
            return (
              <TouchableOpacity key={f} onPress={() => setFilter(f)} activeOpacity={0.8} style={[s.filter, active && s.filterActive]}>
                <Text style={[s.filterText, active && s.filterTextActive]}>{f}</Text>
                <View style={[s.filterCount, active && s.filterCountActive]}>
                  <Text style={[s.filterCountText, active && { color: C.green }]}>{counts[f] || 0}</Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }} tintColor={C.green} />}
      >
        {loading ? (
          <View style={s.state}><ActivityIndicator size="large" color={C.green} /></View>
        ) : error ? (
          <View style={s.state}>
            <View style={s.stateIcon}><MaterialIcons name="cloud-off" size={30} color={C.sub} /></View>
            <Text style={s.stateTitle}>Could not load orders</Text>
            <Text style={s.stateText}>{error}</Text>
            <TouchableOpacity style={[s.btnPrimary, { flex: 0, paddingHorizontal: 26, marginTop: 6 }]} onPress={() => load()}>
              <Text style={s.btnPrimaryText}>Try again</Text>
            </TouchableOpacity>
          </View>
        ) : visible.length === 0 ? (
          <View style={s.state}>
            <View style={s.stateIcon}><MaterialCommunityIcons name="clipboard-text-outline" size={30} color={C.sub} /></View>
            <Text style={s.stateTitle}>{filter === "All" ? "No orders yet" : `No ${filter.toLowerCase()} orders`}</Text>
            <Text style={s.stateText}>
              {filter === "All" ? "Orders from buyers will appear here once they buy your listings." : "Orders with this status will appear here."}
            </Text>
          </View>
        ) : (
          visible.map((order) => (
            <OrderCard
              key={order.rawId}
              order={order}
              onConfirm={handleConfirm}
              onCancel={handleCancel}
              onDeliver={handleDeliver}
              onMessage={handleMessage}
              onTransport={handleTransport}
            />
          ))
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },

  header: { paddingTop: Platform.OS === "ios" ? 54 : 40, paddingHorizontal: 18, paddingBottom: 18, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  headerTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  backBtn: { width: 40, height: 40, borderRadius: 13, backgroundColor: "rgba(255,255,255,0.14)", alignItems: "center", justifyContent: "center" },
  headerTitle: { fontFamily: fonts.bold, fontSize: 19, color: "#fff" },
  summary: { flexDirection: "row", alignItems: "center", marginTop: 18, backgroundColor: "rgba(255,255,255,0.10)", borderRadius: 16, paddingVertical: 12, borderWidth: 1, borderColor: "rgba(255,255,255,0.14)" },
  summaryItem: { flex: 1, alignItems: "center", paddingHorizontal: 6 },
  summaryValue: { fontFamily: fonts.bold, fontSize: 17, color: "#fff" },
  summaryLabel: { fontFamily: fonts.medium, fontSize: 11, color: "rgba(230,246,236,0.8)", marginTop: 1 },
  summaryDivider: { width: 1, height: 30, backgroundColor: "rgba(255,255,255,0.18)" },

  filters: { paddingHorizontal: 16, paddingVertical: 14, gap: 8 },
  filter: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 8, paddingLeft: 14, paddingRight: 8, borderRadius: 999, backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  filterActive: { backgroundColor: C.green, borderColor: C.green },
  filterText: { fontFamily: fonts.semibold, fontSize: 13, color: C.sub },
  filterTextActive: { color: "#fff" },
  filterCount: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: C.soft, alignItems: "center", justifyContent: "center" },
  filterCountActive: { backgroundColor: "#fff" },
  filterCountText: { fontFamily: fonts.bold, fontSize: 11, color: C.sub },

  list: { paddingHorizontal: 16, paddingBottom: 40, gap: 12 },

  card: { backgroundColor: C.card, borderRadius: 18, padding: 14, borderWidth: 1, borderColor: C.line, ...shadow.soft },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  photo: { width: 52, height: 52, borderRadius: 14, backgroundColor: C.soft },
  product: { fontFamily: fonts.bold, fontSize: 15.5, color: C.text },
  meta: { fontFamily: fonts.medium, fontSize: 12, color: C.muted },
  pill: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  pillText: { fontFamily: fonts.semibold, fontSize: 11.5 },

  amountRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 12, paddingVertical: 10, paddingHorizontal: 12, backgroundColor: C.soft, borderRadius: 12 },
  amountCalc: { fontFamily: fonts.medium, fontSize: 13, color: C.sub },
  amountTotal: { fontFamily: fonts.bold, fontSize: 16, color: C.green },

  buyerRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 12 },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: "#E3F4EA", alignItems: "center", justifyContent: "center" },
  avatarText: { fontFamily: fonts.bold, fontSize: 14, color: C.green },
  buyerName: { fontFamily: fonts.semibold, fontSize: 13.5, color: C.text },
  roundBtn: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center", backgroundColor: C.card },

  detailsToggle: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: C.line },
  detailsToggleText: { fontFamily: fonts.semibold, fontSize: 12.5, color: C.sub },
  details: { gap: 8, marginTop: 8 },
  detailRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  detailText: { flex: 1, fontFamily: fonts.regular, fontSize: 12.5, color: C.text, lineHeight: 18 },

  actions: { flexDirection: "row", gap: 10, marginTop: 12 },
  btnGhost: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: "#F1C7C3", backgroundColor: "#FFF" },
  btnGhostText: { fontFamily: fonts.semibold, fontSize: 13.5, color: C.red },
  btnPrimary: { flex: 1.6, flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center", paddingVertical: 12, borderRadius: 12, backgroundColor: C.green },
  btnPrimaryText: { fontFamily: fonts.bold, fontSize: 13.5, color: "#fff" },
  btnTransport: { flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", paddingVertical: 11, borderRadius: 12, backgroundColor: "#FFF5E6", borderWidth: 1, borderColor: "#F5CF95" },
  btnTransportText: { fontFamily: fonts.bold, fontSize: 13.5, color: "#A35200" },

  state: { alignItems: "center", marginTop: 60, paddingHorizontal: 30, gap: 8 },
  stateIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: "#E7EFEA", alignItems: "center", justifyContent: "center", marginBottom: 4 },
  stateTitle: { fontFamily: fonts.bold, fontSize: 16, color: C.text },
  stateText: { fontFamily: fonts.regular, fontSize: 13, color: C.sub, textAlign: "center", lineHeight: 19 },
});
