// Pages/Farmer/SellDecisions.js
// "Sell Now vs Wait" AI Recommendation — a dedicated, prominent view of the
// Selling Assistant Agent's verdicts (SELL NOW / WAIT X DAYS / FIND BUYER NOW).
// Verdicts are computed server-side from real data (listing age, real ML
// price trend, real demand) — this screen only renders them.

import React, { useState, useEffect, useCallback } from "react";
import { View, ScrollView, TouchableOpacity, StatusBar, ActivityIndicator } from "react-native";
import { Text } from "../../i18n/autoTranslate"; // shows the text in Sinhala when Sinhala is selected
import {
  useFonts, Poppins_400Regular, Poppins_500Medium,
  Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold,
} from "@expo-google-fonts/poppins";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { FARMER_URL } from "../../config";
import { useSession } from "../../context/AuthContext";

const THEME = {
  bg: "#f7f9f4", card: "#ffffff", border: "#dce8dc",
  textDark: "#1c3d1a", textLight: "#7a9e76",
};

// Matches the requested spec exactly: SELL NOW 🔴 / WAIT X DAYS 🟢 / FIND BUYER NOW 🟠
const VERDICT_CONFIG = {
  SELL_NOW:   { emoji: "🔴", label: "SELL NOW",       color: "#c0392b", bg: "#fdecea", border: "#f5c6c2" },
  WAIT:       { emoji: "🟢", label: "WAIT",            color: "#1b7a3d", bg: "#e8f5e9", border: "#bfe6c8" },
  FIND_BUYER: { emoji: "🟠", label: "FIND BUYER NOW",  color: "#c2650c", bg: "#fff1e0", border: "#f6d3a6" },
};

