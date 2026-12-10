import React, { useState, useEffect, useCallback } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { useSession } from "../../context/AuthContext";
import { buyerApi } from "../../services/api";
import { ErrorState } from "../../components/feedback";
import { View, FlatList, TouchableOpacity, StatusBar, ActivityIndicator } from "react-native";
import { Text } from "../../i18n/autoTranslate"; // shows the text in Sinhala when Sinhala is selected
import {
  useFonts, Poppins_400Regular, Poppins_500Medium,
  Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold,
} from "@expo-google-fonts/poppins";
import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import { BASE_URL } from "../../config";
import { buyerColors as THEME } from "../../theme/buyer";

const STATUS_CONFIG = {
  Pending:   { bg:"#fff8e1", color:"#b07d00", label:"Pending",   icon:"time-outline"          },
  Confirmed: { bg:"#e3f2fd", color:"#1565c0", label:"Confirmed", icon:"checkmark-circle-outline" },
  Delivered: { bg:"#e8f5e9", color:"#2e7d32", label:"Delivered", icon:"bag-check-outline"      },
  Cancelled: { bg:"#ffebee", color:"#c62828", label:"Cancelled", icon:"close-circle-outline"   },
};

function StatusBadge({ status }) {
  const cfg = STATUS_CONFIG[status] || { bg:"#f0f0f0", color:"#666", label:status, icon:"help-outline" };
  return (
    <View style={{ flexDirection:"row", alignItems:"center", gap:4, backgroundColor:cfg.bg, paddingHorizontal:10, paddingVertical:5, borderRadius:20 }}>
      <Ionicons name={cfg.icon} size={12} color={cfg.color} />
      <Text style={{ fontSize:11, fontFamily:"Poppins_600SemiBold", color:cfg.color }}>{cfg.label}</Text>
    </View>
  );
}

function getVegEmoji(name = "") {
  const n = name?.toLowerCase() || "";
  if (n.includes("carrot"))   return "🥕";
  if (n.includes("tomato"))   return "🍅";
  if (n.includes("cabbage"))  return "🥬";
  if (n.includes("potato"))   return "🥔";
  if (n.includes("onion"))    return "🧅";
  if (n.includes("bean"))     return "🫘";
  if (n.includes("broccoli")) return "🥦";
  return "🥗";
}

