import React, { useState, useEffect, useMemo } from "react";
import {
  View, Text, TouchableOpacity, StatusBar,
  ActivityIndicator, TextInput, FlatList, Image,
} from "react-native";
import {
  useFonts, Poppins_400Regular, Poppins_500Medium,
  Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold,
} from "@expo-google-fonts/poppins";
import { Ionicons } from "@expo/vector-icons";
import { BASE_URL, FARMER_URL } from "../../config";

const THEME = {
  primary:     "#4a6741",
  primaryDark: "#2e5c29",
  primaryBg:   "#e8f5e9",
  bg:          "#f4f7f1",
  card:        "#ffffff",
  border:      "#dce8dc",
  textDark:    "#1c3d1a",
  textMid:     "#4a6741",
  textLight:   "#7a9e76",
};

const CATEGORIES = [
  { label: "All"    },
  { label: "Leafy"  },
  { label: "Root"   },
  { label: "Fruits" },
  { label: "Beans"  },
  { label: "Herbs"  },
];

function getVegInfo(name = "") {
  const n = name.toLowerCase();
  if (n.includes("carrot"))   return { emoji: "🥕", bg: "#fff8e1" };
  if (n.includes("tomato"))   return { emoji: "🍅", bg: "#ffebee" };
  if (n.includes("cabbage"))  return { emoji: "🥬", bg: "#f1f8e9" };
  if (n.includes("potato"))   return { emoji: "🥔", bg: "#efebe9" };
  if (n.includes("onion"))    return { emoji: "🧅", bg: "#f3e5f5" };
  if (n.includes("bean"))     return { emoji: "🫘", bg: "#f9fbe7" };
  if (n.includes("broccoli")) return { emoji: "🥦", bg: "#e8f5e9" };
  if (n.includes("leek"))     return { emoji: "🌿", bg: "#e8f5e9" };
  if (n.includes("pepper"))   return { emoji: "🫑", bg: "#e8f5e9" };
  if (n.includes("pumpkin"))  return { emoji: "🎃", bg: "#fff3e0" };
  return                             { emoji: "🥗", bg: "#e8f5e9" };
}

// ✅ Fix 1 — Photos parse (object/array/string හැමොටම handle කරනවා)
function parsePhotos(photos) {
  if (!photos) return [];
  if (Array.isArray(photos)) return photos;
  if (typeof photos === "object") return Object.values(photos);
  if (typeof photos === "string" && photos !== "null") {
    try { return JSON.parse(photos); } catch { return []; }
  }
  return [];
}

