// Pages/Buyer/BuyerMatch.js
import React, { useState } from "react";
import {
  View, Text, ScrollView, TouchableOpacity, StatusBar,
  ActivityIndicator, TextInput, Linking, Alert,
} from "react-native";
import {
  useFonts, Poppins_400Regular, Poppins_500Medium,
  Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold,
} from "@expo-google-fonts/poppins";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { BASE_URL } from "../../config";
import { useLanguage } from "../../i18n/LanguageContext";

const THEME = {
  primary:"#4a6741", primaryDark:"#2e5c29", primaryBg:"#e8f5e9",
  gold:"#b07d00", goldLight:"#fff8e1",
  bg:"#f7f9f4", card:"#ffffff", border:"#dce8dc",
  textDark:"#1c3d1a", textMid:"#4a6741", textLight:"#7a9e76",
};

const SL_DISTRICTS = [
  "Colombo","Gampaha","Kalutara","Kandy","Matale","Nuwara Eliya",
  "Galle","Matara","Hambantota","Jaffna","Kilinochchi","Mannar",
  "Anuradhapura","Polonnaruwa","Badulla","Monaragala","Ratnapura","Kegalle",
  "Kurunegala","Puttalam","Trincomalee","Batticaloa","Ampara","Vavuniya",
];

const COMMON_VEGETABLES = ["Carrot", "Potato", "Onion", "Cabbage", "Tomato", "Beans", "Leeks", "Beetroot"];

