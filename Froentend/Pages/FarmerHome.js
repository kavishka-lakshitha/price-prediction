// FarmerHome.js — professional farmer dashboard

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { View, ScrollView, TouchableOpacity, StatusBar, ActivityIndicator, RefreshControl, StyleSheet, Dimensions, Image } from "react-native";
import { Text } from "../i18n/autoTranslate"; // shows the text in Sinhala when Sinhala is selected
import { LinearGradient } from "expo-linear-gradient";

import { FARMER_URL } from "../config";
import { useFocusEffect } from "@react-navigation/native";
import { useSession } from "../context/AuthContext";
import { farmerApi, imageUrl } from "../services/api";
import { useLanguage } from "../i18n/LanguageContext";
import { useAppFonts } from "../theme/fonts";
import { colors, spacing, radius, fonts, shadow } from "../theme";
import { AppImage, SectionHeader } from "../components/ui";
import { remote, vegetableImage } from "../constants/images";

// ── Icons ─────────────────────────────────────────────────────────────────────
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { MaterialIcons }          from "@expo/vector-icons";
import { Ionicons }               from "@expo/vector-icons";

const HERO_IMAGE = require("../assets/Images/farmerHomeHero.png");
const { height } = Dimensions.get("window");
const HERO_H = Math.min(Math.max(height * 0.38, 290), 340);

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
  { key: "findTransport",  lib: "mci", icon: "truck-fast-outline",     tint: "#FFF8E1", color: "#E65100" },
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
const UI = {
  bg: "#F3F7F4",
  heroA: "#081A12",
  heroB: "#123B28",
  heroC: "#1F6A45",
  card: "#FFFFFF",
  cardSoft: "#F7FBF8",
  line: "#DCE8DF",
  text: "#13261C",
  sub: "#5F7468",
  muted: "#7E9287",
  accent: "#2F8F5B",
  accentSoft: "#E8F5EE",
  gold: "#D89B2B",
  goldSoft: "#FFF6DF",
  blueSoft: "#EDF4FF",
  dangerSoft: "#FBEAE8",
};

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

      // Each request gives up after 15 s, so one slow service never keeps the page loading.
      const timedFetch = (url) => {
        const c = new AbortController();
        const timer = setTimeout(() => c.abort(), 15000);
        return fetch(url, { headers, signal: c.signal }).finally(() => clearTimeout(timer));
      };

      farmerApi.get("/api/notifications", { token }).then((r) => setUnread(r.unreadCount || 0)).catch(() => {});
      const [ordersRes, statsRes, alertsRes, weatherRes, listingsRes] = await Promise.allSettled([
        timedFetch(`${FARMER_URL}/orders/farmer/${farmerId}?limit=3`),
        timedFetch(`${FARMER_URL}/farmers/${farmerId}/stats`),
        timedFetch(`${FARMER_URL}/api/watchlist/alerts?farmerId=${farmerId}`),
        timedFetch(`${FARMER_URL}/api/weather?district=${encodeURIComponent(district)}`),
        timedFetch(`${FARMER_URL}/api/vegetables?farmer_id=${farmerId}`),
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
      setLoading(false); // always: the page loads with load(true), so this must not depend on isRefresh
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
    if (key === "findTransport")  navigation?.navigate("FindTransport", { farmerId, token, district });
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
          {/* Local photo: shows even without internet */}
          <Image source={HERO_IMAGE} style={s.heroImage} resizeMode="cover" />
          {/* Dark at the top (icons) and bottom (name), clear in the middle so the photo shows */}
          <LinearGradient
            colors={["rgba(6,20,14,0.70)", "rgba(6,20,14,0.10)", "rgba(6,20,14,0.15)", "rgba(6,20,14,0.85)"]}
            locations={[0, 0.35, 0.55, 1]}
            style={StyleSheet.absoluteFill}
          />

          <View style={s.heroTop}>
            <View style={s.brandRow}>
              <View style={s.brandMark}>
                <Ionicons name="leaf" size={15} color="#F4FFF8" />
              </View>
              <View>
                <Text style={s.brandName}>FreshLanka</Text>
                <Text style={s.brandTag}>Farmer Dashboard</Text>
              </View>
            </View>

            <View style={{ flexDirection: "row", gap: 10 }}>
              <TouchableOpacity onPress={toggleLanguage} style={s.iconBtn} activeOpacity={0.8}>
                <Text style={s.langText}>{language === "en" ? "SI" : "EN"}</Text>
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
            <View style={s.greetingPill}>
              <View style={s.greetingDot} />
              <Text style={s.greeting}>{t("hello")}</Text>
            </View>
            <Text style={s.name}>{firstName} {lastName}</Text>
            <View style={s.locRow}>
              <View style={s.locIconWrap}>
                <Ionicons name="location-outline" size={12} color="#D7F0E1" />
              </View>
              <Text style={s.locText}>{farmName}{district ? `  ·  ${district}` : ""}</Text>
            </View>
          </View>
        </View>

        {/* ── Stats card (overlaps hero) ── */}
        <View style={s.statsWrap}> 
          <LinearGradient colors={["#FFFFFF", "#F7FBF8"]} start={{x:0,y:0}} end={{x:1,y:1}} style={s.statsCard}> 
            <LinearGradient colors={["#2F8F5B", "#1F6A45"]} start={{x:0,y:0}} end={{x:1,y:0}} style={s.statsAccent} /> 

            <View style={s.statsHeader}> 
              <View style={s.statsHeaderLeft}> 
                <LinearGradient colors={["#ECF7F1", "#DCEFE4"]} style={s.statsHeaderIcon}> 
                  <MaterialCommunityIcons name="chart-box-outline" size={16} color="#1F6A45" /> 
                </LinearGradient> 
                <Text style={s.statsHeaderTitle}>{t("farmOverview")}</Text> 
              </View> 
              <View style={s.farmPill}>
                <Text style={s.statsHeaderFarm} numberOfLines={1}>{farmName}</Text>
              </View>
            </View> 

            <View style={s.statsHeaderDivider} /> 

            {loading ? ( 
              <ActivityIndicator color="#2F8F5B" style={{ paddingVertical: 18 }} /> 
            ) : ( 
              <View style={s.statsRow}> 
                <View style={s.stat}> 
                  <LinearGradient colors={["#EDF8F1", "#DCEFE4"]} style={s.statIcon}> 
                    <MaterialCommunityIcons name="trending-up" size={18} color="#1F6A45" /> 
                  </LinearGradient> 
                  <Text style={s.statValue}>{Number(stats.totalSales || 0).toLocaleString()}</Text> 
                  <Text style={s.statLabel}>{t("totalSales")}</Text> 
                </View> 

                <View style={s.statDivider} /> 

                <View style={s.stat}> 
                  <LinearGradient colors={["#FFF8E8", "#FBEBCB"]} style={s.statIcon}> 
                    <MaterialCommunityIcons name="cash-multiple" size={18} color="#B07A12" /> 
                  </LinearGradient> 
                  <Text style={s.statValue}>{formattedRevenue}</Text>
                  <Text style={s.statValueSub}>LKR</Text>
                  <Text style={s.statLabel}>{t("revenue")}</Text> 
                </View> 

                <View style={s.statDivider} /> 

                <View style={s.stat}> 
                  <LinearGradient colors={["#EEF5FF", "#DEEAFB"]} style={s.statIcon}> 
                    <MaterialCommunityIcons name="sprout" size={18} color="#2F5F9E" /> 
                  </LinearGradient> 
                  <Text style={s.statValue}>{stats.active}</Text> 
                  <Text style={s.statLabel}>{t("activeListings")}</Text> 
                </View> 
              </View> 
            )} 
          </LinearGradient> 
        </View>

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

        {/* ── My vegetables (photo strip) ── */}
        <View style={s.block}>
          <SectionHeader
            icon="leaf-outline"
            title={t("myListings")}
            actionLabel={myListings.length ? t("seeAll") : undefined}
            onAction={myListings.length ? () => onQuickAction("myListings") : undefined}
          />
          {loading ? (
            <ActivityIndicator color={colors.green600} style={{ marginTop: 12 }} />
          ) : myListings.length === 0 ? (
            <TouchableOpacity activeOpacity={0.88} onPress={() => onQuickAction("addVegetable")} style={s.banner}>
              <AppImage source={remote.harvest} radius={0} style={StyleSheet.absoluteFill} fallbackIcon="leaf-outline" />
              <LinearGradient colors={["rgba(8,26,18,0.85)", "rgba(8,26,18,0.25)"]} start={{x:0,y:0}} end={{x:1,y:0}} style={StyleSheet.absoluteFill} />
              <View style={s.bannerBody}>
                <Text style={s.bannerTitle}>{t("addVegetable")}</Text>
                <Text style={s.bannerSub}>List your harvest so buyers can find it.</Text>
                <View style={s.bannerBtn}>
                  <Ionicons name="add" size={15} color={UI.heroC} />
                  <Text style={s.bannerBtnText}>{t("addVegetable")}</Text>
                </View>
              </View>
            </TouchableOpacity>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingRight: 4 }}>
              {myListings.slice(0, 8).map((l) => {
                const photos = Array.isArray(l.photos) ? l.photos : [];
                const photo = imageUrl(FARMER_URL, photos[0]?.url) || vegetableImage(l.name);
                return (
                  <TouchableOpacity key={l.id} activeOpacity={0.88} onPress={() => onQuickAction("myListings")} style={s.vegCard}>
                    <AppImage source={photo} radius={0} style={s.vegPhoto} fallbackIcon="leaf-outline" />
                    <View style={s.vegBody}>
                      <Text style={s.vegName} numberOfLines={1}>{l.name}</Text>
                      <Text style={s.vegPrice}>Rs. {Number(l.price || 0).toLocaleString()}<Text style={s.vegUnit}> /kg</Text></Text>
                      <Text style={s.vegQty} numberOfLines={1}>{Number(l.quantity || 0).toLocaleString()} kg available</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
              <TouchableOpacity activeOpacity={0.85} onPress={() => onQuickAction("addVegetable")} style={[s.vegCard, s.vegAdd]}>
                <View style={s.vegAddIcon}><Ionicons name="add" size={24} color={UI.heroC} /></View>
                <Text style={s.vegAddText}>{t("addVegetable")}</Text>
              </TouchableOpacity>
            </ScrollView>
          )}
        </View>

        {/* ── Price forecast banner ── */}
        <View style={s.block}>
          <TouchableOpacity activeOpacity={0.88} onPress={() => onQuickAction("priceForecast")} style={s.banner}>
            <AppImage source={remote.freshMarket} radius={0} style={StyleSheet.absoluteFill} fallbackIcon="stats-chart-outline" />
            <LinearGradient colors={["rgba(8,26,18,0.88)", "rgba(31,106,69,0.30)"]} start={{x:0,y:0}} end={{x:1,y:0}} style={StyleSheet.absoluteFill} />
            <View style={s.bannerBody}>
              <Text style={s.bannerTitle}>{t("priceForecast")}</Text>
              <Text style={s.bannerSub}>See 1, 2 and 4-week price predictions before you sell.</Text>
              <View style={s.bannerBtn}>
                <MaterialCommunityIcons name="chart-line" size={15} color={UI.heroC} />
                <Text style={s.bannerBtnText}>Open forecast</Text>
              </View>
            </View>
          </TouchableOpacity>
        </View>

        {/* ── Quick Actions ── */}
        <View style={s.block}>
          <SectionHeader icon="apps-outline" title={t("quickActions")} />
          <View style={s.grid}>
            {QUICK_CARDS.map((card, i) => (
              <TouchableOpacity
                key={i}
                activeOpacity={0.85}
                onPress={() => onQuickAction(card.key)}
                style={[s.quickCard, QUICK_CARDS.length % 2 === 1 && i === QUICK_CARDS.length - 1 && { width: "100%" }]}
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
                      <AppImage source={vegetableImage(o.item)} radius={12} style={s.orderThumb} fallbackIcon="basket-outline" />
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
  root: { flex: 1, backgroundColor: UI.bg },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: UI.bg },

  // Hero
  hero: { height: HERO_H, backgroundColor: UI.heroA, justifyContent: "space-between" },
  heroScrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(8, 24, 16, 0.18)",
  },
  heroTop: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: spacing.lg, paddingTop: 52,
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  brandMark: {
    width: 34, height: 34, borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.14)",
    borderWidth: 1, borderColor: "rgba(255,255,255,0.28)",
    alignItems: "center", justifyContent: "center",
  },
  brandName: { fontFamily: fonts.bold, fontSize: 16, color: "#F7FFF9", letterSpacing: 0.2 },
  brandTag: { fontFamily: fonts.medium, fontSize: 10, color: "rgba(226,244,233,0.78)", marginTop: 1, letterSpacing: 0.4 },
  iconBtn: {
    width: 40, height: 40, borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.12)",
    borderWidth: 1, borderColor: "rgba(255,255,255,0.22)",
    alignItems: "center", justifyContent: "center",
  },
  langText: { fontFamily: fonts.bold, fontSize: 12, color: "#F7FFF9" },
  notifDot: {
    position: "absolute", top: 8, right: 8,
    width: 8, height: 8, borderRadius: 4, backgroundColor: "#F4B740",
    borderWidth: 1.5, borderColor: UI.heroB,
  },
  heroImage: { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" },
  heroBottom: { paddingHorizontal: spacing.lg, paddingBottom: 52 },
  greetingPill: {
    alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: "rgba(255,255,255,0.1)", borderWidth: 1, borderColor: "rgba(255,255,255,0.16)",
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, marginBottom: 10,
  },
  greetingDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#7EDC9A" },
  greeting: { fontFamily: fonts.medium, fontSize: 12, color: "rgba(236,248,240,0.88)" },
  name: { fontFamily: fonts.extrabold, fontSize: 30, color: "#FFFFFF", letterSpacing: -0.6, marginTop: 2, textShadowColor: "rgba(0,0,0,0.45)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 },
  locRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 10 },
  locIconWrap: { width: 22, height: 22, borderRadius: 11, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" },
  locText: { fontFamily: fonts.medium, fontSize: 12.5, color: "rgba(232,245,236,0.9)" },

  // Stats
  statsWrap: { marginTop: -40, paddingHorizontal: spacing.md },
  statsCard: {
    backgroundColor: UI.card,
    borderRadius: 28,
    borderWidth: 1, borderColor: "#DCE8E1",
    paddingBottom: 18,
    overflow: "hidden",
    shadowColor: "#123B28",
    shadowOpacity: 0.10,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  statsAccent: { height: 5 },
  statsHeader: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 18, paddingTop: 16, paddingBottom: 12,
  },
  statsHeaderLeft: { flexDirection: "row", alignItems: "center", gap: 10, flexShrink: 1 },
  statsHeaderIcon: {
    width: 34, height: 34, borderRadius: 11,
    alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderColor: "#D7E8DE",
  },
  statsHeaderTitle: { fontFamily: fonts.bold, fontSize: 14.5, color: UI.text, letterSpacing: 0.2 },
  farmPill: { backgroundColor: "#F3F8F5", borderWidth: 1, borderColor: "#E2EBE5", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, maxWidth: "44%" },
  statsHeaderFarm: { fontFamily: fonts.medium, fontSize: 11, color: UI.sub },
  statsHeaderDivider: { height: 1, backgroundColor: "#E8EFEB", marginBottom: 14, marginHorizontal: 18 },
  statsRow: { flexDirection: "row", alignItems: "flex-start", paddingHorizontal: 6 },
  stat: { flex: 1, alignItems: "center", paddingVertical: 2, paddingHorizontal: 4 },
  statIcon: {
    width: 46, height: 46, borderRadius: 15,
    alignItems: "center", justifyContent: "center", marginBottom: 10,
    borderWidth: 1, borderColor: "rgba(19,38,28,0.04)",
  },
  statValue: { fontFamily: fonts.extrabold, fontSize: 22, color: UI.text, letterSpacing: -0.5 },
  statValueSub: { fontFamily: fonts.semibold, fontSize: 9, color: UI.muted, marginTop: 2, letterSpacing: 0.8 },
  statLabel: { fontFamily: fonts.medium, fontSize: 10.5, color: UI.muted, marginTop: 4, textAlign: "center", lineHeight: 14 },
  statDivider: { width: 1, height: 62, backgroundColor: "#E6ECE8", marginTop: 4 },

  // Blocks
  block: { paddingHorizontal: spacing.md, paddingTop: 22 },

  // My vegetables strip
  vegCard: {
    width: 150, backgroundColor: UI.card, borderRadius: 16, overflow: "hidden",
    borderWidth: 1, borderColor: UI.line, ...shadow.soft,
  },
  vegPhoto: { width: "100%", height: 96 },
  vegBody: { padding: 10, gap: 2 },
  vegName: { fontFamily: fonts.bold, fontSize: 13.5, color: UI.text },
  vegPrice: { fontFamily: fonts.bold, fontSize: 13, color: UI.heroC },
  vegUnit: { fontFamily: fonts.medium, fontSize: 11, color: UI.sub },
  vegQty: { fontFamily: fonts.medium, fontSize: 11, color: UI.sub },
  vegAdd: { alignItems: "center", justifyContent: "center", gap: 8, minHeight: 160, borderStyle: "dashed", backgroundColor: UI.cardSoft },
  vegAddIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#E3F2E9", alignItems: "center", justifyContent: "center" },
  vegAddText: { fontFamily: fonts.bold, fontSize: 12.5, color: UI.heroC, textAlign: "center", paddingHorizontal: 8 },

  // Image banners
  banner: { height: 132, borderRadius: 18, overflow: "hidden", backgroundColor: UI.heroB, ...shadow.soft },
  bannerBody: { flex: 1, justifyContent: "center", paddingHorizontal: 18, gap: 4 },
  bannerTitle: { fontFamily: fonts.bold, fontSize: 17, color: "#F7FFF9" },
  bannerSub: { fontFamily: fonts.medium, fontSize: 12, color: "rgba(230,246,236,0.9)", maxWidth: "80%" },
  bannerBtn: {
    flexDirection: "row", alignItems: "center", gap: 5, alignSelf: "flex-start", marginTop: 6,
    backgroundColor: "#F7FFF9", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6,
  },
  bannerBtnText: { fontFamily: fonts.bold, fontSize: 12, color: UI.heroC },

  orderThumb: { width: 40, height: 40 },
  sectionTitle: { fontFamily: fonts.bold, fontSize: 16, color: UI.text, marginBottom: spacing.sm + 2 },

  // Weather
  weatherCard: {
    flexDirection: "row", alignItems: "center", gap: 14,
    backgroundColor: UI.card, borderRadius: 20,
    borderWidth: 1, borderColor: UI.line, padding: 16,
    ...shadow.soft,
  },
  weatherIcon: {
    width: 56, height: 56, borderRadius: 18,
    backgroundColor: UI.accentSoft, alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderColor: "#D7EADF",
  },
  weatherTitle: { fontFamily: fonts.bold, fontSize: 16, color: UI.text },
  weatherTip: { fontFamily: fonts.regular, fontSize: 12.5, color: UI.sub, marginTop: 4, lineHeight: 18 },

  // Quick actions
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12 },
  quickCard: {
    width: "48.5%",
    backgroundColor: UI.card,
    borderRadius: 20,
    borderWidth: 1, borderColor: UI.line,
    padding: 16,
    minHeight: 142,
    alignItems: "center",
    ...shadow.soft,
  },
  quickIcon: {
    width: 52, height: 52, borderRadius: 16,
    alignItems: "center", justifyContent: "center",
    marginBottom: 12,
    borderWidth: 1, borderColor: "rgba(19,38,28,0.04)",
  },
  quickTitle: {
    fontFamily: fonts.bold, fontSize: 14, lineHeight: 19,
    color: UI.text, letterSpacing: 0.1, textAlign: "center",
  },
  quickSub: {
    fontFamily: fonts.regular, fontSize: 11, lineHeight: 16,
    color: UI.muted, marginTop: 4, textAlign: "center",
  },

  // Alerts
  alertTitleRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 },
  alertTitle: { fontFamily: fonts.bold, fontSize: 14.5 },
  alertCard: {
    flexDirection: "row", alignItems: "flex-start", gap: 10,
    borderRadius: 16, borderWidth: 1, padding: 14,
  },
  alertText: { flex: 1, fontFamily: fonts.medium, fontSize: 12.5, lineHeight: 18 },
  aiPlanBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    backgroundColor: UI.heroB, borderRadius: 14,
    paddingVertical: 14, marginTop: 10,
    borderWidth: 1, borderColor: "#1E5A3D",
    ...shadow.soft,
  },
  aiPlanText: { fontFamily: fonts.bold, fontSize: 13.5, color: "#F7FFF9" },

  // Subsidy
  subsidyCard: {
    flexDirection: "row", alignItems: "center", gap: 12,
    backgroundColor: UI.blueSoft, borderRadius: 20,
    borderWidth: 1, borderColor: "#D7E5FB", padding: 16,
  },
  subsidyIcon: {
    width: 44, height: 44, borderRadius: 14,
    backgroundColor: "#E3EEFF", alignItems: "center", justifyContent: "center",
  },
  subsidyTitle: { fontFamily: fonts.bold, fontSize: 14, color: "#184A8C" },
  subsidySub: { fontFamily: fonts.regular, fontSize: 11.5, color: "#4F6F98", marginTop: 3, lineHeight: 16 },

  // Price predictions (kept for compatibility)
  forecastCard: { backgroundColor: UI.card, borderRadius: radius.xl, borderWidth: 1, borderColor: UI.line, padding: spacing.md, ...shadow.card },
  forecastHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm, marginBottom: spacing.sm },
  forecastHeaderLeft: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flex: 1 },
  forecastHeaderIcon: { width: 38, height: 38, borderRadius: radius.md, backgroundColor: UI.accentSoft, alignItems: "center", justifyContent: "center" },
  forecastTitle: { fontFamily: fonts.bold, fontSize: 15.5, color: UI.text },
  forecastSub: { fontFamily: fonts.regular, fontSize: 10.5, color: UI.muted, marginTop: 1 },
  livePill: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: UI.accentSoft, borderWidth: 1, borderColor: "#D7EADF", paddingHorizontal: 9, paddingVertical: 5, borderRadius: radius.xs },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: UI.accent },
  liveText: { fontFamily: fonts.bold, fontSize: 9.5, color: UI.accent, letterSpacing: 0.6 },
  forecastRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 11 },
  forecastRowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider },
  forecastVegIcon: { width: 36, height: 36, borderRadius: radius.sm, backgroundColor: UI.accentSoft, alignItems: "center", justifyContent: "center" },
  forecastName: { fontFamily: fonts.bold, fontSize: 13.5, color: UI.text },
  forecastMarket: { fontFamily: fonts.regular, fontSize: 10.5, color: UI.muted, marginTop: 1 },
  forecastPriceBlock: { alignItems: "flex-end" },
  forecastPrice: { fontFamily: fonts.extrabold, fontSize: 15, color: UI.text, letterSpacing: -0.2 },
  forecastCurrent: { fontFamily: fonts.regular, fontSize: 9.5, color: UI.muted, marginTop: 1 },
  forecastDelta: { flexDirection: "row", alignItems: "center", gap: 2, borderRadius: radius.xs, paddingHorizontal: 6, paddingVertical: 4, minWidth: 46, justifyContent: "center" },
  forecastDeltaText: { fontFamily: fonts.bold, fontSize: 10 },
  forecastEmpty: { fontFamily: fonts.regular, fontSize: 12.5, color: UI.muted, textAlign: "center", paddingVertical: 22 },
  forecastBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: UI.accentSoft, borderWidth: 1, borderColor: "#D7EADF", borderRadius: radius.md, paddingVertical: 12, marginTop: spacing.sm },
  forecastBtnText: { fontFamily: fonts.bold, fontSize: 12.5, color: UI.accent },

  // Orders
  orderCard: {
    backgroundColor: UI.card, borderRadius: 20,
    borderWidth: 1, borderColor: UI.line, padding: 14,
    ...shadow.soft,
  },
  orderTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  orderIcon: {
    width: 42, height: 42, borderRadius: 14,
    backgroundColor: UI.accentSoft, alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderColor: "#D7EADF",
  },
  orderBuyer: { fontFamily: fonts.semibold, fontSize: 14, color: UI.text },
  orderMeta: { fontFamily: fonts.regular, fontSize: 11, color: UI.muted, marginTop: 2 },
  badge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill },
  badgeText: { fontFamily: fonts.semibold, fontSize: 11 },
  orderBottom: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    paddingTop: 12, borderTopWidth: 1, borderTopColor: "#EDF2EE",
  },
  orderItem: { fontFamily: fonts.regular, fontSize: 12.5, color: UI.sub },
  orderAmount: { fontFamily: fonts.bold, fontSize: 15, color: "#1F6A45" },

  emptyText: {
    textAlign: "center", fontFamily: fonts.regular, fontSize: 13,
    color: UI.muted, marginTop: 12, paddingVertical: 18,
    backgroundColor: UI.card, borderRadius: 16, borderWidth: 1, borderColor: UI.line,
  },
});