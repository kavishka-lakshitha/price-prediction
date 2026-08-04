import React, { useState, useEffect, useCallback } from "react";
import {
  View, Text, Image, TouchableOpacity, StyleSheet,
  SafeAreaView, FlatList, ActivityIndicator, Alert,
  StatusBar, RefreshControl,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";

// ─── CONFIG ───────────────────────────────────────────────────────────────────
const API_BASE_URL = "http://YOUR_API_URL/api";
const DEFAULT_IMAGE = "https://images.unsplash.com/photo-1540420773420-3366772f4999?w=300";

// ─── DEMO CART DATA ───────────────────────────────────────────────────────────
const DEMO_CART = [
  {
    cart_id: 1,
    vegetable_id: 14,
    farmer_id: 1,
    name: "Carrot",
    category: "Root",
    price: 150,
    quantity: 2,
    district: "Kandy",
    photos: [],
    farmer_name: "Kamal Perera",
    farm_name: "Perera Organic Farm",
  },
  {
    cart_id: 2,
    vegetable_id: 15,
    farmer_id: 2,
    name: "Broccoli",
    category: "Green",
    price: 320,
    quantity: 1,
    district: "Nuwara Eliya",
    photos: [],
    farmer_name: "Sunil Fernando",
    farm_name: "Highland Greens Farm",
  },
];

// ─── COMPONENT ────────────────────────────────────────────────────────────────
export default function CartScreen({ navigation }) {
  const [cartItems, setCartItems]   = useState([]);
  const [loading, setLoading]       = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updating, setUpdating]     = useState(null); // cart_id being updated

  useEffect(() => { fetchCart(); }, []);

  // ─── FETCH CART ─────────────────────────────────────────────────────────────
  async function fetchCart() {
    try {
      const token = await AsyncStorage.getItem("userToken");
      const res = await fetch(`${API_BASE_URL}/cart`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("fetch failed");
      const data = await res.json();
      setCartItems(data.items || []);
    } catch {
      setCartItems(DEMO_CART);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchCart();
  }, []);

  // ─── UPDATE QTY ─────────────────────────────────────────────────────────────
  async function updateQty(cartId, newQty) {
    if (newQty < 1) { removeItem(cartId); return; }
    setUpdating(cartId);

    // Optimistic update
    setCartItems(prev =>
      prev.map(i => i.cart_id === cartId ? { ...i, quantity: newQty } : i)
    );

    try {
      const token = await AsyncStorage.getItem("userToken");
      await fetch(`${API_BASE_URL}/cart/${cartId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ quantity: newQty }),
      });
    } catch {
      // keep optimistic update for demo
    } finally {
      setUpdating(null);
    }
  }

  // ─── REMOVE ITEM ────────────────────────────────────────────────────────────
  async function removeItem(cartId) {
    Alert.alert("Remove Item", "Remove this item from cart?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          setCartItems(prev => prev.filter(i => i.cart_id !== cartId));
          try {
            const token = await AsyncStorage.getItem("userToken");
            await fetch(`${API_BASE_URL}/cart/${cartId}`, {
              method: "DELETE",
              headers: { Authorization: `Bearer ${token}` },
            });
          } catch {}
        },
      },
    ]);
  }

  // ─── CLEAR CART ─────────────────────────────────────────────────────────────
  async function clearCart() {
    Alert.alert("Clear Cart", "Remove all items?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Clear All",
        style: "destructive",
        onPress: async () => {
          setCartItems([]);
          try {
            const token = await AsyncStorage.getItem("userToken");
            await fetch(`${API_BASE_URL}/cart`, {
              method: "DELETE",
              headers: { Authorization: `Bearer ${token}` },
            });
          } catch {}
        },
      },
    ]);
  }

  // ─── TOTALS ─────────────────────────────────────────────────────────────────
  const subtotal  = cartItems.reduce((s, i) => s + i.price * i.quantity, 0);
  const delivery  = subtotal > 0 ? 150 : 0;
  const total     = subtotal + delivery;

  // ─── CHECKOUT ───────────────────────────────────────────────────────────────
  function handleCheckout() {
    if (cartItems.length === 0) {
      Alert.alert("Cart Empty", "Add some vegetables first!");
      return;
    }
    navigation.navigate("Payment", {
      cartItems,
      subtotal,
      delivery,
      total,
    });
  }

  // ─── CART ITEM CARD ─────────────────────────────────────────────────────────
  function renderItem({ item }) {
    const imgSrc = item.photos?.length > 0
      ? { uri: item.photos[0] }
      : { uri: DEFAULT_IMAGE };
    const isUpdating = updating === item.cart_id;

    return (
      <View style={styles.itemCard}>
        <Image source={imgSrc} style={styles.itemImage} />

        <View style={styles.itemInfo}>
          <View style={styles.itemTopRow}>
            <Text style={styles.itemName}>{item.name}</Text>
            <TouchableOpacity onPress={() => removeItem(item.cart_id)}>
              <Ionicons name="trash-outline" size={18} color="#E53935" />
            </TouchableOpacity>
          </View>

          <Text style={styles.itemFarmer}>
            <Ionicons name="person-outline" size={11} /> {item.farmer_name}
          </Text>
          <Text style={styles.itemDistrict}>
            <Ionicons name="location-outline" size={11} /> {item.district}
          </Text>

          <View style={styles.itemBottom}>
            <Text style={styles.itemPrice}>
              Rs. {(item.price * item.quantity).toLocaleString()}
            </Text>

            <View style={styles.qtyBox}>
              <TouchableOpacity
                onPress={() => updateQty(item.cart_id, item.quantity - 1)}
                disabled={isUpdating}
              >
                <Text style={styles.qtyBtn}>-</Text>
              </TouchableOpacity>

              {isUpdating
                ? <ActivityIndicator size="small" color="#4CAF50" style={{ width: 28 }} />
                : <Text style={styles.qtyVal}>{item.quantity}</Text>
              }

              <TouchableOpacity
                onPress={() => updateQty(item.cart_id, item.quantity + 1)}
                disabled={isUpdating}
              >
                <Text style={styles.qtyBtn}>+</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    );
  }

  // ─── EMPTY STATE ─────────────────────────────────────────────────────────────
  function EmptyCart() {
    return (
      <View style={styles.emptyWrap}>
        <Ionicons name="cart-outline" size={72} color="#C8E6C9" />
        <Text style={styles.emptyTitle}>Cart is empty</Text>
        <Text style={styles.emptySubtitle}>Add fresh vegetables to get started</Text>
        <TouchableOpacity
          style={styles.shopBtn}
          onPress={() => navigation.navigate("Home")}
        >
          <Text style={styles.shopBtnText}>Browse Vegetables</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ─── RENDER ──────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator size="large" color="#4CAF50" style={{ marginTop: 40 }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      {/* ── HEADER ──────────────────────────────────────────────────────── */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={26} color="#000" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Cart</Text>
        {cartItems.length > 0
          ? <TouchableOpacity onPress={clearCart}>
              <Text style={styles.clearText}>Clear</Text>
            </TouchableOpacity>
          : <View style={{ width: 40 }} />
        }
      </View>

      {/* ── ITEM COUNT ──────────────────────────────────────────────────── */}
      {cartItems.length > 0 && (
        <Text style={styles.itemCount}>
          {cartItems.length} item{cartItems.length > 1 ? "s" : ""} in cart
        </Text>
      )}

      {/* ── LIST ────────────────────────────────────────────────────────── */}
      <FlatList
        data={cartItems}
        keyExtractor={i => String(i.cart_id)}
        renderItem={renderItem}
        contentContainerStyle={
          cartItems.length === 0 ? { flex: 1 } : styles.listContent
        }
        ListEmptyComponent={EmptyCart}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#4CAF50" />
        }
        ListFooterComponent={
          cartItems.length > 0 ? (
            <View style={styles.summaryCard}>
              <Text style={styles.summaryTitle}>Order Summary</Text>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Subtotal</Text>
                <Text style={styles.summaryVal}>Rs. {subtotal.toLocaleString()}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Delivery</Text>
                <Text style={styles.summaryVal}>Rs. {delivery.toLocaleString()}</Text>
              </View>
              <View style={[styles.summaryRow, styles.totalRow]}>
                <Text style={styles.totalLabel}>Total</Text>
                <Text style={styles.totalVal}>Rs. {total.toLocaleString()}</Text>
              </View>
            </View>
          ) : null
        }
      />

      {/* ── CHECKOUT BUTTON ─────────────────────────────────────────────── */}
     {cartItems.length > 0 && (
  <View style={styles.checkoutWrap}>
    <TouchableOpacity
      style={styles.checkoutBtn}
      onPress={() => navigation.navigate("PaymentScreen", { total })}
    >
      <Ionicons name="card-outline" size={20} color="#fff" />
      <Text style={styles.checkoutText}>
        Proceed to Payment • Rs. {total.toLocaleString()}
      </Text>
    </TouchableOpacity>
  </View>
)}
    </SafeAreaView>
  );
}

// ─── STYLES ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container:    { flex: 1, backgroundColor: "#F5F5F5" },

  header: {
    flexDirection: "row", alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18, paddingVertical: 14,
    backgroundColor: "#fff",
    borderBottomWidth: 0.5, borderBottomColor: "#eee",
  },
  headerTitle:  { fontSize: 18, fontWeight: "700" },
  clearText:    { fontSize: 13, color: "#E53935", fontWeight: "500" },
  itemCount:    { fontSize: 13, color: "#888", paddingHorizontal: 18, paddingTop: 12 },

  listContent:  { padding: 14, gap: 10 },

  itemCard: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderRadius: 14,
    overflow: "hidden",
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  itemImage: { width: 90, height: 90, resizeMode: "cover" },
  itemInfo:  { flex: 1, padding: 12, justifyContent: "space-between" },
  itemTopRow: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start",
  },
  itemName:    { fontSize: 15, fontWeight: "700", flex: 1 },
  itemFarmer:  { fontSize: 11, color: "#4CAF50", marginTop: 2 },
  itemDistrict:{ fontSize: 11, color: "#999" },
  itemBottom: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 6,
  },
  itemPrice: { fontSize: 15, fontWeight: "700", color: "#2E7D32" },
  qtyBox: {
    flexDirection: "row", backgroundColor: "#f1f1f1",
    borderRadius: 10, paddingHorizontal: 6, paddingVertical: 4,
    alignItems: "center", gap: 6,
  },
  qtyBtn: { fontSize: 20, paddingHorizontal: 6, color: "#333" },
  qtyVal: { fontSize: 14, fontWeight: "600", minWidth: 22, textAlign: "center" },

  summaryCard: {
    backgroundColor: "#fff", borderRadius: 14, margin: 4,
    padding: 16, marginTop: 10,
  },
  summaryTitle: { fontSize: 15, fontWeight: "700", marginBottom: 12 },
  summaryRow: {
    flexDirection: "row", justifyContent: "space-between", marginBottom: 8,
  },
  summaryLabel: { fontSize: 14, color: "#666" },
  summaryVal:   { fontSize: 14, color: "#333" },
  totalRow: {
    borderTopWidth: 0.5, borderTopColor: "#eee", paddingTop: 10, marginTop: 4,
  },
  totalLabel: { fontSize: 16, fontWeight: "700" },
  totalVal:   { fontSize: 16, fontWeight: "700", color: "#2E7D32" },

  checkoutWrap: {
    padding: 16, backgroundColor: "#fff",
    borderTopWidth: 0.5, borderTopColor: "#eee",
  },
  checkoutBtn: {
    backgroundColor: "#4CAF50", borderRadius: 14,
    paddingVertical: 15, flexDirection: "row",
    alignItems: "center", justifyContent: "center", gap: 8,
  },
  checkoutText: { color: "#fff", fontSize: 15, fontWeight: "700" },

  emptyWrap: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
  emptyTitle:    { fontSize: 18, fontWeight: "700", color: "#333" },
  emptySubtitle: { fontSize: 13, color: "#999" },
  shopBtn: {
    backgroundColor: "#4CAF50", paddingHorizontal: 24,
    paddingVertical: 12, borderRadius: 12, marginTop: 6,
  },
  shopBtnText: { color: "#fff", fontWeight: "700", fontSize: 14 },
});