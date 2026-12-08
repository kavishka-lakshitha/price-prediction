// FarmerHome.js — professional farmer dashboard

import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  ActivityIndicator,
  RefreshControl,
  StyleSheet,
  Dimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { FARMER_URL } from "../config";
import { useFocusEffect } from "@react-navigation/native";
import { useSession } from "../context/AuthContext";
import { farmerApi } from "../services/api";
import { useLanguage } from "../i18n/LanguageContext";
import { useAppFonts } from "../theme/fonts";
import { colors, spacing, radius, fonts, shadow } from "../theme";
import { AppImage, SectionHeader } from "../components/ui";
import { remote } from "../constants/images";

// ── Icons ─────────────────────────────────────────────────────────────────────
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { MaterialIcons }          from "@expo/vector-icons";
import { Ionicons }               from "@expo/vector-icons";

const { height } = Dimensions.get("window");
const HERO_H = Math.min(Math.max(height * 0.3, 220), 300);

// ── Freshness Alert Widget ─────────────────────────────────────────────────────
const SHELF_LIFE_DAYS = {
  Cabbage: 10, Carrot: 14, Onion: 30, Potato: 21,
  Tomato: 6, Beans: 5, Leeks: 7, Beetroot: 14,
};
const DEFAULT_SHELF_LIFE = 7;

function daysSince(dateStr) {
  if (!dateStr) return null;
  const ms = Date.now() - new Date(dateStr).getTime();
  return Math.max(0, Math.floor(ms / (1000 * 60 * 60 * 24)));
}

function computeFreshnessAlerts(listings) {
  return listings
    .map(l => {
      const age = daysSince(l.harvest_date) ?? daysSince(l.created_at);
      if (age === null) return null;
      const shelfLife = SHELF_LIFE_DAYS[l.name] || DEFAULT_SHELF_LIFE;
      const ratio = age / shelfLife;
      if (ratio >= 1) return { ...l, age, shelfLife, level: "critical" };
      if (ratio >= 0.7) return { ...l, age, shelfLife, level: "warning" };
      return null;
    })
    .filter(Boolean)
    .sort((a, b) => (b.age / b.shelfLife) - (a.age / a.shelfLife));
}

// ── Quick Actions ──────────────────────────────────────────────────────────────
const QUICK_CARDS = [
  { key: "addVegetable",   lib: "mci", icon: "sprout",                 tint: "#E8F5E9", color: "#2E7D32" },
  { key: "priceForecast",  lib: "mci", icon: "chart-line",             tint: "#FFF3E0", color: "#EF6C00" },
  { key: "viewOrders",     lib: "mci", icon: "clipboard-text-outline", tint: "#E3F2FD", color: "#1565C0" },
  { key: "aiAssistant",    lib: "mci", icon: "robot-outline",          tint: "#E0F2F1", color: "#00695C" },
  { key: "sellDecisions",  lib: "mci", icon: "scale-balance",          tint: "#FDECEA", color: "#C0392B" },
  { key: "messages",       lib: "mci", icon: "message-text-outline",   tint: "#F3E5F5", color: "#6A1B9A" },
  { key: "myListings",     lib: "mci", icon: "format-list-bulleted",   tint: "#F1F8E9", color: "#558B2F" },
  { key: "myProfile",      lib: "mci", icon: "account-circle-outline", tint: "#ECEFF1", color: "#455A64" },
];

function Icon({ lib, name, size, color }) {
  if (lib === "mci") return <MaterialCommunityIcons name={name} size={size} color={color} />;
  if (lib === "mi")  return <MaterialIcons name={name} size={size} color={color} />;
  return <Ionicons name={name} size={size} color={color} />;
}

const STATUS_META = {
  Pending:   { bg: colors.amberBg,  color: colors.amberText, label: "Pending"   },
  Confirmed: { bg: colors.green100, color: colors.green700,  label: "Confirmed" },
  Delivered: { bg: colors.infoBg,   color: colors.info,      label: "Delivered" },
  Cancelled: { bg: colors.dangerBg, color: colors.danger,    label: "Cancelled" },
};

function StatusBadge({ status }) {
  const cfg = STATUS_META[status] || { bg: "#EEF2EC", color: colors.textSub, label: status };
  return (
    <View style={[s.badge, { backgroundColor: cfg.bg }]}>
      <Text style={[s.badgeText, { color: cfg.color }]}>{cfg.label}</Text>
    </View>
  );
}

