import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  ActivityIndicator,
  TextInput,
} from "react-native";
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
import { useLanguage } from "../../i18n/LanguageContext";

// The ML model currently only supports these 4 vegetables (see ML Services/predict_api.py /meta).
// New vegetables can be added once the model is retrained on data for them.
const VEG_META = {
  Carrot:  { emoji: "🥕", category: "Root Vegetables" },
  Potato:  { emoji: "🥔", category: "Root Vegetables" },
  Onion:   { emoji: "🧅", category: "Root Vegetables" },
  Cabbage: { emoji: "🥬", category: "Leafy Greens" },
};
const CATEGORIES = [
  { value: "All", tKey: "all" },
  { value: "Root Vegetables", tKey: "rootVegetables" },
  { value: "Leafy Greens", tKey: "leafyGreens" },
];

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
function VegetableCard({ item, onPress, isWatched, onToggleWatch }) {
  const isUp   = item.trend === "up";
  const isDown = item.trend === "down";
  const meta   = VEG_META[item.vegetable] || { emoji: "🥗" };

  const sellBg     = isUp   ? "#dcfce7" : isDown ? "#fff7ed" : "#fef9c3";
  const sellBorder = isUp   ? "#86efac" : isDown ? "#fed7aa" : "#fde047";
  const sellColor  = isUp   ? "#15803d" : isDown ? "#c2410c" : "#b45309";
  const sellIcon   = isUp   ? "clock-time-five-outline" : isDown ? "alarm" : "clock-outline";
  const bestSell   = isUp ? "Wait a few days" : isDown ? "Sell soon" : "Sell anytime";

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
            <Text style={MP.districtText}>{item.district} Market</Text>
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
          <Text style={MP.priceLabel}>CURRENT</Text>
          <Text style={MP.priceValue}>Rs {item.currentPrice}</Text>
          <Text style={MP.priceUnit}>per kg</Text>
        </View>

        <View style={MP.sparkWrap}>
          <Sparkline prices={item.history?.map(h => h.price)} trend={item.trend} />
          <Text style={MP.sparkLabel}>Recent trend</Text>
        </View>

        <View style={[MP.priceBlock, MP.priceBlockRight]}>
          <Text style={MP.priceLabel}>PREDICTED</Text>
          <Text style={[
            MP.priceValue,
            { color: isUp ? "#15803d" : isDown ? "#dc2626" : "#b45309" }
          ]}>Rs {item.predictedPrice}</Text>
          <Text style={MP.priceUnit}>per kg</Text>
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

      {item.dataSource !== "real" && (
        <Text style={MP.dataNote}>
          {item.dataSource === "limited"
            ? "⚠ Based on limited listings for this district"
            : "⚠ Estimated — no listings yet for this vegetable"}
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
  const [activeCategory, setActiveCategory] = useState("All");
  const [items, setItems]       = useState([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState(null);
  const [watched, setWatched]   = useState({}); // "Vegetable|District" -> watchlist row id

  const loadWatchlist = useCallback(async () => {
    if (!farmerId) return;
    try {
      const res  = await fetch(`${FARMER_URL}/api/watchlist?farmerId=${farmerId}`, {
        headers: { "ngrok-skip-browser-warning": "true" },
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
  }, [farmerId]);

  async function toggleWatch(item) {
    const key = `${item.vegetable}|${item.district}`;
    if (watched[key]) {
      const watchId = watched[key];
      setWatched(prev => { const n = { ...prev }; delete n[key]; return n; });
      try {
        await fetch(`${FARMER_URL}/api/watchlist/${watchId}?farmerId=${farmerId}`, {
          method: "DELETE",
          headers: { "ngrok-skip-browser-warning": "true" },
        });
      } catch { /* best-effort */ }
    } else {
      setWatched(prev => ({ ...prev, [key]: true }));
      try {
        const res  = await fetch(`${FARMER_URL}/api/watchlist`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "ngrok-skip-browser-warning": "true" },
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
      const res  = await fetch(`${FARMER_URL}/api/predictions/all?district=${encodeURIComponent(district)}`, {
        headers: { "ngrok-skip-browser-warning": "true" },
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
  }, [district]);

  useEffect(() => { load(); loadWatchlist(); }, [load, loadWatchlist]);

  const filtered = items.filter(v => {
    const meta = VEG_META[v.vegetable] || {};
    const matchSearch   = v.vegetable.toLowerCase().includes(search.toLowerCase());
    const matchCategory = activeCategory === "All" || meta.category === activeCategory;
    return matchSearch && matchCategory;
  });

  const rising  = items.filter(v => v.trend === "up").length;
  const falling = items.filter(v => v.trend === "down").length;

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
        <TouchableOpacity style={MP.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color="rgba(255,255,255,0.8)" />
          <Text style={MP.backText}>Back</Text>
        </TouchableOpacity>
        <Text style={MP.headerTitle}>{t("marketPrices")} 📈</Text>
        <Text style={MP.headerSub}>{district} · {t("todaysForecast")}</Text>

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

      {/* ── Category filter ── */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={MP.filterRow}
      >
        {CATEGORIES.map(cat => (
          <TouchableOpacity
            key={cat.value}
            style={[MP.filterChip, activeCategory === cat.value && MP.filterChipActive]}
            onPress={() => setActiveCategory(cat.value)}
          >
            <Text style={[MP.filterChipText, activeCategory === cat.value && MP.filterChipTextActive]}>
              {t(cat.tKey)}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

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
            <Text style={MP.emptyText}>{error}</Text>
            <TouchableOpacity onPress={load} style={{ marginTop: 10 }}>
              <Text style={{ color: "#2d7a4f", fontFamily: "Poppins_700Bold" }}>Retry</Text>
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
              onPress={() => navigation.navigate("PricePrediction", {
                vegetable: item.vegetable,
                district,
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
