// Pages/Farmer/PricePrediction.js
import React, { useState, useEffect, useCallback } from "react";
import {
  View, Text, ScrollView, TouchableOpacity, StatusBar,
  ActivityIndicator, Dimensions, StyleSheet,
} from "react-native";
import {
  useFonts, Poppins_400Regular, Poppins_500Medium,
  Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold,
} from "@expo-google-fonts/poppins";
import { Ionicons } from "@expo/vector-icons";
import { FARMER_URL } from "../../config";

const { width } = Dimensions.get("window");

const THEME = {
  primary:"#4a6741", primaryBg:"#e8f5e9", gold:"#b07d00",
  bg:"#f7f9f4", card:"#ffffff", border:"#dce8dc",
  textDark:"#1c3d1a", textMid:"#4a6741", textLight:"#7a9e76",
  red:"#c0392b", redBg:"#fdecea", amber:"#b07d00", amberBg:"#fff8e1",
};

// Fallback list shown only until /api/predictions/meta responds — kept in sync
// with the ML model's actual training set (Cabbage, Carrot, Onion, Potato).
const FALLBACK_VEGETABLES = ["Cabbage", "Carrot", "Onion", "Potato"];

// ─── MINI BAR CHART ──────────────────────────────────────────────────────────
function BarChart({ data, predicted }) {
  if (!data || data.length === 0) return null;
  const allPrices = [...data.map(d => d.price), predicted];
  const maxPrice  = Math.max(...allPrices) || 1;
  const chartH    = 120;
  const barW      = (width - 56) / (data.length + 1) - 6;

  return (
    <View style={{ flexDirection:"row", alignItems:"flex-end", height: chartH + 24, gap: 6, paddingTop: 8 }}>
      {data.map((d, i) => {
        const h = Math.round((d.price / maxPrice) * chartH);
        return (
          <View key={i} style={{ alignItems:"center", flex: 1 }}>
            <Text style={{ fontSize: 9, color: THEME.textLight, marginBottom: 2 }}>
              {d.price}
            </Text>
            <View style={{ width: barW, height: h, backgroundColor: THEME.primary, borderRadius: 4, opacity: 0.7 + i * 0.04 }} />
            <Text style={{ fontSize: 8, color: THEME.textLight, marginTop: 3 }}>{d.label}</Text>
          </View>
        );
      })}
      {/* Predicted bar */}
      <View style={{ alignItems:"center", flex: 1 }}>
        <Text style={{ fontSize: 9, color: THEME.gold, fontFamily:"Poppins_700Bold", marginBottom: 2 }}>
          {predicted}
        </Text>
        <View style={{
          width: barW, height: Math.round((predicted / maxPrice) * chartH),
          backgroundColor: THEME.gold, borderRadius: 4,
          borderWidth: 1.5, borderColor: THEME.gold, borderStyle: "dashed",
        }} />
        <Text style={{ fontSize: 8, color: THEME.gold, marginTop: 3, fontFamily:"Poppins_600SemiBold" }}>Next</Text>
      </View>
    </View>
  );
}

// ─── TREND BADGE ─────────────────────────────────────────────────────────────
function TrendBadge({ trend }) {
  const config = {
    up:     { icon:"trending-up",   color:"#2E7D32", bg:"#E8F5E9", label:"Rising" },
    down:   { icon:"trending-down", color: THEME.red, bg: THEME.redBg, label:"Falling" },
    stable: { icon:"remove",        color: THEME.gold, bg: THEME.amberBg, label:"Stable" },
  }[trend] || { icon:"remove", color: THEME.gold, bg: THEME.amberBg, label:"—" };

  return (
    <View style={{ flexDirection:"row", alignItems:"center", backgroundColor: config.bg,
      paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, gap: 4 }}>
      <Ionicons name={config.icon} size={14} color={config.color} />
      <Text style={{ fontSize: 12, fontFamily:"Poppins_600SemiBold", color: config.color }}>
        {config.label}
      </Text>
    </View>
  );
}