function formatDate(d) {
  if (!d) return "";
  const diff = Math.floor((Date.now() - new Date(d)) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  if (diff < 7)  return diff + " days ago";
  return new Date(d).toLocaleDateString("en-US", { day:"numeric", month:"short" });
}

const FILTER_TABS = ["All", "Pending", "Confirmed", "Delivered", "Cancelled"];

export default function MyOrders({ navigation, route }) {
  const { token, buyerId } = useSession(route);
  const [loadError, setLoadError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const navParams = { token, buyerId, id: buyerId };

  const [orders, setOrders]     = useState([]);
  const [loading, setLoading]   = useState(true);
  const [activeTab, setActiveTab] = useState("All");

  const [fontsLoaded] = useFonts({
    Poppins_400Regular, Poppins_500Medium,
    Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold,
  });

  const fetchOrders = async () => {
    setLoadError(null);
    try {
      const data = await buyerApi.get(`/orders/buyer/${buyerId}`, { token });
      setOrders(data.data || []);
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };
  // reload whenever the screen is shown (status may have changed)
  useFocusEffect(useCallback(() => { fetchOrders(); }, [buyerId, token]));

  const filtered = activeTab === "All"
    ? orders
    : orders.filter(o => o.status?.toLowerCase() === activeTab.toLowerCase());

  if (!fontsLoaded) return (
    <View style={{ flex:1, alignItems:"center", justifyContent:"center", backgroundColor:THEME.bg }}>
      <ActivityIndicator size="large" color={THEME.primary} />
    </View>
  );

  const renderOrder = ({ item: order }) => {
    const emoji = getVegEmoji(order.vegetable_name || order.name);
    return (
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => navigation.navigate("OrderDetail", { orderId: order.id, token, buyerId })}
        style={{
        backgroundColor: THEME.card, borderRadius:16,
        borderWidth:0.5, borderColor:THEME.border,
        marginBottom:12, overflow:"hidden",
      }}>
        {/* Top Row */}
        <View style={{
          flexDirection:"row", alignItems:"center",
          padding:14, borderBottomWidth:0.5, borderBottomColor:THEME.border,
        }}>
          {/* Emoji Icon */}
          <View style={{ width:52, height:52, borderRadius:14, backgroundColor:THEME.primaryBg, alignItems:"center", justifyContent:"center", marginRight:12 }}>
            <Text style={{ fontSize:28 }}>{emoji}</Text>
          </View>
          <View style={{ flex:1 }}>
            <Text style={{ fontSize:14, fontFamily:"Poppins_700Bold", color:THEME.textDark, marginBottom:2 }}>
              {order.vegetable_name || order.name || "Vegetable"}
            </Text>
            <Text style={{ fontSize:11, fontFamily:"Poppins_400Regular", color:THEME.textLight }}>
              {order.farm_name || order.farmer || "Farm"} · {order.district || ""}
            </Text>
          </View>
          <StatusBadge status={order.status || "pending"} />
        </View>

        {/* Details Row */}
        <View style={{ flexDirection:"row", padding:14, gap:0 }}>
          <View style={{ flex:1, alignItems:"center" }}>
            <Text style={{ fontSize:10, fontFamily:"Poppins_400Regular", color:THEME.textLight, marginBottom:3 }}>Quantity</Text>
            <Text style={{ fontSize:13, fontFamily:"Poppins_700Bold", color:THEME.textDark }}>
              {order.quantity || order.qty || 0} kg
            </Text>
          </View>
          <View style={{ width:0.5, backgroundColor:THEME.border }} />
          <View style={{ flex:1, alignItems:"center" }}>
            <Text style={{ fontSize:10, fontFamily:"Poppins_400Regular", color:THEME.textLight, marginBottom:3 }}>Total</Text>
            <Text style={{ fontSize:13, fontFamily:"Poppins_700Bold", color:THEME.primary }}>
              Rs.{order.total_price || order.total || "—"}
            </Text>
          </View>
          <View style={{ width:0.5, backgroundColor:THEME.border }} />
          <View style={{ flex:1, alignItems:"center" }}>
            <Text style={{ fontSize:10, fontFamily:"Poppins_400Regular", color:THEME.textLight, marginBottom:3 }}>Date</Text>
            <Text style={{ fontSize:11, fontFamily:"Poppins_600SemiBold", color:THEME.textDark }}>
              {formatDate(order.created_at || order.date)}
            </Text>
          </View>
        </View>
        <View style={{ flexDirection:"row", alignItems:"center", gap:6, paddingHorizontal:14, paddingBottom:12 }}>
          <Ionicons name={order.payment_method === "PayHere" ? "card-outline" : "cash-outline"} size={14} color={THEME.textLight} />
          <Text style={{ fontSize:11.5, fontFamily:"Poppins_500Medium", color:THEME.textMid }}>
            {order.payment_method === "PayHere" ? "PayHere" : "Cash on delivery"} · {order.payment_method === "PayHere" ? (order.payment_status || "Unpaid") : order.status === "Delivered" ? "Paid on delivery" : "Pay on delivery"}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={{ flex:1, backgroundColor:THEME.bg }}>
      <StatusBar barStyle="light-content" backgroundColor={THEME.primaryDark} />

      {/* Header */}
      <View style={{ backgroundColor:THEME.primaryDark, paddingHorizontal:16, paddingTop:52, paddingBottom:16 }}>
        <View style={{ flexDirection:"row", alignItems:"center", gap:12, marginBottom:4 }}>
          <TouchableOpacity accessibilityLabel="Back" onPress={() => navigation.goBack()}
            style={{ width:36, height:36, borderRadius:10, backgroundColor:"rgba(255,255,255,0.15)", alignItems:"center", justifyContent:"center" }}>
            <Ionicons name="arrow-back" size={18} color="#fff" />
          </TouchableOpacity>
          <View>
            <Text style={{ fontSize:18, fontFamily:"Poppins_800ExtraBold", color:"#fff" }}>My Orders</Text>
            <Text style={{ fontSize:11, fontFamily:"Poppins_400Regular", color:"rgba(255,255,255,0.6)" }}>
              {loading ? "Loading..." : `${filtered.length} orders`}
            </Text>
          </View>
        </View>
      </View>

      {/* Filter Tabs */}
      <View style={{ backgroundColor:THEME.card, borderBottomWidth:0.5, borderBottomColor:THEME.border }}>
        <FlatList
          data={FILTER_TABS}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal:16, paddingVertical:12, gap:8 }}
          keyExtractor={item => item}
          renderItem={({ item: tab }) => (
            <TouchableOpacity onPress={() => setActiveTab(tab)}
              style={{
                paddingHorizontal:16, paddingVertical:7, borderRadius:20,
                backgroundColor: activeTab === tab ? THEME.primary : THEME.primaryBg,
                borderWidth:0.5,
                borderColor: activeTab === tab ? THEME.primary : THEME.border,
              }}>
              <Text style={{
                fontSize:12, fontFamily:"Poppins_600SemiBold",
                color: activeTab === tab ? "#fff" : THEME.textMid,
              }}>{tab}</Text>
            </TouchableOpacity>
          )}
        />
      </View>

      {/* Orders List */}
      {loading ? (
        <View style={{ flex:1, alignItems:"center", justifyContent:"center" }}>
          <ActivityIndicator size="large" color={THEME.primary} />
          <Text style={{ fontSize:13, fontFamily:"Poppins_400Regular", color:THEME.textLight, marginTop:12 }}>
            Loading your orders...
          </Text>
        </View>
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={() => { setLoading(true); fetchOrders(); }} />
      ) : filtered.length === 0 ? (
        <View style={{ flex:1, alignItems:"center", justifyContent:"center", paddingHorizontal:40 }}>
          <Text style={{ fontSize:52 }}>📋</Text>
          <Text style={{ fontSize:16, fontFamily:"Poppins_600SemiBold", color:THEME.textMid, marginTop:16, textAlign:"center" }}>
            No orders yet
          </Text>
          <Text style={{ fontSize:13, fontFamily:"Poppins_400Regular", color:THEME.textLight, marginTop:6, textAlign:"center" }}>
            {activeTab === "All" ? "Start browsing fresh vegetables!" : `No ${activeTab.toLowerCase()} orders`}
          </Text>
          {activeTab === "All" && (
            <TouchableOpacity onPress={() => navigation.navigate("VegetableList", navParams)}
              style={{ backgroundColor:THEME.primary, borderRadius:12, paddingHorizontal:24, paddingVertical:12, marginTop:20 }}>
              <Text style={{ fontSize:13, fontFamily:"Poppins_700Bold", color:"#fff" }}>Browse Vegetables</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item, i) => String(item.id || i)}
          renderItem={renderOrder}
          contentContainerStyle={{ padding:16 }}
          showsVerticalScrollIndicator={false}
          onRefresh={() => { setRefreshing(true); fetchOrders(); }}
          refreshing={refreshing}
        />
      )}
    </View>
  );
}