export default function SellDecisions({ navigation, route }) {
  const { farmerId, token, district } = useSession(route);

  const [verdicts, setVerdicts] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState(null);
  const [explaining, setExplaining] = useState(false);
  const [explanation, setExplanation] = useState(null);

  const [fontsLoaded] = useFonts({
    Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold,
  });

  const load = useCallback(async () => {
    if (!farmerId) { setLoading(false); return; }
    setLoading(true);
    setError(null);
    try {
      const res  = await fetch(`${FARMER_URL}/api/ai/verdicts?farmerId=${farmerId}&district=${encodeURIComponent(district || "")}`, {
        headers: { "ngrok-skip-browser-warning": "true", Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) setVerdicts(data.data);
      else setError(data.error || "Could not load recommendations.");
    } catch {
      setError("Could not reach the server. Check your connection.");
    } finally {
      setLoading(false);
    }
  }, [farmerId, district, token]);

  useEffect(() => { load(); }, [load]);

  async function getFullExplanation() {
    if (!farmerId || explaining) return;
    setExplaining(true);
    setExplanation(null);
    try {
      const res  = await fetch(`${FARMER_URL}/api/ai/selling-advice`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "ngrok-skip-browser-warning": "true", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ farmerId, district }),
      });
      const data = await res.json();
      setExplanation(data.content?.[0]?.text || data.error || "Could not generate an explanation.");
    } catch {
      setExplanation("Could not reach the server. Check your connection.");
    } finally {
      setExplaining(false);
    }
  }

  if (!fontsLoaded) return null;

  return (
    <View style={{ flex: 1, backgroundColor: THEME.bg }}>
      <StatusBar barStyle="dark-content" backgroundColor={THEME.bg} />

      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingTop: 52, paddingBottom: 14, gap: 12 }}>
        <TouchableOpacity accessibilityLabel="Back" onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color={THEME.textDark} />
        </TouchableOpacity>
        <View>
          <Text style={{ fontSize: 20, fontFamily: "Poppins_800ExtraBold", color: THEME.textDark }}>
            🎯 Sell Now vs Wait
          </Text>
          <Text style={{ fontSize: 12, fontFamily: "Poppins_400Regular", color: THEME.textLight }}>
            AI recommendation for each of your listings
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        {loading ? (
          <View style={{ alignItems: "center", marginTop: 60 }}>
            <ActivityIndicator size="large" color="#4a6741" />
          </View>
        ) : error ? (
          <View style={{ alignItems: "center", marginTop: 60, gap: 10 }}>
            <Text style={{ color: THEME.textLight, fontFamily: "Poppins_500Medium" }}>{error}</Text>
            <TouchableOpacity onPress={load}>
              <Text style={{ color: "#4a6741", fontFamily: "Poppins_700Bold" }}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : verdicts.length === 0 ? (
          <View style={{ alignItems: "center", marginTop: 60, gap: 10, paddingHorizontal: 30 }}>
            <MaterialCommunityIcons name="sprout-outline" size={40} color={THEME.textLight} />
            <Text style={{ color: THEME.textLight, fontFamily: "Poppins_600SemiBold", textAlign: "center" }}>
              No listings yet
            </Text>
            <Text style={{ color: THEME.textLight, fontFamily: "Poppins_400Regular", fontSize: 12, textAlign: "center" }}>
              Add a vegetable listing to get a Sell Now / Wait / Find Buyer recommendation.
            </Text>
          </View>
        ) : (
          <>
            {verdicts.map((v) => {
              const cfg = VERDICT_CONFIG[v.verdict];
              return (
                <View key={v.vegetableId} style={{
                  backgroundColor: THEME.card, borderRadius: 18, padding: 16, marginBottom: 14,
                  borderWidth: 1, borderColor: THEME.border,
                }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 16, fontFamily: "Poppins_800ExtraBold", color: THEME.textDark }}>
                        {v.vegetable}
                      </Text>
                      <Text style={{ fontSize: 12, fontFamily: "Poppins_400Regular", color: THEME.textLight, marginTop: 2 }}>
                        {v.district} · Rs {v.currentPrice}/kg · listed {v.daysListed} day(s)
                      </Text>
                    </View>
                  </View>

                  {/* ── Big verdict badge ── */}
                  <View style={{
                    flexDirection: "row", alignItems: "center", gap: 8,
                    backgroundColor: cfg.bg, borderColor: cfg.border, borderWidth: 1,
                    borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14, marginTop: 12,
                  }}>
                    <Text style={{ fontSize: 20 }}>{cfg.emoji}</Text>
                    <Text style={{ fontSize: 16, fontFamily: "Poppins_800ExtraBold", color: cfg.color }}>
                      {v.verdict === "WAIT" && v.waitDays ? `WAIT ${v.waitDays} DAY${v.waitDays > 1 ? "S" : ""}` : cfg.label}
                    </Text>
                  </View>

                  <Text style={{ fontSize: 12, fontFamily: "Poppins_400Regular", color: THEME.textLight, marginTop: 10, lineHeight: 18 }}>
                    {v.reason}
                  </Text>

                  {v.dataSource !== "market" && (
                    <Text style={{ fontSize: 10, fontFamily: "Poppins_400Regular", color: "#b07d00", marginTop: 6 }}>
                      ⚠ {v.dataSource === "listing-only"
                        ? "Based on listing age only — price prediction not available for this vegetable yet."
                        : v.dataSource === "marketplace"
                        ? "Price trend from FreshLanka listing prices near you (market data is old)."
                        : "Market price data is old, so this advice uses listing age and demand only."}
                    </Text>
                  )}
                </View>
              );
            })}

            <TouchableOpacity
              onPress={getFullExplanation}
              disabled={explaining}
              style={{
                flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
                backgroundColor: "#1c3d1a", borderRadius: 14, paddingVertical: 14, marginTop: 4,
                opacity: explaining ? 0.7 : 1,
              }}
            >
              {explaining ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <>
                  <Text style={{ fontSize: 15 }}>🤖</Text>
                  <Text style={{ fontSize: 14, fontFamily: "Poppins_700Bold", color: "#fff" }}>
                    Explain in detail (Sinhala + English)
                  </Text>
                </>
              )}
            </TouchableOpacity>

            {explanation && (
              <View style={{
                backgroundColor: "#fff8e1", borderRadius: 14, padding: 14, marginTop: 14,
                borderWidth: 1, borderColor: "#f0d080",
              }}>
                <Text style={{ fontSize: 13, fontFamily: "Poppins_400Regular", color: "#7a5c00", lineHeight: 20 }}>
                  {explanation}
                </Text>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}