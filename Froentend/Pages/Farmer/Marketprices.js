import React, { useState, useEffect, useCallback } from "react";
import { View, ScrollView, TouchableOpacity, StatusBar, ActivityIndicator } from "react-native";
import { Text, TextInput } from "../../i18n/autoTranslate"; // shows the text in Sinhala when Sinhala is selected
import { MP } from "./Marketpricesstyles";
import { MaterialCommunityIcons, MaterialIcons, Ionicons } from "@expo/vector-icons";
import {
  useFonts,
  Poppins_400Regular,
  Poppins_600SemiBold,
  Poppins_700Bold,
  Poppins_800ExtraBold,
} from "@expo-google-fonts/poppins";
import Svg, { Polyline, Circle } from "react-native-svg";
import { FARMER_URL } from "../../config";
import { adviceLabel, authHeaders } from "../../utils/advice";
import { colors } from "../../theme";
import { useLanguage } from "../../i18n/LanguageContext";

// The 9 vegetables the forecast model is trained on (observed Dambulla / Pettah prices,
// see ML Services/predict_api.py /meta). The list itself comes from the backend.
const VEG_META = {
  Beans:         { emoji: "🫛" },
  Brinjal:       { emoji: "🍆" },
  Cabbage:       { emoji: "🥬" },
  Carrot:        { emoji: "🥕" },
  Onion:         { emoji: "🧅" },
  Potato:        { emoji: "🥔" },
  Pumpkin:       { emoji: "🎃" },
  "Snake Gourd": { emoji: "🥒" },
  Tomato:        { emoji: "🍅" },
};

const fmtWeek = (iso) => iso
  ? new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" })
  : "";
// ── Sparkline chart ────────────────────────────────────────────────────────────
function Sparkline({ prices, trend }) {
  const W = 100, H = 36;
  if (!prices || prices.length < 2) {
    return <Svg width={W} height={H} />;
  }
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const range = max - min || 1;
  const pts = prices.map((p, i) => {
    const x = (i / (prices.length - 1)) * W;
    const y = H - ((p - min) / range) * (H - 6) - 3;
    return `${x},${y}`;
  }).join(" ");

  const color = trend === "up" ? "#16a34a" : trend === "down" ? "#dc2626" : "#b45309";
  const lastX = W;
  const lastY = H - ((prices[prices.length - 1] - min) / range) * (H - 6) - 3;

  return (
    <Svg width={W} height={H}>
      <Polyline points={pts} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={lastX} cy={lastY} r="3.5" fill={color} />
    </Svg>
  );
}

// ── Trend badge ────────────────────────────────────────────────────────────────
function TrendBadge({ trend, changePct }) {
  // No badge when there is no current change to show (outdated market data)
  if (!trend || changePct == null) {
    return (
      <View style={[MP.trendBadge, { backgroundColor: "#f3f4f6", borderColor: "#d1d5db" }]}>
        <MaterialCommunityIcons name="history" size={14} color="#6b7280" />
        <Text style={[MP.trendBadgeText, { color: "#6b7280" }]}>Old data</Text>
      </View>
    );
  }
  const cfg = {
    up:     { bg: "#dcfce7", color: "#15803d", border: "#86efac", icon: "trending-up",      label: `+${Math.abs(changePct)}%` },
    down:   { bg: "#fee2e2", color: "#dc2626", border: "#fca5a5", icon: "trending-down",    label: `-${Math.abs(changePct)}%` },
    stable: { bg: "#fef9c3", color: "#b45309", border: "#fde047", icon: "trending-neutral", label: `${changePct}%` },
  }[trend];
  return (
    <View style={[MP.trendBadge, { backgroundColor: cfg.bg, borderColor: cfg.border }]}>
      <MaterialCommunityIcons name={cfg.icon} size={14} color={cfg.color} />
      <Text style={[MP.trendBadgeText, { color: cfg.color }]}>{cfg.label}</Text>
    </View>
  );
}

