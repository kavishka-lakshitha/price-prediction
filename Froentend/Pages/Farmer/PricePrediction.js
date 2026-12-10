// Pages/Farmer/PricePrediction.js
import React, { useState, useEffect, useCallback } from "react";
import { View, ScrollView, TouchableOpacity, StatusBar, ActivityIndicator, Dimensions, StyleSheet } from "react-native";
import { Text } from "../../i18n/autoTranslate"; // shows the text in Sinhala when Sinhala is selected
import {
  useFonts, Poppins_400Regular, Poppins_500Medium,
  Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold,
} from "@expo-google-fonts/poppins";
import { Ionicons } from "@expo/vector-icons";
import { FARMER_URL } from "../../config";
import { adviceLabel, authHeaders } from "../../utils/advice";

const { width } = Dimensions.get("window");

const THEME = {
  primary:"#4a6741", primaryBg:"#e8f5e9", gold:"#b07d00",
  bg:"#f7f9f4", card:"#ffffff", border:"#dce8dc",
  textDark:"#1c3d1a", textMid:"#4a6741", textLight:"#7a9e76",
  red:"#c0392b", redBg:"#fdecea", amber:"#b07d00", amberBg:"#fff8e1",
};

// Fallback list shown only until /api/predictions/meta responds — the 9 vegetables
// the forecast model is trained on (observed Dambulla / Pettah market prices).
const FALLBACK_VEGETABLES = ["Beans", "Brinjal", "Cabbage", "Carrot", "Onion", "Potato", "Pumpkin", "Snake Gourd", "Tomato"];
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

const rs = (v) => (v == null ? "—" : `Rs. ${Math.round(v)}`);
const fmtWeek = (iso, withYear = true) => iso
  ? new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", ...(withYear ? { year: "numeric" } : {}), timeZone: "UTC" })
  : "";
const pct = (v) => (v == null ? "—" : v > 0 ? `+${v}%` : `${v}%`);

// ─── HISTORY + FORECAST CHART ────────────────────────────────────────────────
// Last 12 weekly market prices (green) followed by the 1, 2 and 4-week forecasts
// (gold) with their 80% price range drawn as a thin line behind each bar.
function BarChart({ data, forecasts }) {
  if (!data || data.length === 0) return null;
  const fc = forecasts || [];
  const all = [...data.map(d => d.price), ...fc.map(f => f.high)];
  const maxPrice = Math.max(...all) || 1;
  const chartH = 120;
  const n = data.length + fc.length;
  const barW = Math.max(6, (width - 72) / n - 4);
  const h = (v) => Math.max(2, Math.round((v / maxPrice) * chartH));

  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", height: chartH + 34, gap: 4, paddingTop: 8 }}>
      {data.map((d, i) => (
        <View key={`h${i}`} style={{ alignItems: "center", flex: 1 }}>
          <View style={{ width: barW, height: h(d.price), backgroundColor: THEME.primary, borderRadius: 3, opacity: 0.45 + (i / data.length) * 0.5 }} />
          <Text style={{ fontSize: 7, color: THEME.textLight, marginTop: 3, height: 10 }}>
            {i % 3 === 0 || i === data.length - 1 ? d.label : ""}
          </Text>
        </View>
      ))}
      {fc.map((f, i) => (
        <View key={`f${i}`} style={{ alignItems: "center", flex: 1 }}>
          <Text style={{ fontSize: 8, color: THEME.gold, fontFamily: "Poppins_700Bold", marginBottom: 2 }}>{Math.round(f.price)}</Text>
          <View style={{ width: barW, height: h(f.high), justifyContent: "flex-end", alignItems: "center" }}>
            <View style={{ position: "absolute", bottom: h(f.low), width: 2, height: Math.max(2, h(f.high) - h(f.low)), backgroundColor: THEME.gold, opacity: 0.5 }} />
            <View style={{ width: barW, height: h(f.price), backgroundColor: THEME.gold, borderRadius: 3, opacity: 0.9 }} />
          </View>
          <Text style={{ fontSize: 7, color: THEME.gold, marginTop: 3, height: 10, fontFamily: "Poppins_600SemiBold" }}>+{f.horizonWeeks}w</Text>
        </View>
      ))}
    </View>
  );
}