export default function BuyerMatch({ navigation, route }) {
  const { token, buyerId, id } = route?.params || {};
  const myBuyerId = buyerId || id;

  const [vegetable, setVegetable] = useState("");
  const [quantity, setQuantity]   = useState("");
  const [district, setDistrict]   = useState("");
  const [results, setResults]     = useState(null);
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState(null);
  const [savedIds, setSavedIds]   = useState({});
  const { t } = useLanguage();

  const [fontsLoaded] = useFonts({
    Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold,
  });

  async function search() {
    if (!vegetable.trim()) {
      Alert.alert("Vegetable required", "Please enter or pick a vegetable to search for.");
      return;
    }
    setLoading(true);
    setError(null);
    setResults(null);
    try {
      const params = new URLSearchParams({ vegetable: vegetable.trim() });
      if (quantity) params.append("quantity", quantity);
      if (district) params.append("district", district);
      const res  = await fetch(`${BASE_URL}/match?${params.toString()}`, {
        headers: { "ngrok-skip-browser-warning": "true" },
      });
      const data = await res.json();
      if (data.success) {
        setResults(data.data);
      } else {
        setError(data.error || "Could not search right now.");
      }
    } catch {
      setError("Could not reach the server. Check your connection.");
    } finally {
      setLoading(false);
    }
  }

  async function saveFarm(farmerId) {
    if (!myBuyerId || !token) {
      Alert.alert("Sign in required", "Please sign in to save farms.");
      return;
    }
    setSavedIds(prev => ({ ...prev, [farmerId]: true }));
    try {
      const res  = await fetch(`${BASE_URL}/saved-farms`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "ngrok-skip-browser-warning": "true", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ farmer_id: farmerId }),
      });
      const data = await res.json();
      if (!data.success) setSavedIds(prev => ({ ...prev, [farmerId]: false }));
    } catch {
      setSavedIds(prev => ({ ...prev, [farmerId]: false }));
    }
  }

  function callFarmer(mobile) {
    if (!mobile) return;
    Linking.openURL(`tel:${mobile}`).catch(() => {});
  }

  if (!fontsLoaded) return null;

  return (
    <View style={{ flex: 1, backgroundColor: THEME.bg }}>
      <StatusBar barStyle="dark-content" backgroundColor={THEME.bg} />

      {/* ── HEADER ── */}
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingTop: 52, paddingBottom: 14, gap: 12 }}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color={THEME.textDark} />
        </TouchableOpacity>
        <View>
          <Text style={{ fontSize: 20, fontFamily: "Poppins_800ExtraBold", color: THEME.textDark }}>{t("findFarmers")}</Text>
          <Text style={{ fontSize: 12, fontFamily: "Poppins_400Regular", color: THEME.textLight }}>{t("matchSubtitle")}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>

        {/* ── SEARCH FORM ── */}
        <View style={{ backgroundColor: THEME.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: THEME.border, gap: 12 }}>
          <View>
            <Text style={{ fontSize: 12, fontFamily: "Poppins_600SemiBold", color: THEME.textMid, marginBottom: 6 }}>{t("vegetable")}</Text>
            <TextInput
              value={vegetable}
              onChangeText={setVegetable}
              placeholder="e.g. Carrot"
              placeholderTextColor={THEME.textLight}
              style={{ borderWidth: 1, borderColor: THEME.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontFamily: "Poppins_400Regular", color: THEME.textDark }}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingTop: 8 }}>
              {COMMON_VEGETABLES.map(v => (
                <TouchableOpacity
                  key={v}
                  onPress={() => setVegetable(v)}
                  style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: vegetable === v ? THEME.primary : THEME.primaryBg }}
                >
                  <Text style={{ fontSize: 12, fontFamily: "Poppins_500Medium", color: vegetable === v ? "#fff" : THEME.primary }}>{v}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          <View>
            <Text style={{ fontSize: 12, fontFamily: "Poppins_600SemiBold", color: THEME.textMid, marginBottom: 6 }}>{t("quantityNeeded")}</Text>
            <TextInput
              value={quantity}
              onChangeText={setQuantity}
              placeholder="e.g. 50"
              placeholderTextColor={THEME.textLight}
              keyboardType="numeric"
              style={{ borderWidth: 1, borderColor: THEME.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontFamily: "Poppins_400Regular", color: THEME.textDark }}
            />
          </View>

          <View>
            <Text style={{ fontSize: 12, fontFamily: "Poppins_600SemiBold", color: THEME.textMid, marginBottom: 6 }}>{t("preferredDistrict")}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {SL_DISTRICTS.map(d => (
                <TouchableOpacity
                  key={d}
                  onPress={() => setDistrict(district === d ? "" : d)}
                  style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: district === d ? THEME.primary : THEME.primaryBg }}
                >
                  <Text style={{ fontSize: 12, fontFamily: "Poppins_500Medium", color: district === d ? "#fff" : THEME.primary }}>{d}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          <TouchableOpacity
            onPress={search}
            style={{ backgroundColor: THEME.primary, borderRadius: 12, paddingVertical: 12, alignItems: "center", marginTop: 4 }}
          >
            <Text style={{ color: "#fff", fontFamily: "Poppins_700Bold", fontSize: 14 }}>{t("findMatches")}</Text>
          </TouchableOpacity>
        </View>

        {/* ── RESULTS ── */}
        {loading && (
          <View style={{ alignItems: "center", marginTop: 40 }}>
            <ActivityIndicator size="large" color={THEME.primary} />
          </View>
        )}

        {error && (
          <View style={{ alignItems: "center", marginTop: 30 }}>
            <Text style={{ color: THEME.textLight, fontFamily: "Poppins_500Medium" }}>{error}</Text>
          </View>
        )}

        {results && results.length === 0 && !loading && (
          <View style={{ alignItems: "center", marginTop: 40, gap: 8 }}>
            <MaterialCommunityIcons name="magnify-close" size={40} color={THEME.textLight} />
            <Text style={{ color: THEME.textLight, fontFamily: "Poppins_600SemiBold" }}>{t("noMatches")}</Text>
          </View>
        )}

        {results && results.length > 0 && (
          <View style={{ marginTop: 16, gap: 12 }}>
            {results.map((m) => (
              <View key={m.vegetableId} style={{ backgroundColor: THEME.card, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: THEME.border }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 15, fontFamily: "Poppins_700Bold", color: THEME.textDark }}>{m.farmer.farmName || m.farmer.name}</Text>
                    <Text style={{ fontSize: 12, fontFamily: "Poppins_400Regular", color: THEME.textLight, marginTop: 2 }}>
                      {m.farmer.name} · {m.district}{m.sameDistrict ? " · Same district" : ""}
                    </Text>
                  </View>
                  {m.sameDistrict && (
                    <View style={{ backgroundColor: THEME.primaryBg, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 }}>
                      <Text style={{ fontSize: 10, fontFamily: "Poppins_700Bold", color: THEME.primary }}>{t("nearby")}</Text>
                    </View>
                  )}
                </View>

                <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 10 }}>
                  <View>
                    <Text style={{ fontSize: 11, fontFamily: "Poppins_500Medium", color: THEME.textLight }}>{t("price")}</Text>
                    <Text style={{ fontSize: 16, fontFamily: "Poppins_800ExtraBold", color: THEME.textDark }}>Rs {m.pricePerKg}/kg</Text>
                  </View>
                  <View>
                    <Text style={{ fontSize: 11, fontFamily: "Poppins_500Medium", color: THEME.textLight }}>{t("available")}</Text>
                    <Text style={{ fontSize: 16, fontFamily: "Poppins_800ExtraBold", color: THEME.textDark }}>{m.availableKg} kg</Text>
                  </View>
                  {m.estimatedTotal != null && (
                    <View>
                      <Text style={{ fontSize: 11, fontFamily: "Poppins_500Medium", color: THEME.textLight }}>{t("estTotal")}</Text>
                      <Text style={{ fontSize: 16, fontFamily: "Poppins_800ExtraBold", color: THEME.gold }}>Rs {m.estimatedTotal}</Text>
                    </View>
                  )}
                </View>

                <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
                  <TouchableOpacity
                    onPress={() => callFarmer(m.farmer.mobile)}
                    style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: THEME.primary, borderRadius: 10, paddingVertical: 10 }}
                  >
                    <Ionicons name="call-outline" size={16} color="#fff" />
                    <Text style={{ color: "#fff", fontFamily: "Poppins_700Bold", fontSize: 13 }}>{t("callFarmer")}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => saveFarm(m.farmer.id)}
                    style={{ paddingHorizontal: 14, alignItems: "center", justifyContent: "center", borderRadius: 10, borderWidth: 1, borderColor: THEME.border }}
                  >
                    <Ionicons name={savedIds[m.farmer.id] ? "heart" : "heart-outline"} size={18} color={savedIds[m.farmer.id] ? "#c0392b" : THEME.textMid} />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}
