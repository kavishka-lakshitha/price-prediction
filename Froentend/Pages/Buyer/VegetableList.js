import React, { useState, useEffect, useMemo } from "react";
import { View, TouchableOpacity, StatusBar, ActivityIndicator, FlatList, Image, StyleSheet } from "react-native";
import { Text, TextInput } from "../../i18n/autoTranslate"; // shows the text in Sinhala when Sinhala is selected
import { useAppFonts } from "../../theme/fonts";
import { Ionicons } from "@expo/vector-icons";
import { BASE_URL, FARMER_URL } from "../../config";
import { colors, spacing, radius, fonts, shadow } from "../../theme/buyer";
import { Screen, STATUS_TOP } from "../../components/ui";
import { useCart } from "../../context/CartContext";
import { useFeedback } from "../../components/feedback";

const CATEGORIES = [
  { label: "All"    },
  { label: "Leafy"  },
  { label: "Root"   },
  { label: "Fruits" },
  { label: "Beans"  },
  { label: "Herbs"  },
];

// Parse the real photos JSONB shape into an array.
function parsePhotos(photos) {
  if (!photos) return [];
  if (Array.isArray(photos)) return photos;
  if (typeof photos === "string" && photos !== "null") {
    try { return JSON.parse(photos); } catch { return []; }
  }
  return [];
}

function VegFallback({ name }) {
  const n = name.toLowerCase();
  const map = {
    carrot:  "🥕", tomato: "🍅", cabbage: "🥬", potato: "🥔",
    onion:   "🧅", bean: "🫘", broccoli: "🥦", leek: "🌿",
    pepper:  "🫑", pumpkin: "🎃",
  };
  const emoji = Object.keys(map).find(k => n.includes(k));
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.green50 }}>
      <Text style={{ fontSize: 52 }}>{emoji ? map[emoji] : "🥗"}</Text>
    </View>
  );
}