// ── Vegetable Card ─────────────────────────────────────────────────────────────
function VegetableCard({ item, onPress, isWatched, onToggleWatch, t }) {
  const isUp   = item.trend === "up";
  const isDown = item.trend === "down";
  const meta   = VEG_META[item.vegetable] || { emoji: "🥗" };

  const sellBg     = isUp   ? "#dcfce7" : isDown ? "#fff7ed" : "#fef9c3";
  const sellBorder = isUp   ? "#86efac" : isDown ? "#fed7aa" : "#fde047";
  const sellColor  = isUp   ? "#15803d" : isDown ? "#c2410c" : "#b45309";
  const sellIcon   = isUp   ? "clock-time-five-outline" : isDown ? "alarm" : "clock-outline";
  const bestSell   = item.advice ? adviceLabel(item.advice) : "No current signal"; // same rule as the Selling Assistant

  return (
    <TouchableOpacity style={MP.card} activeOpacity={0.85} onPress={onPress}>
      {/* ── Top row ── */}
      <View style={MP.cardTop}>
        <View style={MP.emojiWrap}>
          <Text style={MP.emoji}>{meta.emoji}</Text>
        </View>
        <View style={MP.cardTopInfo}>
          <Text style={MP.vegName}>{item.vegetable}</Text>
          <View style={MP.districtRow}>
            <MaterialIcons name="location-on" size={12} color="#7a9e76" />
            <Text style={MP.districtText}>{item.market} market · {item.priceType === "Retail" ? t("retail") : t("wholesale")}</Text>
          </View>
        </View>
        <TrendBadge trend={item.trend} changePct={item.changePct} />
        <TouchableOpacity onPress={onToggleWatch} style={{ marginLeft: 8, padding: 2 }} hitSlop={8}>
          <MaterialCommunityIcons name={isWatched ? "star" : "star-outline"} size={20} color={isWatched ? "#b07d00" : "#7a9e76"} />
        </TouchableOpacity>
      </View>

      {/* ── Price row ── */}
      <View style={MP.priceRow}>
        <View style={MP.priceBlock}>
          <Text style={MP.priceLabel}>{t("lastMarketPrice").toUpperCase()}</Text>
          <Text style={MP.priceValue}>Rs {item.currentPrice}</Text>
          <Text style={MP.priceUnit}>per kg</Text>
        </View>

        <View style={MP.sparkWrap}>
          <Sparkline prices={item.history?.map(h => h.price)} trend={item.trend} />
          <Text style={MP.sparkLabel}>Last 12 weeks</Text>
        </View>

        <View style={[MP.priceBlock, MP.priceBlockRight]}>
          <Text style={MP.priceLabel}>{(item.isOutdated && item.forecastWeek ? `${t("forecast")} · ${fmtWeek(item.forecastWeek)}` : t("nextWeek")).toUpperCase()}</Text>
          <Text style={[
            MP.priceValue,
            { color: isUp ? "#15803d" : isDown ? "#dc2626" : "#b45309" }
          ]}>Rs {Math.round(item.predictedPrice)}</Text>
          <Text style={MP.priceUnit}>Rs {Math.round(item.predictedLow)}–{Math.round(item.predictedHigh)}</Text>
        </View>
      </View>

      {/* ── Best sell suggestion ── */}
      <View style={[MP.sellBox, { backgroundColor: sellBg, borderColor: sellBorder }]}>
        <MaterialCommunityIcons name={sellIcon} size={18} color={sellColor} />
        <View style={MP.sellText}>
          <Text style={[MP.sellTitle, { color: sellColor }]}>{bestSell}</Text>
          <Text style={[MP.sellReason, { color: sellColor }]}>{item.tip}</Text>
        </View>
        <MaterialIcons name="chevron-right" size={18} color={sellColor} />
      </View>

      {item.dataSource !== "market" && (
        <Text style={MP.dataNote}>
          {item.dataSource === "marketplace"
            ? "ⓘ Forecast from FreshLanka listing prices in your area (market data is old)"
            : `⚠ ${t("marketDataFrom")} ${fmtWeek(item.dataAsOf)} — forecast is for the week of ${fmtWeek(item.forecastWeek)}`}
        </Text>
      )}
    </TouchableOpacity>
  );
}