// ─── TREND BADGE ─────────────────────────────────────────────────────────────
function TrendBadge({ trend }) {
  const config = {
    up:     { icon:"trending-up",   color:"#2E7D32", bg:"#E8F5E9", label:"Rising" },
    down:   { icon:"trending-down", color: THEME.red, bg: THEME.redBg, label:"Falling" },
    stable: { icon:"remove",        color: THEME.gold, bg: THEME.amberBg, label:"Stable" },
  }[trend] || { icon:"time-outline", color: "#6b7280", bg: "#f3f4f6", label:"Old data" };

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
  const { token } = route?.params || {};
  const district = route?.params?.district || "Colombo";

  const [vegetables, setVegetables] = useState(FALLBACK_VEGETABLES);
  const [selected, setSelected]     = useState(route?.params?.vegetable || "Carrot");
  const [priceType, setPriceType]   = useState(route?.params?.priceType || "Wholesale");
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
          setSelected(cur => (data.data.vegetables.includes(cur) ? cur : data.data.vegetables[0]));
        }
      } catch {
        // keep fallback list
      }
    })();
  }, []);

  const loadPrediction = useCallback(async (vegName, dist, pType) => {
    setLoading(true);
    setError(null);
    try {
      const res  = await fetch(`${FARMER_URL}/api/predictions?vegetable=${encodeURIComponent(vegName)}&district=${encodeURIComponent(dist)}&priceType=${pType}`, {
        headers: authHeaders(token),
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
  }, [token]);

  useEffect(() => {
    loadPrediction(selected, district, priceType);
  }, [selected, district, priceType, loadPrediction]);

  if (!fontsLoaded) return null;

  const p = prediction;
  const season = p?.seasonal;
  const next4 = season?.next_4_weeks;
  const typical = season?.typical_price_this_time_of_year;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={THEME.bg} />

      {/* ── HEADER ──────────────────────────────────────────────────────── */}
      <View style={styles.header}>
        <TouchableOpacity accessibilityLabel="Back" onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={THEME.textDark} />
        </TouchableOpacity>
        <View style={{ flexShrink: 1 }}>
          <Text style={styles.headerTitle}>Price Forecast</Text>
          <Text style={styles.headerSub}>{district}{p?.market ? ` · ${p.market} market` : ""} · {priceType.toLowerCase()}</Text>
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

      {/* ── WHOLESALE / RETAIL ──────────────────────────────────────────── */}
      <View style={styles.typeRow}>
        {["Wholesale", "Retail"].map(pt => (
          <TouchableOpacity key={pt} onPress={() => setPriceType(pt)} style={[styles.typeChip, priceType === pt && styles.typeChipActive]}>
            <Text style={[styles.typeChipText, priceType === pt && styles.chipTextActive]}>{pt}</Text>
          </TouchableOpacity>
        ))}
      </View>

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
              onPress={() => loadPrediction(selected, district, priceType)}
              style={styles.retryBtn}
              activeOpacity={0.85}
            >
              <Ionicons name="refresh" size={15} color="#fff" />
              <Text style={styles.retryText}>Try again</Text>
            </TouchableOpacity>
          </View>
        ) : p ? (
          <>
            {/* ── OLD DATA / MARKETPLACE NOTICE ─────────────────────── */}
            {p.dataSource !== "market" && (
              <View style={[styles.card, { borderColor: "#f0d080", backgroundColor: THEME.amberBg }]}>
                <View style={styles.tipHeader}>
                  <Ionicons name={p.dataSource === "outdated" ? "time-outline" : "storefront-outline"} size={16} color={THEME.gold} />
                  <Text style={[styles.tipTitle, { fontSize: 12.5 }]}>
                    {p.dataSource === "outdated" ? "Market data is not up to date" : "Forecast from FreshLanka listing prices"}
                  </Text>
                </View>
                <Text style={styles.tipText}>
                  {p.dataSource === "outdated"
                    ? `The latest ${p.market} market prices are from the week of ${fmtWeek(p.dataAsOf)} (${p.weeksSinceData} weeks ago). The forecast below is for the weeks right after that date, not for this week. No buy/sell signal is given from old data.`
                    : `Official ${p.market} market prices are out of date, so this forecast uses the weekly average of FreshLanka listing prices near you for the last 12 weeks.`}
                </Text>
              </View>
            )}

            {/* ── PRICE CARD ─────────────────────────────────────────── */}
            <View style={styles.card}>
              <View style={styles.priceRow}>
                <View style={{ flexShrink: 1 }}>
                  <Text style={styles.priceLabel}>{p.dataSource === "outdated" ? "Forecast" : "Next week"} · {fmtWeek(p.forecastWeek)}</Text>
                  <Text style={styles.priceVal}>{rs(p.predictedPrice)}</Text>
                  <Text style={styles.priceSub}>Likely range {rs(p.predictedLow)} – {rs(p.predictedHigh)}</Text>
                  <Text style={styles.priceSub}>
                    Last {p.dataSource === "marketplace" ? "listing" : "market"} price: {rs(p.currentPrice)} / kg ({fmtWeek(p.dataAsOf, false)})
                  </Text>
                </View>
                <TrendBadge trend={p.trend} />
              </View>

              {p.expectedError != null && (
                <View style={{ marginTop: 14 }}>
                  <View style={styles.confRow}>
                    <Text style={styles.confLabel}>Typical model error (next week)</Text>
                    <Text style={styles.confVal}>± {rs(p.expectedError)} ({p.expectedErrorPct}%)</Text>
                  </View>
                  <Text style={[styles.priceSub, { marginTop: 2 }]}>
                    Measured on Jan 2024 – Mar 2026 prices the model never saw. The real price fell inside the likely range in about {Math.round((p.rangeCoverage || 0.8) * 100)}% of weeks.
                  </Text>
                </View>
              )}
            </View>

            {/* ── 1 / 2 / 4 WEEKS ───────────────────────────────────── */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Forecast for the coming weeks</Text>
              <Text style={styles.cardSub}>Rs / kg · in 2024–26 tests the real price fell inside the range 77–80% of the time</Text>
              {(p.forecasts || []).map((f, i) => (
                <View key={f.horizonWeeks} style={[styles.hRow, i > 0 && styles.hRowBorder]}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.hTitle}>{p.dataSource === "outdated"
                      ? `${f.horizonWeeks} week${f.horizonWeeks > 1 ? "s" : ""} after the data`
                      : f.horizonWeeks === 1 ? "Next week" : `In ${f.horizonWeeks} weeks`}</Text>
                    <Text style={styles.hSub}>Week of {fmtWeek(f.week)}</Text>
                  </View>
                  <View style={{ alignItems: "flex-end" }}>
                    <Text style={styles.hPrice}>{rs(f.price)}</Text>
                    <Text style={styles.hSub}>{Math.round(f.low)} – {Math.round(f.high)}{f.changePct != null ? `  ·  ${pct(f.changePct)}` : ""}</Text>
                  </View>
                </View>
              ))}
            </View>

            {/* ── CHART ──────────────────────────────────────────────── */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Last 12 weeks + forecast</Text>
              <Text style={styles.cardSub}>Rs / kg   •   <Text style={{ color: THEME.primary }}>■ actual</Text>   <Text style={{ color: THEME.gold }}>■ forecast</Text></Text>
              <BarChart data={p.history} forecasts={p.forecasts} />
            </View>

            {/* ── STATS ROW ──────────────────────────────────────────── */}
            <View style={styles.statsRow}>
              <View style={[styles.statCard, { flex: 1 }]}>
                <Ionicons name="people-outline" size={20} color={THEME.primary} />
                <Text style={styles.statLabel}>Demand</Text>
                <Text style={[
                  styles.statVal,
                  p.demand === "High" && { color: "#2E7D32" },
                  p.demand === "Low"  && { color: THEME.red },
                ]}>
                  {p.demand}
                </Text>
              </View>
              <View style={[styles.statCard, { flex: 1 }]}>
                <Ionicons name="arrow-up-circle-outline" size={20} color={THEME.primary} />
                <Text style={styles.statLabel}>{p.dataSource === "outdated" ? "Forecast" : "Next week"}</Text>
                <Text style={[
                  styles.statVal,
                  p.trend === "up"   && { color: "#2E7D32" },
                  p.trend === "down" && { color: THEME.red },
                ]}>
                  {pct(p.changePct)}
                </Text>
              </View>
              <View style={[styles.statCard, { flex: 1 }]}>
                <Ionicons name="calendar-outline" size={20} color={THEME.primary} />
                <Text style={styles.statLabel}>Best Time</Text>
                <Text style={styles.statVal}>{adviceLabel(p.advice)}</Text>
              </View>
            </View>

            {/* ── SEASONAL PATTERN ───────────────────────────────────── */}
            {season && (
              <View style={styles.card}>
                <View style={styles.tipHeader}>
                  <Ionicons name="leaf-outline" size={17} color={THEME.primary} />
                  <Text style={[styles.cardTitle, { marginBottom: 0 }]}>This time of year ({MONTHS[season.month - 1]})</Text>
                </View>
                {season.month_vs_year_pct != null && (
                  <Text style={styles.seasonText}>
                    • {selected} prices in {MONTHS[season.month - 1]} are usually{" "}
                    <Text style={{ fontFamily: "Poppins_700Bold" }}>
                      {Math.abs(season.month_vs_year_pct) < 3 ? "close to" : `${Math.abs(season.month_vs_year_pct)}% ${season.month_vs_year_pct > 0 ? "above" : "below"}`}
                    </Text>{" "}the yearly average.
                  </Text>
                )}
                {next4 && (
                  <Text style={styles.seasonText}>
                    • Next 4 weeks: {next4.pattern === "no clear pattern"
                      ? `no reliable seasonal pattern (prices went up in some years and down in others).`
                      : `prices usually ${next4.pattern === "up" ? "rise" : "fall"} about ${Math.abs(next4.median_change_pct)}% (same direction in ${Math.round(next4.same_direction_share * 100)}% of ${next4.years} years).`}
                  </Text>
                )}
                {typical && (
                  <Text style={styles.seasonText}>
                    • Typical {priceType.toLowerCase()} price at this time of year (last 3 years): {rs(typical.mean)} (range {Math.round(typical.min)} – {Math.round(typical.max)}).
                  </Text>
                )}
              </View>
            )}

            {/* ── TIP CARD ───────────────────────────────────────────── */}
            <View style={[styles.card, styles.tipCard]}>
              <View style={styles.tipHeader}>
                <Ionicons name="bulb-outline" size={18} color={THEME.gold} />
                <Text style={styles.tipTitle}>Farming Insight</Text>
              </View>
              <Text style={styles.tipText}>{p.tip}</Text>
            </View>

            {/* ── DISCLAIMER ─────────────────────────────────────────── */}
            <View style={styles.disclaimer}>
              <Ionicons name="information-circle-outline" size={14} color={THEME.textLight} />
              <Text style={styles.disclaimerText}>
                {" "}Forecasts come from a machine-learning model trained on observed Dambulla and Pettah
                market prices (2016–2026). {district} is served by the {p.market} market. Prices
                can still move outside the range — use this as a guide, not a guarantee.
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

  typeRow:  { flexDirection: "row", gap: 8, paddingHorizontal: 20, marginTop: 6, marginBottom: 2 },
  typeChip: {
    paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20,
    backgroundColor: THEME.card, borderWidth: 1, borderColor: THEME.border,
  },
  typeChipActive: { backgroundColor: THEME.gold, borderColor: THEME.gold },
  typeChipText:   { fontSize: 12, fontFamily: "Poppins_600SemiBold", color: THEME.textMid },

  hRow:       { flexDirection: "row", alignItems: "center", paddingVertical: 10 },
  hRowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: THEME.border },
  hTitle:     { fontSize: 13, fontFamily: "Poppins_600SemiBold", color: THEME.textDark },
  hSub:       { fontSize: 11, fontFamily: "Poppins_400Regular", color: THEME.textLight },
  hPrice:     { fontSize: 16, fontFamily: "Poppins_800ExtraBold", color: THEME.gold },

  seasonText: { fontSize: 12.5, fontFamily: "Poppins_400Regular", color: THEME.textMid, lineHeight: 19, marginTop: 4 },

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