export default function VegetableList({ navigation, route }) {
  const token     = route?.params?.token;
  const buyerId   = route?.params?.id || route?.params?.buyerId;
  const navParams = { token, buyerId, id: buyerId };

  const [vegetables, setVegetables]         = useState([]);
  const [loading, setLoading]               = useState(true);
  const [search, setSearch]                 = useState("");
  const [activeCategory, setActiveCategory] = useState("All");

  const [fontsLoaded] = useFonts({
    Poppins_400Regular, Poppins_500Medium,
    Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold,
  });

  useEffect(() => { fetchVegetables(); }, []);

  // ✅ Fix 2 — Fetch with debug logs
  const fetchVegetables = async () => {
    try {
      console.log("📡 Fetching:", `${BASE_URL}/listings/vegetables`);
      console.log("🔑 Token:", token);

      const res  = await fetch(`${BASE_URL}/listings/vegetables`, {
        headers: { Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" },
      });

      console.log("📊 Status:", res.status);
      const data = await res.json();
      console.log("✅ Data received:", data?.data?.length, "items");

      if (data.success) {
        setVegetables(data.data);
      } else {
        console.warn("⚠️ success:false →", data);
      }
    } catch (err) {
      console.error("❌ Fetch error:", err.message);
    } finally {
      setLoading(false);
    }
  };

  // ✅ Fix 3 — Category filter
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

  if (!fontsLoaded) return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: THEME.bg }}>
      <ActivityIndicator size="large" color={THEME.primary} />
    </View>
  );

  const renderItem = ({ item: veg, index }) => {
    const { emoji, bg } = getVegInfo(veg.name);

    // ✅ Fix 4 — Photos parse කරන්න
    const photosArr = parsePhotos(veg.photos);
    const firstPhoto = photosArr[0];
    const photoPath = typeof firstPhoto === "string" ? firstPhoto : firstPhoto?.url;
    const photoUri  = photoPath ? `${FARMER_URL}${photoPath}` : null;

    return (
      <TouchableOpacity
        activeOpacity={0.88}
        onPress={() => navigation.navigate("VegetableDetail", { listing: veg, ...navParams })}
        style={{
          flex:            1,
          backgroundColor: THEME.card,
          borderRadius:    18,
          overflow:        "hidden",
          borderWidth:     0.5,
          borderColor:     THEME.border,
          marginLeft:      index % 2 === 0 ? 0 : 7,
          marginRight:     index % 2 === 0 ? 7 : 0,
          marginBottom:    14,
          shadowColor:     "#000",
          shadowOffset:    { width: 0, height: 4 },
          shadowOpacity:   0.06,
          shadowRadius:    10,
          elevation:       3,
        }}
      >
        {/* ── Image / Emoji ── */}
        <View style={{ height: 140, backgroundColor: bg, alignItems: "center", justifyContent: "center" }}>
          {photoUri ? (
            <Image
              source={{ uri: photoUri }}
              style={{ width: "100%", height: "100%" }}
              resizeMode="cover"
            />
          ) : (
            <Text style={{ fontSize: 60 }}>{emoji}</Text>
          )}
          {veg.is_organic && (
            <View style={{
              position: "absolute", top: 8, left: 8,
              backgroundColor: "#e8f5e9", borderRadius: 8,
              paddingHorizontal: 7, paddingVertical: 2,
            }}>
              <Text style={{ fontSize: 9, fontFamily: "Poppins_600SemiBold", color: "#2e7d32" }}>
                Organic
              </Text>
            </View>
          )}
        </View>

        {/* ── Info ── */}
        <View style={{ padding: 12 }}>
          <Text numberOfLines={1}
            style={{ fontSize: 13, fontFamily: "Poppins_700Bold", color: THEME.textDark, marginBottom: 2 }}>
            {veg.name}
          </Text>
          <Text numberOfLines={1}
            style={{ fontSize: 10, fontFamily: "Poppins_400Regular", color: THEME.textLight, marginBottom: 10 }}>
            {veg.category || "Vegetable"} · {veg.farmer_district || veg.district || ""}
          </Text>

          {/* ── Price + Order Button ── */}
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>

            {/* ✅ Fix 5 — price_per_kg use කරන්න */}
            <Text style={{ fontSize: 15, fontFamily: "Poppins_800ExtraBold", color: THEME.primary }}>
              Rs.{veg.price_per_kg ?? veg.price ?? "N/A"}
            </Text>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => navigation.navigate("PlaceOrder", { listing: veg, ...navParams })}
              style={{
                width: 32, height: 32, borderRadius: 16,
                backgroundColor: THEME.primaryDark,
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
    <View style={{ flex: 1, backgroundColor: THEME.bg }}>
      <StatusBar barStyle="light-content" backgroundColor={THEME.primaryDark} />

      {/* ── Header ── */}
      <View style={{
        backgroundColor: THEME.primaryDark,
        paddingHorizontal: 16, paddingTop: 52, paddingBottom: 14,
      }}>
        <View style={{
          flexDirection: "row", alignItems: "center",
          justifyContent: "space-between", marginBottom: 12,
        }}>
          <TouchableOpacity onPress={() => navigation.goBack()}
            style={{
              width: 36, height: 36, borderRadius: 10,
              backgroundColor: "rgba(255,255,255,0.15)",
              alignItems: "center", justifyContent: "center",
            }}>
            <Ionicons name="arrow-back" size={18} color="#fff" />
          </TouchableOpacity>

          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={{ fontSize: 18, fontFamily: "Poppins_800ExtraBold", color: "#fff" }}>
              Vegetables
            </Text>
            <Text style={{ fontSize: 11, fontFamily: "Poppins_400Regular", color: "rgba(255,255,255,0.6)" }}>
              {loading ? "Loading..." : `${filtered.length} items found`}
            </Text>
          </View>

          <TouchableOpacity onPress={() => navigation.navigate("Notifications", navParams)}
            style={{
              width: 36, height: 36, borderRadius: 10,
              backgroundColor: "rgba(255,255,255,0.15)",
              alignItems: "center", justifyContent: "center",
            }}>
            <Ionicons name="notifications-outline" size={18} color="#fff" />
            <View style={{
              position: "absolute", top: 7, right: 7,
              width: 7, height: 7, borderRadius: 4,
              backgroundColor: "#e53935",
              borderWidth: 1.5, borderColor: THEME.primaryDark,
            }} />
          </TouchableOpacity>
        </View>

        {/* Search */}
        <View style={{
          flexDirection: "row", alignItems: "center",
          backgroundColor: "rgba(255,255,255,0.15)",
          borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, gap: 8,
        }}>
          <Ionicons name="search-outline" size={16} color="rgba(255,255,255,0.6)" />
          <TextInput
            style={{ flex: 1, fontSize: 13, fontFamily: "Poppins_400Regular", color: "#fff" }}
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

      {/* ── Category Tabs ── */}
      <FlatList
        data={CATEGORIES}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyExtractor={item => item.label}
        contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 12, gap: 8 }}
        renderItem={({ item: cat }) => {
          const active = activeCategory === cat.label;
          return (
            <TouchableOpacity onPress={() => setActiveCategory(cat.label)}
              style={{
                paddingHorizontal: 16, paddingVertical: 7, borderRadius: 20,
                backgroundColor: active ? THEME.primary : THEME.card,
                borderWidth: 0.5, borderColor: active ? THEME.primary : THEME.border,
              }}>
              <Text style={{
                fontSize: 12, fontFamily: "Poppins_600SemiBold",
                color: active ? "#fff" : THEME.textMid,
              }}>
                {cat.label}
              </Text>
            </TouchableOpacity>
          );
        }}
      />

      {/* ── Content ── */}
      {loading ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator size="large" color={THEME.primary} />
          <Text style={{ fontSize: 13, fontFamily: "Poppins_400Regular", color: THEME.textLight, marginTop: 12 }}>
            Loading fresh vegetables...
          </Text>
        </View>

      ) : filtered.length === 0 ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 40 }}>
          <Text style={{ fontSize: 48 }}>🌱</Text>
          <Text style={{ fontSize: 16, fontFamily: "Poppins_600SemiBold", color: THEME.textMid, marginTop: 12, textAlign: "center" }}>
            No vegetables found
          </Text>
          <TouchableOpacity
            onPress={() => { setSearch(""); setActiveCategory("All"); }}
            style={{
              backgroundColor: THEME.primary, borderRadius: 12,
              paddingHorizontal: 20, paddingVertical: 10, marginTop: 16,
            }}>
            <Text style={{ fontSize: 13, fontFamily: "Poppins_600SemiBold", color: "#fff" }}>
              Clear Filters
            </Text>
          </TouchableOpacity>
        </View>

      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item, i) => String(item.id || i)}
          renderItem={renderItem}
          numColumns={2}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
          onRefresh={fetchVegetables}
          refreshing={loading}
        />
      )}
    </View>
  );
}