// ── Main Screen ────────────────────────────────────────────────────────────────
export default function MarketPrices({ navigation, route }) {
  const { token, farmerId: farmerIdParam, id } = route?.params || {};
  const farmerId = farmerIdParam || id;
  const district = route?.params?.district || "Colombo";
  const { t } = useLanguage();

  const [fontsLoaded] = useFonts({
    Poppins_400Regular,
    Poppins_600SemiBold,
    Poppins_700Bold,
    Poppins_800ExtraBold,
  });

  const [search, setSearch]     = useState("");
  const [items, setItems]       = useState([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState(null);
  const [watched, setWatched]   = useState({}); // "Vegetable|District" -> watchlist row id
  const [priceType, setPriceType] = useState(route?.params?.priceType || "Wholesale");

  const loadWatchlist = useCallback(async () => {
    if (!farmerId) return;
    try {
      const res  = await fetch(`${FARMER_URL}/api/watchlist?farmerId=${farmerId}`, {
        headers: authHeaders(token),
      });
      const data = await res.json();
      if (data.success) {
        const map = {};
        data.data.forEach(w => { map[`${w.vegetable}|${w.district}`] = w.id; });
        setWatched(map);
      }
    } catch {
      // non-critical — star toggles just won't reflect saved state
    }
  }, [farmerId, token]);

  async function toggleWatch(item) {
    const key = `${item.vegetable}|${item.district}`;
    if (watched[key]) {
      const watchId = watched[key];
      setWatched(prev => { const n = { ...prev }; delete n[key]; return n; });
      try {
        await fetch(`${FARMER_URL}/api/watchlist/${watchId}?farmerId=${farmerId}`, {
          method: "DELETE",
          headers: authHeaders(token),
        });
      } catch { /* best-effort */ }
    } else {
      setWatched(prev => ({ ...prev, [key]: true }));
      try {
        const res  = await fetch(`${FARMER_URL}/api/watchlist`, {
          method: "POST",
          headers: authHeaders(token, { "Content-Type": "application/json" }),
          body: JSON.stringify({ farmerId, vegetable: item.vegetable, district: item.district }),
        });
        const data = await res.json();
        if (data.success && data.data) {
          setWatched(prev => ({ ...prev, [key]: data.data.id }));
        }
      } catch { /* best-effort */ }
    }
  }

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res  = await fetch(`${FARMER_URL}/api/predictions/all?district=${encodeURIComponent(district)}&priceType=${priceType}`, {
        headers: authHeaders(token),
      });
      const data = await res.json();
      if (data.success) {
        setItems(data.data);
      } else {
        setError(data.error || "Could not load market prices.");
      }
    } catch (e) {
      setError("Could not reach the prediction service. Check your connection.");
    } finally {
      setLoading(false);
    }
  }, [district, token, priceType]);

  useEffect(() => { load(); loadWatchlist(); }, [load, loadWatchlist]);

  const filtered = items.filter(v =>
    v.vegetable.toLowerCase().includes(search.toLowerCase())
  );

  const rising  = items.filter(v => v.trend === "up").length;
  const falling = items.filter(v => v.trend === "down").length;
  const outdated = items.length > 0 && items.every(v => v.isOutdated);
  const market  = items[0]?.market;

  if (!fontsLoaded) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#f2f6f2" }}>
        <ActivityIndicator size="large" color="#2d7a4f" />
      </View>
    );
  }

  return (
    <View style={MP.root}>
      <StatusBar barStyle="light-content" backgroundColor="#1a4a2e" />

      {/* ── Header ── */}
      <View style={MP.header}>
        <View style={MP.headerTop}>
          <TouchableOpacity accessibilityLabel="Back" style={MP.backBtn} onPress={() => navigation.goBack()} activeOpacity={0.8}>
            <Ionicons name="arrow-back" size={20} color={colors.onDark} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={MP.headerTitle}>{t("marketPrices")}</Text>
            <Text style={MP.headerSub}>{district}{market ? ` · ${market}` : ""} · {t("todaysForecast")}</Text>
          </View>
          <View style={MP.livePill}>
            <View style={[MP.liveDot, outdated && { backgroundColor: "#fbbf24" }]} />
            <Text style={MP.liveText}>{outdated ? t("oldData") : t("live")}</Text>
          </View>
        </View>

        <View style={MP.headerStats}>
          <View style={MP.headerStat}>
            <MaterialCommunityIcons name="trending-up" size={14} color="#86efac" />
            <Text style={MP.headerStatText}>{rising} {t("rising")}</Text>
          </View>
          <View style={MP.headerStatDivider} />
          <View style={MP.headerStat}>
            <MaterialCommunityIcons name="trending-down" size={14} color="#fca5a5" />
            <Text style={MP.headerStatText}>{falling} {t("falling")}</Text>
          </View>
        </View>
      </View>

      {/* ── Search ── */}
      <View style={MP.searchWrap}>
        <MaterialIcons name="search" size={18} color="#7a9e76" />
        <TextInput
          style={MP.searchInput}
          placeholder={t("searchVegetable")}
          placeholderTextColor="#b0c8b0"
          value={search}
          onChangeText={setSearch}
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch("")}>
            <MaterialIcons name="close" size={16} color="#7a9e76" />
          </TouchableOpacity>
        )}
      </View>


      {/* ── Wholesale / Retail ── */}
      <View style={[MP.filterRow, { flexDirection: "row" }]}>
        {["Wholesale", "Retail"].map(pt => (
          <TouchableOpacity key={pt} onPress={() => setPriceType(pt)} activeOpacity={0.85}
            style={[MP.filterChip, priceType === pt && MP.filterChipActive]}>
            <Text style={[MP.filterChipText, priceType === pt && MP.filterChipTextActive]}>
              {pt === "Retail" ? t("retail") : t("wholesale")}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {outdated && (
        <Text style={[MP.dataNote, { marginHorizontal: 16, marginBottom: 6 }]}>
          ⚠ {t("oldDataNote")} ({t("marketDataFrom")} {fmtWeek(items[0].dataAsOf)})
        </Text>
      )}

      {/* ── Cards ── */}
      <ScrollView
        style={MP.scroll}
        contentContainerStyle={MP.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <View style={MP.emptyBox}>
            <ActivityIndicator size="large" color="#2d7a4f" />
          </View>
        ) : error ? (
          <View style={MP.emptyBox}>
            <MaterialCommunityIcons name="cloud-offline-outline" size={34} color="#9ab59a" />
            <Text style={MP.emptyText}>{error}</Text>
            <TouchableOpacity onPress={load} style={MP.retryBtn} activeOpacity={0.85}>
              <Ionicons name="refresh" size={15} color="#fff" />
              <Text style={MP.retryText}>{t("retry")}</Text>
            </TouchableOpacity>
          </View>
        ) : filtered.length === 0 ? (
          <View style={MP.emptyBox}>
            <Text style={MP.emptyText}>No vegetables found</Text>
          </View>
        ) : (
          filtered.map(item => (
            <VegetableCard
              key={item.vegetable}
              item={item}
              isWatched={!!watched[`${item.vegetable}|${item.district}`]}
              onToggleWatch={() => toggleWatch(item)}
              t={t}
              onPress={() => navigation.navigate("PricePrediction", {
                vegetable: item.vegetable,
                district,
                priceType,
                token,
                farmerId,
              })}
            />
          ))
        )}
      </ScrollView>
    </View>
  );
}