// ─── MAIN COMPONENT ───────────────────────────────────────────────────────────
export default function PricePrediction({ navigation, route }) {
  const { token, farmerId } = route?.params || {};
  const initialDistrict = route?.params?.district || "Colombo";

  const [vegetables, setVegetables] = useState(FALLBACK_VEGETABLES);
  const [selected, setSelected]     = useState(route?.params?.vegetable || FALLBACK_VEGETABLES[0]);
  const [district, setDistrict]     = useState(initialDistrict);
  const [prediction, setPrediction] = useState(null);
  const [loading, setLoading]       = useState(false);
  const [error, setError]           = useState(null);

  const [fontsLoaded] = useFonts({
    Poppins_400Regular, Poppins_500Medium,
    Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold,
  });

  // Discover which vegetables the model actually supports
  useEffect(() => {
    (async () => {
      try {
        const res  = await fetch(`${FARMER_URL}/api/predictions/meta`, {
          headers: { "ngrok-skip-browser-warning": "true" },
        });
        const data = await res.json();
        if (data.success && data.data?.vegetables?.length) {
          setVegetables(data.data.vegetables);
          if (!data.data.vegetables.includes(selected)) setSelected(data.data.vegetables[0]);
        }
      } catch {
        // keep fallback list
      }
    })();
  }, []);

  const loadPrediction = useCallback(async (vegName, dist) => {
    setLoading(true);
    setError(null);
    try {
      const res  = await fetch(`${FARMER_URL}/api/predictions?vegetable=${encodeURIComponent(vegName)}&district=${encodeURIComponent(dist)}`, {
        headers: { "ngrok-skip-browser-warning": "true" },
      });
      const data = await res.json();
      if (data.success) {
        setPrediction(data.data);
      } else {
        setPrediction(null);
        setError(data.error || "Could not generate a prediction.");
      }
    } catch (e) {
      setPrediction(null);
      setError("Could not reach the prediction service. Check your connection.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPrediction(selected, district);
  }, [selected, district, loadPrediction]);

  if (!fontsLoaded) return null;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={THEME.bg} />

      {/* ── HEADER ──────────────────────────────────────────────────────── */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={THEME.textDark} />
        </TouchableOpacity>
        <View>
          <Text style={styles.headerTitle}>Price Prediction</Text>
          <Text style={styles.headerSub}>{district} · AI market forecast</Text>
        </View>
        <View style={styles.aiBadge}>
          <Ionicons name="analytics-outline" size={14} color={THEME.gold} />
          <Text style={styles.aiText}>AI</Text>
        </View>
      </View>

      {/* ── VEGETABLE SELECTOR ──────────────────────────────────────────── */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipScroll}
        contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
      >
        {vegetables.map(v => (
          <TouchableOpacity
            key={v}
            onPress={() => setSelected(v)}
            style={[styles.chip, selected === v && styles.chipActive]}
          >
            <Text style={[styles.chipText, selected === v && styles.chipTextActive]}>
              {v}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* ── CONTENT ─────────────────────────────────────────────────────── */}
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={THEME.primary} />
            <Text style={styles.loadingText}>Analyzing market data...</Text>
          </View>
        ) : error ? (
          <View style={styles.loadingWrap}>
            <Ionicons name="cloud-offline-outline" size={32} color={THEME.textLight} />
            <Text style={styles.loadingText}>{error}</Text>
            <TouchableOpacity
              onPress={() => loadPrediction(selected, district)}
              style={styles.retryBtn}
              activeOpacity={0.85}
            >
              <Ionicons name="refresh" size={15} color="#fff" />
              <Text style={styles.retryText}>Try again</Text>
            </TouchableOpacity>
          </View>
        ) : prediction ? (
          <>
            {/* ── PRICE CARD ─────────────────────────────────────────── */}
            <View style={styles.card}>
              <View style={styles.priceRow}>
                <View>
                  <Text style={styles.priceLabel}>Predicted Price</Text>
                  <Text style={styles.priceVal}>Rs. {prediction.predictedPrice}</Text>
                  <Text style={styles.priceSub}>Current: Rs. {prediction.currentPrice} / kg</Text>
                </View>
                <TrendBadge trend={prediction.trend} />
              </View>

              {/* Confidence bar */}
              <View style={{ marginTop: 16 }}>
                <View style={styles.confRow}>
                  <Text style={styles.confLabel}>Model Confidence</Text>
                  <Text style={styles.confVal}>{prediction.confidence}%</Text>
                </View>
                <View style={styles.confTrack}>
                  <View style={[styles.confFill, { width: `${prediction.confidence}%` }]} />
                </View>
              </View>
            </View>

            {/* ── CHART ──────────────────────────────────────────────── */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Recent Prices + Forecast</Text>
              <Text style={styles.cardSub}>Rs / kg   •   <Text style={{ color: THEME.gold }}>■ predicted</Text></Text>
              <BarChart data={prediction.history} predicted={prediction.predictedPrice} />
            </View>

            {/* ── STATS ROW ──────────────────────────────────────────── */}
            <View style={styles.statsRow}>
              <View style={[styles.statCard, { flex: 1 }]}>
                <Ionicons name="people-outline" size={20} color={THEME.primary} />
                <Text style={styles.statLabel}>Demand</Text>
                <Text style={[
                  styles.statVal,
                  prediction.demand === "High" && { color: "#2E7D32" },
                  prediction.demand === "Low"  && { color: THEME.red },
                ]}>
                  {prediction.demand}
                </Text>
              </View>
              <View style={[styles.statCard, { flex: 1 }]}>
                <Ionicons name="arrow-up-circle-outline" size={20} color={THEME.primary} />
                <Text style={styles.statLabel}>Change</Text>
                <Text style={[
                  styles.statVal,
                  prediction.trend === "up"   && { color: "#2E7D32" },
                  prediction.trend === "down" && { color: THEME.red },
                ]}>
                  {prediction.changePct > 0 ? `+${prediction.changePct}%` : `${prediction.changePct}%`}
                </Text>
              </View>
              <View style={[styles.statCard, { flex: 1 }]}>
                <Ionicons name="calendar-outline" size={20} color={THEME.primary} />
                <Text style={styles.statLabel}>Best Time</Text>
                <Text style={styles.statVal}>
                  {prediction.trend === "down" ? "Now" : "Wait"}
                </Text>
              </View>
            </View>

            {/* ── TIP CARD ───────────────────────────────────────────── */}
            <View style={[styles.card, styles.tipCard]}>
              <View style={styles.tipHeader}>
                <Ionicons name="bulb-outline" size={18} color={THEME.gold} />
                <Text style={styles.tipTitle}>Farming Insight</Text>
              </View>
              <Text style={styles.tipText}>{prediction.tip}</Text>
            </View>

            {/* ── DATA SOURCE TRANSPARENCY ──────────────────────────── */}
            {prediction.dataSource !== "real" && (
              <View style={[styles.card, { borderColor: "#f0d080", backgroundColor: THEME.amberBg }]}>
                <View style={styles.tipHeader}>
                  <Ionicons name="information-circle-outline" size={16} color={THEME.gold} />
                  <Text style={[styles.tipTitle, { fontSize: 12 }]}>
                    {prediction.dataSource === "limited" ? "Limited local data" : "Estimated starting point"}
                  </Text>
                </View>
                <Text style={styles.tipText}>
                  {prediction.dataSource === "limited"
                    ? `Few listings found for ${selected} in ${district}. Showing prices from other districts too. Accuracy improves as more farmers list here.`
                    : `No listings yet for ${selected} in this area, so this forecast starts from an estimated baseline price. It will get more accurate as real listings are added.`}
                </Text>
              </View>
            )}

            {/* ── DISCLAIMER ─────────────────────────────────────────── */}
            <View style={styles.disclaimer}>
              <Ionicons name="information-circle-outline" size={14} color={THEME.textLight} />
              <Text style={styles.disclaimerText}>
                {" "}Predictions are generated by a machine learning model trained on
                historical prices and weather data. Actual market prices may vary.
              </Text>
            </View>

            <View style={{ height: 32 }} />
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

// ─── STYLES ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: THEME.bg },

  header: {
    flexDirection:"row", alignItems:"center",
    paddingHorizontal: 20, paddingTop: 52, paddingBottom: 14, gap: 12,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: THEME.border,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontSize: 20, fontFamily:"Poppins_800ExtraBold", color: THEME.textDark },
  headerSub:   { fontSize: 12, fontFamily:"Poppins_400Regular",   color: THEME.textLight },
  aiBadge: {
    marginLeft:"auto", flexDirection:"row", alignItems:"center",
    backgroundColor: THEME.amberBg, paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: 20, gap: 4, borderWidth: 1, borderColor: "#f0d080",
  },
  aiText: { fontSize: 12, fontFamily:"Poppins_700Bold", color: THEME.gold },

  chipScroll:  { maxHeight: 48, marginBottom: 4 },
  chip: {
    paddingHorizontal: 16, paddingVertical: 8,
    borderRadius: 10, backgroundColor: THEME.card,
    borderWidth: 1, borderColor: THEME.border,
  },
  chipActive:     { backgroundColor: THEME.primary, borderColor: THEME.primary },
  chipText:       { fontSize: 13, fontFamily:"Poppins_500Medium", color: THEME.textMid },
  chipTextActive: { color:"#fff" },

  scroll: { padding: 16, gap: 14 },

  loadingWrap: { alignItems:"center", marginTop: 80, gap: 14, paddingHorizontal: 30 },
  loadingText: { fontSize: 14, fontFamily:"Poppins_500Medium", color: THEME.textLight, textAlign: "center" },
  retryBtn: {
    flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: THEME.primary, paddingHorizontal: 18, paddingVertical: 10,
    borderRadius: 10, marginTop: 10,
  },
  retryText: { fontSize: 12.5, fontFamily:"Poppins_700Bold", color: "#fff" },

  card: {
    backgroundColor: THEME.card, borderRadius: 18,
    padding: 16, marginBottom: 14,
    borderWidth: 1, borderColor: THEME.border,
  },
  cardTitle: { fontSize: 14, fontFamily:"Poppins_700Bold", color: THEME.textDark, marginBottom: 2 },
  cardSub:   { fontSize: 11, fontFamily:"Poppins_400Regular", color: THEME.textLight, marginBottom: 4 },

  priceRow:   { flexDirection:"row", justifyContent:"space-between", alignItems:"flex-start" },
  priceLabel: { fontSize: 12, fontFamily:"Poppins_500Medium", color: THEME.textLight, marginBottom: 4 },
  priceVal:   { fontSize: 30, fontFamily:"Poppins_800ExtraBold", color: THEME.textDark },
  priceSub:   { fontSize: 12, fontFamily:"Poppins_400Regular", color: THEME.textLight, marginTop: 2 },

  confRow:    { flexDirection:"row", justifyContent:"space-between", marginBottom: 6 },
  confLabel:  { fontSize: 12, fontFamily:"Poppins_500Medium", color: THEME.textLight },
  confVal:    { fontSize: 12, fontFamily:"Poppins_700Bold",   color: THEME.primary },
  confTrack: {
    height: 6, backgroundColor: THEME.primaryBg, borderRadius: 3, overflow:"hidden",
  },
  confFill:   { height: 6, backgroundColor: THEME.primary, borderRadius: 3 },

  statsRow:   { flexDirection:"row", gap: 10, marginBottom: 14 },
  statCard: {
    backgroundColor: THEME.card, borderRadius: 14, padding: 14,
    alignItems:"center", gap: 6,
    borderWidth: 1, borderColor: THEME.border,
  },
  statLabel:  { fontSize: 11, fontFamily:"Poppins_500Medium", color: THEME.textLight },
  statVal:    { fontSize: 15, fontFamily:"Poppins_700Bold",   color: THEME.textDark },

  tipCard:    { backgroundColor: THEME.amberBg, borderColor: "#f0d080" },
  tipHeader:  { flexDirection:"row", alignItems:"center", gap: 8, marginBottom: 8 },
  tipTitle:   { fontSize: 13, fontFamily:"Poppins_700Bold", color: THEME.gold },
  tipText:    { fontSize: 13, fontFamily:"Poppins_400Regular", color: "#7a5c00", lineHeight: 20 },

  disclaimer: {
    flexDirection:"row", alignItems:"flex-start",
    backgroundColor: THEME.card, borderRadius: 12,
    padding: 12, marginBottom: 4,
    borderWidth: 1, borderColor: THEME.border,
  },
  disclaimerText: { fontSize: 11, fontFamily:"Poppins_400Regular", color: THEME.textLight, flex: 1, lineHeight: 18 },
});