// ── Main Screen ────────────────────────────────────────────────────────────────
export default function FarmerHome({ navigation, route }) {

  // Params from sign-in, or the saved session when the app is reopened
  const session   = useSession(route);
  const u         = session.user || {};
  const firstName = u.first_name || route?.params?.firstName || "Farmer";
  const lastName  = u.last_name  || route?.params?.lastName  || "";
  const farmName  = u.farm_name  || route?.params?.farmName  || "My Farm";
  const district  = u.district   || session.district || "";
  const token     = session.token;
  const farmerId  = session.farmerId;
  const [unread, setUnread] = useState(0);

  const [recentOrders,     setRecentOrders]     = useState([]);
  const [stats,            setStats]            = useState({ totalSales: 0, revenue: 0, active: 0 });
  const [loading,          setLoading]          = useState(true);
  const [refreshing,       setRefreshing]       = useState(false);
  const [priceAlerts,      setPriceAlerts]      = useState([]);
  const [weather,          setWeather]          = useState(null);
  const [myListings,       setMyListings]       = useState([]);

  const { t, language, toggleLanguage } = useLanguage();
  const fontsLoaded = useAppFonts();

  const freshnessAlerts = useMemo(() => computeFreshnessAlerts(myListings), [myListings]);

  const load = useCallback(async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    try {
      const headers = {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "ngrok-skip-browser-warning": "true",
      };

      farmerApi.get("/api/notifications", { token }).then((r) => setUnread(r.unreadCount || 0)).catch(() => {});
      const [ordersRes, statsRes, alertsRes, weatherRes, listingsRes] = await Promise.allSettled([
        fetch(`${FARMER_URL}/orders/farmer/${farmerId}?limit=3`, { headers }),
        fetch(`${FARMER_URL}/farmers/${farmerId}/stats`, { headers }),
        fetch(`${FARMER_URL}/api/watchlist/alerts?farmerId=${farmerId}`, { headers }),
        fetch(`${FARMER_URL}/api/weather?district=${encodeURIComponent(district)}`, { headers }),
        fetch(`${FARMER_URL}/api/vegetables?farmer_id=${farmerId}`, { headers }),
      ]);

      if (listingsRes.status === "fulfilled" && listingsRes.value.ok) {
        const d = await listingsRes.value.json();
        if (d.success) setMyListings(d.data);
      }
      if (weatherRes.status === "fulfilled" && weatherRes.value.ok) {
        const d = await weatherRes.value.json();
        if (d.success) setWeather(d.data);
      }
      if (alertsRes.status === "fulfilled" && alertsRes.value.ok) {
        const d = await alertsRes.value.json();
        if (d.success) setPriceAlerts(d.data);
      }
      if (ordersRes.status === "fulfilled" && ordersRes.value.ok) {
        const d = await ordersRes.value.json();
        if (d.success) {
          setRecentOrders((d.data || []).map(o => ({
            id: `#${o.id}`,
            date: o.date ? new Date(o.date).toLocaleDateString("en-GB", { day: "2-digit", month: "short" }) : "",
            status: o.status,
            item: o.product?.name || "Vegetable",
            amount: `Rs. ${Number(o.totalPrice || 0).toLocaleString()}`,
            buyer: o.buyer?.name || "Buyer",
          })));
        }
      }
      if (statsRes.status === "fulfilled" && statsRes.value.ok) {
        const d = await statsRes.value.json();
        if (d.success) setStats(d.data);
      }
    } catch (err) {
      console.error("Dashboard fetch error:", err.message);
    } finally {
      if (!isRefresh) setLoading(false);
    }
  }, [district, farmerId, token]);

  // Reload whenever the dashboard is shown again (new orders, edited listings…)
  useFocusEffect(useCallback(() => { load(true); }, [load]));

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load(true);
    setRefreshing(false);
  }, [load]);

  const goAIChat = (extra = {}) =>
    navigation?.navigate("FarmerAIChat", { token, farmerName: firstName, farmerId, district, ...extra });

  const onQuickAction = (key) => {
    if (key === "addVegetable")   navigation?.navigate("AddVegetable", { farmerId, id: farmerId, token, district });
    if (key === "priceForecast")  navigation?.navigate("MarketPrices", { farmerId, id: farmerId, token, district });
    if (key === "aiAssistant")    goAIChat();
    if (key === "viewOrders")     navigation?.navigate("ViewOrders", { farmerId, token, district });
    if (key === "sellDecisions")  navigation?.navigate("SellDecisions", { farmerId, token, district });
    if (key === "messages")       navigation?.navigate("FarmerChatList", { farmerId, token });
    if (key === "myListings")     navigation?.navigate("MyListings", { farmerId, id: farmerId, token, district });
    if (key === "myProfile")      navigation?.navigate("FarmerProfile", { farmerId, token });
  };

  if (!fontsLoaded) {
    return (
      <View style={s.centered}>
        <StatusBar barStyle="light-content" backgroundColor={colors.green900} />
        <ActivityIndicator size="large" color={colors.green600} />
      </View>
    );
  }

  const formattedRevenue =
    stats.revenue >= 1000000 ? `${(stats.revenue / 1000000).toFixed(1)}M`
    : stats.revenue >= 1000  ? `${(stats.revenue / 1000).toFixed(0)}K`
    : stats.revenue;

  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.green600} />}
      >

        {/* ── Hero ── */}
        <View style={s.hero}> 
          <AppImage source={remote.farmField} radius={0} style={StyleSheet.absoluteFill} resizeMode="cover" /> 
          <LinearGradient colors={["rgba(5,18,4,0.95)", "rgba(16,40,14,0.8)", "rgba(28,62,22,0.45)"]} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill} /> 
          <View style={s.heroScrim} /> 

          <View style={s.heroTop}>
            <View style={s.brandRow}>
              <View style={s.brandMark}>
                <Ionicons name="leaf" size={15} color={colors.onDark} />
              </View>
              <Text style={s.brandName}>FreshLanka</Text>
            </View>

            <View style={{ flexDirection: "row", gap: 10 }}>
              <TouchableOpacity onPress={toggleLanguage} style={s.iconBtn} activeOpacity={0.8}>
                <Text style={s.langText}>{language === "en" ? "සිං" : "EN"}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={s.iconBtn}
                activeOpacity={0.8}
                onPress={() => navigation?.navigate("FarmerNotifications", { farmerId, token })}
              >
                <Ionicons name="notifications-outline" size={19} color={colors.onDark} />
                {(priceAlerts.length > 0 || unread > 0) && <View style={s.notifDot} />}
              </TouchableOpacity>
              <TouchableOpacity style={s.iconBtn} activeOpacity={0.8} accessibilityLabel="My profile"
                onPress={() => navigation?.navigate("FarmerProfile", { farmerId, token })}>
                <Ionicons name="person-outline" size={19} color={colors.onDark} />
              </TouchableOpacity>
            </View>
          </View>

          <View style={s.heroBottom}>
            <Text style={s.greeting}>{t("hello")}</Text>
            <Text style={s.name}>{firstName} {lastName}</Text>
            <View style={s.locRow}>
              <Ionicons name="location-outline" size={13} color={colors.green200} />
              <Text style={s.locText}>{farmName}{district ? ` · ${district}` : ""}</Text>
            </View>
          </View>
        </View>

        {/* ── Stats card (overlaps hero) ── */}
        {/* �"?�"? Stats card (overlaps hero) �"?�"? */} 
        <View style={s.statsWrap}> 
          <LinearGradient colors={["#ffffff", "#f6fff3"]} start={{x:0,y:0}} end={{x:1,y:1}} style={s.statsCard}> 
            <View style={s.statsAccent} /> 

            <View style={s.statsHeader}> 
              <View style={s.statsHeaderLeft}> 
                <LinearGradient colors={["#E8F5E9", "#DCEDC8"]} style={s.statsHeaderIcon}> 
                  <MaterialCommunityIcons name="chart-box-outline" size={16} color={colors.green700} /> 
                </LinearGradient> 
                <Text style={s.statsHeaderTitle}>{t("farmOverview")}</Text> 
              </View> 
              <Text style={s.statsHeaderFarm} numberOfLines={1}>{farmName}</Text> 
            </View> 

            <View style={s.statsHeaderDivider} /> 

            {loading ? ( 
              <ActivityIndicator color={colors.green600} style={{ paddingVertical: 18 }} /> 
            ) : ( 
              <View style={s.statsRow}> 
                <View style={s.stat}> 
                  <LinearGradient colors={["#E8F5E9", "#C8E6C9"]} style={s.statIcon}> 
                    <MaterialCommunityIcons name="trending-up" size={18} color={colors.green700} /> 
                  </LinearGradient> 
                  <Text style={s.statValue}>{Number(stats.totalSales || 0).toLocaleString()}</Text> 
                  <Text style={s.statLabel}>{t("totalSales")}</Text> 
                </View> 

                <View style={s.statDivider} /> 

                <View style={s.stat}> 
                  <LinearGradient colors={["#FFF8E1", "#FFE0B2"]} style={s.statIcon}> 
                    <MaterialCommunityIcons name="cash-multiple" size={18} color={colors.amberText} /> 
                  </LinearGradient> 
                  <Text style={s.statValue}>{formattedRevenue}</Text> 
                  <Text style={s.statLabel}>{t("revenue")}</Text> 
                </View> 

                <View style={s.statDivider} /> 

                <View style={s.stat}> 
                  <LinearGradient colors={["#E3F2FD", "#BBDEFB"]} style={s.statIcon}> 
                    <MaterialCommunityIcons name="sprout" size={18} color={colors.info} /> 
                  </LinearGradient> 
                  <Text style={s.statValue}>{stats.active}</Text> 
                  <Text style={s.statLabel}>{t("activeListings")}</Text> 
                </View> 
              </View> 
            )} 
          </LinearGradient> 
        </View>

        {/* ── Weather ── */}
        {weather && (
          <View style={s.block}>
            <View style={s.weatherCard}>
              <View style={s.weatherIcon}>
                <MaterialCommunityIcons
                  name={
                    weather.icon === "rainy"  ? "weather-rainy" :
                    weather.icon === "sunny"  ? "weather-sunny" :
                    weather.icon === "cloudy" ? "weather-cloudy" : "weather-partly-cloudy"
                  }
                  size={30}
                  color={colors.green700}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.weatherTitle}>
                  {Math.round(weather.temperature)}°C · {Math.round(weather.humidity)}% humidity
                </Text>
                <Text style={s.weatherTip} numberOfLines={2}>{weather.tip}</Text>
              </View>
            </View>
          </View>
        )}

        {/* ── Quick Actions ── */}
        <View style={s.block}>
          <SectionHeader icon="apps-outline" title={t("quickActions")} />
          <View style={s.grid}>
            {QUICK_CARDS.map((card, i) => (
              <TouchableOpacity
                key={i}
                activeOpacity={0.85}
                onPress={() => onQuickAction(card.key)}
                style={s.quickCard}
              >
                <View style={[s.quickIcon, { backgroundColor: card.tint }]}>
                  <Icon lib={card.lib} name={card.icon} size={24} color={card.color} />
                </View>
                <Text style={s.quickTitle} numberOfLines={2}>{t(card.key)}</Text>
                <Text style={s.quickSub} numberOfLines={2}>{t(`${card.key}Sub`)}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* ── Price Alerts ── */}
        {priceAlerts.length > 0 && (
          <View style={s.block}>
            <View style={s.alertTitleRow}>
              <Ionicons name="pricetags-outline" size={16} color={colors.amberText} />
              <Text style={[s.alertTitle, { color: colors.amberText }]}>{t("priceAlerts")}</Text>
            </View>
            <View style={{ gap: 8 }}>
              {priceAlerts.map((a, i) => (
                <View key={i} style={[s.alertCard, { backgroundColor: colors.amberBg, borderColor: "#F0D080" }]}>
                  <MaterialCommunityIcons
                    name={a.trend === "up" ? "trending-up" : "trending-down"}
                    size={20}
                    color={a.trend === "up" ? colors.green600 : colors.danger}
                  />
                  <Text style={[s.alertText, { color: colors.amberText }]}>{a.message}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* ── Freshness Alerts ── */}
        {freshnessAlerts.length > 0 && (
          <View style={s.block}>
            <View style={s.alertTitleRow}>
              <Ionicons name="leaf-outline" size={16} color={colors.danger} />
              <Text style={[s.alertTitle, { color: colors.danger }]}>{t("freshnessAlerts")}</Text>
            </View>
            <View style={{ gap: 8 }}>
              {freshnessAlerts.map((f, i) => {
                const critical = f.level === "critical";
                return (
                  <View
                    key={i}
                    style={[s.alertCard, {
                      backgroundColor: critical ? colors.dangerBg : colors.amberBg,
                      borderColor: critical ? "#F5C6C2" : "#F0D080",
                    }]}
                  >
                    <MaterialCommunityIcons
                      name={critical ? "alert-circle" : "clock-alert-outline"}
                      size={20}
                      color={critical ? colors.danger : colors.amberText}
                    />
                    <Text style={[s.alertText, { color: critical ? "#8C2A20" : colors.amberText }]}>
                      {f.name} — {f.age} day(s) since harvest ({f.shelfLife} day guideline).{" "}
                      {critical ? "Past typical freshness — sell or discount now." : "Getting old — consider selling soon."}
                    </Text>
                  </View>
                );
              })}
            </View>
            <TouchableOpacity
              style={s.aiPlanBtn}
              activeOpacity={0.85}
              onPress={() => goAIChat({ runFreshnessAgent: true })}
            >
              <MaterialCommunityIcons name="robot-outline" size={17} color="#fff" />
              <Text style={s.aiPlanText}>{t("aiActionPlan")}</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ── Government Subsidy ── */}
        <View style={s.block}>
          <TouchableOpacity
            style={s.subsidyCard}
            activeOpacity={0.85}
            onPress={() => goAIChat({
              initialQuery: `What government subsidies or agricultural support programs are available for farmers in ${district || "Sri Lanka"}?`,
            })}
          >
            <View style={s.subsidyIcon}>
              <MaterialCommunityIcons name="bank-outline" size={20} color={colors.info} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.subsidyTitle}>{t("subsidyTitle")}</Text>
              <Text style={s.subsidySub} numberOfLines={1}>
                AI Assistant will check what's available for {district || "your area"}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.info} />
          </TouchableOpacity>
        </View>

        {/* ── Recent Orders ── */}
        <View style={s.block}>
          <SectionHeader
            icon="receipt-outline"
            title={t("recentOrders")}
            actionLabel={t("seeAll")}
            onAction={() => navigation?.navigate("ViewOrders", { farmerId, token, district })}
          />

          {loading ? (
            <ActivityIndicator color={colors.green600} style={{ marginTop: 12 }} />
          ) : recentOrders.length === 0 ? (
            <Text style={s.emptyText}>No orders yet</Text>
          ) : (
            <View style={{ gap: 10 }}>
              {recentOrders.map((o, i) => (
                <View key={i} style={s.orderCard}>
                  <View style={s.orderTop}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
                      <View style={s.orderIcon}>
                        <MaterialCommunityIcons name="store-outline" size={19} color={colors.green700} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={s.orderBuyer} numberOfLines={1}>{o.buyer}</Text>
                        <Text style={s.orderMeta} numberOfLines={1}>{o.id} · {o.date}</Text>
                      </View>
                    </View>
                    <StatusBadge status={o.status} />
                  </View>

                  <View style={s.orderBottom}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flex: 1 }}>
                      <MaterialCommunityIcons name="package-variant-closed" size={14} color={colors.textMuted} />
                      <Text style={s.orderItem} numberOfLines={1}>{o.item}</Text>
                    </View>
                    <Text style={s.orderAmount}>{o.amount}</Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>

      </ScrollView>
    </View>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg },

  // Hero
  hero: { height: HERO_H, backgroundColor: colors.green900, justifyContent: "space-between" },
  heroScrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(9, 22, 11, 0.5)",
  },
  heroTop: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: spacing.lg, paddingTop: 52,
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  brandMark: {
    width: 30, height: 30, borderRadius: radius.sm,
    backgroundColor: "rgba(255,255,255,0.18)",
    borderWidth: 1, borderColor: "rgba(255,255,255,0.3)",
    alignItems: "center", justifyContent: "center",
  },
  brandName: { fontFamily: fonts.bold, fontSize: 15, color: colors.onDark, letterSpacing: 0.2 },
  iconBtn: {
    width: 38, height: 38, borderRadius: radius.md,
    backgroundColor: "rgba(255,255,255,0.16)",
    borderWidth: 1, borderColor: "rgba(255,255,255,0.22)",
    alignItems: "center", justifyContent: "center",
  },
  langText: { fontFamily: fonts.bold, fontSize: 12, color: colors.onDark },
  notifDot: {
    position: "absolute", top: 8, right: 8,
    width: 8, height: 8, borderRadius: 4, backgroundColor: "#E05C2E",
    borderWidth: 1.5, borderColor: colors.green900,
  },
  heroBottom: { paddingHorizontal: spacing.lg, paddingBottom: 48 },
  greeting: { fontFamily: fonts.medium, fontSize: 13, color: "rgba(255,255,255,0.75)" },
  name: { fontFamily: fonts.extrabold, fontSize: 27, color: colors.onDark, letterSpacing: -0.4, marginTop: 2 },
  locRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 6 },
  locText: { fontFamily: fonts.regular, fontSize: 12.5, color: "rgba(255,255,255,0.82)" },

  // Stats
  statsWrap: { marginTop: -34, paddingHorizontal: spacing.md },
  statsCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xxl,
    borderWidth: 1, borderColor: colors.border,
    paddingBottom: spacing.lg,
    overflow: "hidden",
    ...shadow.card,
  },
  statsAccent: {
    height: 4,
    backgroundColor: colors.green600,
  },
  statsHeader: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: spacing.md, paddingTop: spacing.sm + 2, paddingBottom: spacing.sm,
  },
  statsHeaderLeft: { flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 1 },
  statsHeaderIcon: {
    width: 28, height: 28, borderRadius: radius.sm,
    backgroundColor: colors.green100, alignItems: "center", justifyContent: "center",
  },
  statsHeaderTitle: { fontFamily: fonts.bold, fontSize: 13.5, color: colors.textDark, letterSpacing: 0.2 },
  statsHeaderFarm: { fontFamily: fonts.medium, fontSize: 11.5, color: colors.textMuted, maxWidth: "42%" },
  statsHeaderDivider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.divider, marginBottom: spacing.md },
  statsRow: { flexDirection: "row", alignItems: "center" },
  stat: { flex: 1, alignItems: "center" },
  statIcon: {
    width: 40, height: 40, borderRadius: radius.md,
    alignItems: "center", justifyContent: "center", marginBottom: 8,
  },
  statValue: { fontFamily: fonts.extrabold, fontSize: 22, color: colors.textDark, letterSpacing: -0.4 },
  statLabel: { fontFamily: fonts.medium, fontSize: 10.5, color: colors.textMuted, marginTop: 3 },
  statDivider: { width: 1, height: 46, backgroundColor: colors.divider },

  // Blocks
  block: { paddingHorizontal: spacing.md, paddingTop: spacing.lg },
  sectionTitle: { fontFamily: fonts.bold, fontSize: 16, color: colors.textDark, marginBottom: spacing.sm + 2 },

  // Weather
  weatherCard: {
    flexDirection: "row", alignItems: "center", gap: 14,
    backgroundColor: colors.surface, borderRadius: radius.lg,
    borderWidth: 1, borderColor: colors.border, padding: spacing.md,
    ...shadow.soft,
  },
  weatherIcon: {
    width: 52, height: 52, borderRadius: radius.md,
    backgroundColor: colors.green50, alignItems: "center", justifyContent: "center",
  },
  weatherTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.textDark },
  weatherTip: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSub, marginTop: 3, lineHeight: 17 },

  // Quick actions
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12 },
  quickCard: {
    width: "48.5%",
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1, borderColor: colors.border,
    padding: spacing.md,
    minHeight: 138,
    alignItems: "center",
    ...shadow.soft,
  },
  quickIcon: {
    width: 48, height: 48, borderRadius: radius.md,
    alignItems: "center", justifyContent: "center",
    marginBottom: 12,
  },
  quickTitle: {
    fontFamily: fonts.bold, fontSize: 14, lineHeight: 19,
    color: colors.textDark, letterSpacing: 0.1, textAlign: "center",
  },
  quickSub: {
    fontFamily: fonts.regular, fontSize: 11, lineHeight: 15,
    color: colors.textMuted, marginTop: 3, textAlign: "center",
  },

  // Alerts
  alertTitleRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: spacing.sm + 2 },
  alertTitle: { fontFamily: fonts.bold, fontSize: 14 },
  alertCard: {
    flexDirection: "row", alignItems: "center", gap: 10,
    borderRadius: radius.md, borderWidth: 1, padding: spacing.sm + 2,
  },
  alertText: { flex: 1, fontFamily: fonts.medium, fontSize: 12, lineHeight: 17 },
  aiPlanBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    backgroundColor: colors.green800, borderRadius: radius.md,
    paddingVertical: 14, marginTop: spacing.sm + 2,
    ...shadow.soft,
  },
  aiPlanText: { fontFamily: fonts.bold, fontSize: 13.5, color: "#fff" },

  // Subsidy
  subsidyCard: {
    flexDirection: "row", alignItems: "center", gap: 12,
    backgroundColor: colors.infoBg, borderRadius: radius.lg,
    borderWidth: 1, borderColor: "#BBDEFB", padding: spacing.md,
  },
  subsidyIcon: {
    width: 40, height: 40, borderRadius: radius.sm,
    backgroundColor: "rgba(21,101,192,0.12)", alignItems: "center", justifyContent: "center",
  },
  subsidyTitle: { fontFamily: fonts.bold, fontSize: 13.5, color: "#0D47A1" },
  subsidySub: { fontFamily: fonts.regular, fontSize: 11, color: colors.info, marginTop: 2 },

  // Price predictions
  forecastCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    ...shadow.card,
  },
  forecastHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  forecastHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    flex: 1,
  },
  forecastHeaderIcon: {
    width: 38, height: 38, borderRadius: radius.md,
    backgroundColor: colors.green100,
    alignItems: "center", justifyContent: "center",
  },
  forecastTitle: { fontFamily: fonts.bold, fontSize: 15.5, color: colors.textDark },
  forecastSub: { fontFamily: fonts.regular, fontSize: 10.5, color: colors.textMuted, marginTop: 1 },
  livePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: colors.green50,
    borderWidth: 1,
    borderColor: colors.green100,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radius.xs,
  },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.green500 },
  liveText: { fontFamily: fonts.bold, fontSize: 9.5, color: colors.green700, letterSpacing: 0.6 },

  forecastRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 11,
  },
  forecastRowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider },
  forecastVegIcon: {
    width: 36, height: 36, borderRadius: radius.sm,
    backgroundColor: colors.green50,
    alignItems: "center", justifyContent: "center",
  },
  forecastName: { fontFamily: fonts.bold, fontSize: 13.5, color: colors.textDark },
  forecastMarket: { fontFamily: fonts.regular, fontSize: 10.5, color: colors.textMuted, marginTop: 1 },
  forecastPriceBlock: { alignItems: "flex-end" },
  forecastPrice: { fontFamily: fonts.extrabold, fontSize: 15, color: colors.textDark, letterSpacing: -0.2 },
  forecastCurrent: { fontFamily: fonts.regular, fontSize: 9.5, color: colors.textMuted, marginTop: 1 },
  forecastDelta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    borderRadius: radius.xs,
    paddingHorizontal: 6,
    paddingVertical: 4,
    minWidth: 46,
    justifyContent: "center",
  },
  forecastDeltaText: { fontFamily: fonts.bold, fontSize: 10 },
  forecastEmpty: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
    color: colors.textMuted,
    textAlign: "center",
    paddingVertical: 22,
  },
  forecastBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: colors.green50,
    borderWidth: 1,
    borderColor: colors.green100,
    borderRadius: radius.md,
    paddingVertical: 12,
    marginTop: spacing.sm,
  },
  forecastBtnText: { fontFamily: fonts.bold, fontSize: 12.5, color: colors.green700 },

  // Orders
  orderCard: {
    backgroundColor: colors.surface, borderRadius: radius.lg,
    borderWidth: 1, borderColor: colors.border, padding: spacing.sm + 2,
    ...shadow.soft,
  },
  orderTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  orderIcon: {
    width: 38, height: 38, borderRadius: radius.sm,
    backgroundColor: colors.green50, alignItems: "center", justifyContent: "center",
  },
  orderBuyer: { fontFamily: fonts.semibold, fontSize: 13.5, color: colors.textDark },
  orderMeta: { fontFamily: fonts.regular, fontSize: 11, color: colors.textMuted, marginTop: 1 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  badgeText: { fontFamily: fonts.semibold, fontSize: 11 },
  orderBottom: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider,
  },
  orderItem: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSub },
  orderAmount: { fontFamily: fonts.bold, fontSize: 14, color: colors.green700 },

  emptyText: {
    textAlign: "center", fontFamily: fonts.regular, fontSize: 13,
    color: colors.textMuted, marginTop: 12,
  },
});
