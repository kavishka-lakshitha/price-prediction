// Pages/Farmer/FarmerNotifications.js
import React, { useState, useEffect, useCallback } from "react";
import {
  View, Text, ScrollView, TouchableOpacity, StatusBar,
  ActivityIndicator,
} from "react-native";
import {
  useFonts, Poppins_400Regular, Poppins_500Medium,
  Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold,
} from "@expo-google-fonts/poppins";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { FARMER_URL } from "../../config";
import { useLanguage } from "../../i18n/LanguageContext";

const THEME = {
  primary: "#4a6741", bg: "#f7f9f4", card: "#ffffff", border: "#dce8dc",
  textDark: "#1c3d1a", textLight: "#7a9e76",
  up: "#2E7D32", upBg: "#E8F5E9",
  down: "#c0392b", downBg: "#fdecea",
};

export default function FarmerNotifications({ navigation, route }) {
  const farmerId = route?.params?.farmerId || route?.params?.id;
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { t } = useLanguage();

  const [fontsLoaded] = useFonts({
    Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold,
  });

  const load = useCallback(async () => {
    if (!farmerId) { setLoading(false); return; }
    setLoading(true);
    setError(null);
    try {
      const res  = await fetch(`${FARMER_URL}/api/watchlist/alerts?farmerId=${farmerId}`, {
        headers: { "ngrok-skip-browser-warning": "true" },
      });
      const data = await res.json();
      if (data.success) setAlerts(data.data);
      else setError(data.error || "Could not load notifications.");
    } catch {
      setError("Could not reach the server. Check your connection.");
    } finally {
      setLoading(false);
    }
  }, [farmerId]);

  useEffect(() => { load(); }, [load]);

  if (!fontsLoaded) return null;

  return (
    <View style={{ flex: 1, backgroundColor: THEME.bg }}>
      <StatusBar barStyle="dark-content" backgroundColor={THEME.bg} />

      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingTop: 52, paddingBottom: 14, gap: 12 }}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color={THEME.textDark} />
        </TouchableOpacity>
        <View>
          <Text style={{ fontSize: 20, fontFamily: "Poppins_800ExtraBold", color: THEME.textDark }}>
            🔔 {t("priceAlerts")}
          </Text>
          <Text style={{ fontSize: 12, fontFamily: "Poppins_400Regular", color: THEME.textLight }}>
            From your watchlist
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        {loading ? (
          <View style={{ alignItems: "center", marginTop: 60 }}>
            <ActivityIndicator size="large" color={THEME.primary} />
          </View>
        ) : error ? (
          <View style={{ alignItems: "center", marginTop: 60, gap: 10 }}>
            <Text style={{ color: THEME.textLight, fontFamily: "Poppins_500Medium" }}>{error}</Text>
            <TouchableOpacity onPress={load}>
              <Text style={{ color: THEME.primary, fontFamily: "Poppins_700Bold" }}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : alerts.length === 0 ? (
          <View style={{ alignItems: "center", marginTop: 60, gap: 10, paddingHorizontal: 30 }}>
            <MaterialCommunityIcons name="bell-sleep-outline" size={40} color={THEME.textLight} />
            <Text style={{ color: THEME.textLight, fontFamily: "Poppins_600SemiBold", textAlign: "center" }}>
              No alerts right now
            </Text>
            <Text style={{ color: THEME.textLight, fontFamily: "Poppins_400Regular", fontSize: 12, textAlign: "center" }}>
              Star a vegetable in Market Prices to get notified when its price is predicted to move.
            </Text>
          </View>
        ) : (
          alerts.map((a, i) => {
            const isUp = a.trend === "up";
            return (
              <View key={i} style={{
                flexDirection: "row", gap: 12, alignItems: "flex-start",
                backgroundColor: THEME.card, borderRadius: 14, padding: 14, marginBottom: 10,
                borderWidth: 1, borderColor: THEME.border,
              }}>
                <View style={{
                  width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center",
                  backgroundColor: isUp ? THEME.upBg : THEME.downBg,
                }}>
                  <MaterialCommunityIcons
                    name={isUp ? "trending-up" : "trending-down"}
                    size={18}
                    color={isUp ? THEME.up : THEME.down}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13, fontFamily: "Poppins_700Bold", color: THEME.textDark }}>
                    {a.vegetable} · {a.district}
                  </Text>
                  <Text style={{ fontSize: 12, fontFamily: "Poppins_400Regular", color: THEME.textLight, marginTop: 2, lineHeight: 17 }}>
                    {a.message}
                  </Text>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}