export default function VegetableList({ navigation, route }) {
  const token     = route?.params?.token;
  const buyerId   = route?.params?.id || route?.params?.buyerId;
  const navParams = { token, buyerId, id: buyerId };
  const cart = useCart();
  const { toast } = useFeedback();
  // "+" on a card: add 1 kg (or all that is left, if less) to the cart
  const quickAdd = (veg, photoUri) => {
    const available = Number(veg.available_kg ?? veg.quantity ?? 0);
    if (available <= 0) { toast(`${veg.name} is sold out.`, "error"); return; }
    const r = cart.add({
      vegetable_id: veg.id, name: veg.name, price: Number(veg.price_per_kg ?? veg.price), available,
      quantity: Math.min(1, available), farmer_id: veg.farmer_id, farm_name: veg.farm_name,
      district: veg.farmer_district || veg.district, photo: photoUri,
    });
    toast(r.ok ? `${veg.name} added to cart (${r.quantity} kg)` : r.error, r.ok ? "success" : "error");
  };

  const [vegetables, setVegetables] = useState([]);
  const [loading, setLoading]       = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch]         = useState("");
  const [activeCategory, setActiveCategory] = useState("All");

  const fontsLoaded = useAppFonts();

  useEffect(() => { fetchVegetables(); }, []);

  const fetchVegetables = async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/listings/vegetables`, {
        headers: { Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" },
      });
      const data = await res.json();
      if (data.success) setVegetables(data.data);
    } catch (err) {
      console.error("VegetableList fetch error:", err.message);
    } finally {
      if (!isRefresh) setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchVegetables(true);
    setRefreshing(false);
  };

  const filtered = useMemo(() => {
    let list = [...vegetables];
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(v =>
        v.name?.toLowerCase().includes(q) ||
        v.farmer?.toLowerCase().includes(q) ||
        v.farmer_district?.toLowerCase().includes(q)
      );
    }
    if (activeCategory !== "All") {
      list = list.filter(v =>
        v.name?.toLowerCase().includes(activeCategory.toLowerCase()) ||
        v.category?.toLowerCase().includes(activeCategory.toLowerCase())
      );
    }
    return list;
  }, [vegetables, search, activeCategory]);

  if (!fontsLoaded) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg }}>
        <ActivityIndicator size="large" color={colors.green600} />
      </View>
    );
  }

  const renderItem = ({ item: veg, index }) => {
    const photosArr = parsePhotos(veg.photos);
    const firstPhoto = photosArr[0];
    const photoPath = typeof firstPhoto === "string" ? firstPhoto : firstPhoto?.url;
    const photoUri  = photoPath ? `${FARMER_URL}${photoPath}` : null;

    return (
      <TouchableOpacity
        activeOpacity={0.88}
        onPress={() => navigation.navigate("VegetableDetail", { listing: veg, ...navParams })}
        style={{
          flex: 1,
          backgroundColor: colors.surface,
          borderRadius: radius.lg,
          overflow: "hidden",
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: colors.border,
          marginLeft: index % 2 === 0 ? 0 : 7,
          marginRight: index % 2 === 0 ? 7 : 0,
          marginBottom: 14,
          ...shadow.soft,
        }}
      >
        <View style={{ height: 132, overflow: "hidden", backgroundColor: colors.green50 }}>
          {photoUri ? (
            <Image source={{ uri: photoUri }} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
          ) : (
            <VegFallback name={veg.name} />
          )}
          {veg.is_organic ? (
            <View style={{
              position: "absolute", top: 8, left: 8,
              backgroundColor: colors.green100, borderRadius: 8,
              paddingHorizontal: 8, paddingVertical: 3,
            }}>
              <Text style={{ fontSize: 9, fontFamily: fonts.semibold, color: colors.green700 }}>Organic</Text>
            </View>
          ) : null}
        </View>

        <View style={{ padding: 12 }}>
          <Text numberOfLines={1} style={{ fontFamily: fonts.bold, fontSize: 14, color: colors.textDark, marginBottom: 2 }}>
            {veg.name}
          </Text>
          <Text numberOfLines={1} style={{ fontFamily: fonts.regular, fontSize: 10, color: colors.textMuted, marginBottom: 8 }}>
            {veg.category || "Vegetable"} · {veg.farmer_district || veg.district || ""}
          </Text>

          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text style={{ fontFamily: fonts.extrabold, fontSize: 15, color: colors.green700 }}>
              Rs.{veg.price_per_kg ?? veg.price ?? "N/A"}
            </Text>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => quickAdd(veg, photoUri)}
              accessibilityLabel={`Add ${veg.name} to cart`}
              style={{
                width: 32, height: 32, borderRadius: 16,
                backgroundColor: colors.green800,
                alignItems: "center", justifyContent: "center",
              }}
            >
              <Ionicons name="add" size={20} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <Screen>
      <StatusBar barStyle="light-content" backgroundColor={colors.green800} />

      {/* Header */}
      <View style={{
        backgroundColor: colors.green800,
        paddingHorizontal: 16,
        paddingTop: STATUS_TOP,
        paddingBottom: 14,
      }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
          <TouchableOpacity accessibilityLabel="Back"
            onPress={() => navigation.goBack()}
            style={{
              width: 36, height: 36, borderRadius: 10,
              backgroundColor: "rgba(255,255,255,0.16)",
              alignItems: "center", justifyContent: "center",
            }}
          >
            <Ionicons name="arrow-back" size={18} color="#fff" />
          </TouchableOpacity>

          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={{ fontSize: 18, fontFamily: fonts.extrabold, color: "#fff" }}>Vegetables</Text>
            <Text style={{ fontSize: 11, fontFamily: fonts.regular, color: "rgba(255,255,255,0.6)" }}>
              {loading ? "Loading..." : `${filtered.length} items found`}
            </Text>
          </View>

          <TouchableOpacity
            onPress={() => navigation.navigate("Notifications", navParams)}
            style={{
              width: 36, height: 36, borderRadius: 10,
              backgroundColor: "rgba(255,255,255,0.16)",
              alignItems: "center", justifyContent: "center",
            }}
          >
            <Ionicons name="notifications-outline" size={18} color="#fff" />
            <View style={{
              position: "absolute", top: 7, right: 7,
              width: 7, height: 7, borderRadius: 4,
              backgroundColor: "#e53935", borderWidth: 1.5, borderColor: colors.green800,
            }} />
          </TouchableOpacity>
        </View>

        {/* Search */}
        <View style={{
          flexDirection: "row", alignItems: "center",
          backgroundColor: "rgba(255,255,255,0.16)",
          borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, gap: 8,
        }}>
          <Ionicons name="search-outline" size={16} color="rgba(255,255,255,0.6)" />
          <TextInput
            style={{ flex: 1, fontSize: 13, fontFamily: fonts.regular, color: "#fff" }}
            placeholder="Search by name, farm, location..."
            placeholderTextColor="rgba(255,255,255,0.45)"
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch("")}>
              <Ionicons name="close-circle" size={16} color="rgba(255,255,255,0.6)" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Category tabs */}
      <FlatList
        data={CATEGORIES}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyExtractor={item => item.label}
        contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 12, gap: 8 }}
        style={{ flexGrow: 0 }}
        renderItem={({ item: cat }) => {
          const active = activeCategory === cat.label;
          return (
            <TouchableOpacity
              onPress={() => setActiveCategory(cat.label)}
              style={{
                paddingHorizontal: 16, paddingVertical: 7, borderRadius: 20,
                backgroundColor: active ? colors.green600 : colors.surface,
                borderWidth: 0.5,
                borderColor: active ? colors.green600 : colors.border,
              }}
            >
              <Text style={{
                fontSize: 12, fontFamily: fonts.semibold,
                color: active ? "#fff" : colors.textMid,
              }}>
                {cat.label}
              </Text>
            </TouchableOpacity>
          );
        }}
      />

      {/* Content */}
      {loading ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator size="large" color={colors.green600} />
          <Text style={{ fontSize: 13, fontFamily: fonts.regular, color: colors.textMuted, marginTop: 12 }}>
            Loading fresh vegetables...
          </Text>
        </View>
      ) : filtered.length === 0 ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 40 }}>
          <Text style={{ fontSize: 48 }}>🌱</Text>
          <Text style={{ fontSize: 16, fontFamily: fonts.semibold, color: colors.textMid, marginTop: 12, textAlign: "center" }}>
            No vegetables found
          </Text>
          <TouchableOpacity
            onPress={() => { setSearch(""); setActiveCategory("All"); }}
            style={{
              backgroundColor: colors.green600, borderRadius: 12,
              paddingHorizontal: 20, paddingVertical: 10, marginTop: 16,
            }}
          >
            <Text style={{ fontSize: 13, fontFamily: fonts.semibold, color: "#fff" }}>Clear Filters</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item, i) => String(item.id || i)}
          renderItem={renderItem}
          numColumns={2}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
          columnWrapperStyle={{ alignItems: "stretch" }}
          showsVerticalScrollIndicator={false}
          onRefresh={onRefresh}
          refreshing={refreshing}
        />
      )}
    </Screen>
  );
}