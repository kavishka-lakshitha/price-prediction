// FarmerHome.js

import React, { useState, useEffect, useMemo } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  ActivityIndicator,
} from "react-native";
import { S } from "./FarmerHomeStyles";
import { FARMER_URL } from "../config";
import { useLanguage } from "../i18n/LanguageContext";

// ── Fonts ──────────────────────────────────────────────────────────────────────
import {
  useFonts,
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
  Poppins_800ExtraBold,
} from "@expo-google-fonts/poppins";

// ── Icons ──────────────────────────────────────────────────────────────────────
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { MaterialIcons }          from "@expo/vector-icons";
import { Ionicons }               from "@expo/vector-icons";

// ── Freshness Alert Widget ──────────────────────────────────────────────────────
// General shelf-life guideline (days from harvest before quality noticeably drops)
// for common Sri Lankan vegetables. These are typical ranges, not lab-measured —
// used only to nudge farmers to sell aging stock sooner, not a precise science.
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

// ── Static Quick Cards ─────────────────────────────────────────────────────────
const QUICK_CARDS = [
  { key: "addVegetable", label: "Add Vegetable",  icon: "sprout",          lib: "mci", iconColor: "#2e7d32", iconBg: "#e8f5e9", addPlus: true  },
  { key: "priceForecast", label: "Price Forecast", icon: "basket-outline",  lib: "mci", iconColor: "#e65100", iconBg: "#fff3e0", addPlus: false },
  { key: "viewOrders", label: "View Orders",    icon: "receipt-outline", lib: "ion", iconColor: "#1565c0", iconBg: "#e3f2fd", addPlus: false },
  { key: "aiAssistant", label: "AI Assistant",   icon: "chatbubbles-outline", lib: "ion", iconColor: "#2e7d32", iconBg: "#e8f5e9", addPlus: false },
  { key: "sellDecisions", label: "Sell or Wait?", icon: "flash-outline", lib: "ion", iconColor: "#c0392b", iconBg: "#fdecea", addPlus: false },
  { key: "farmerMessages", label: "Messages", icon: "chatbubble-ellipses-outline", lib: "ion", iconColor: "#1565c0", iconBg: "#e3f2fd", addPlus: false },
];

// ── Icon Resolver ──────────────────────────────────────────────────────────────
function Icon({ lib, name, size, color }) {
  if (lib === "mci") return <MaterialCommunityIcons name={name} size={size} color={color} />;
  if (lib === "mi")  return <MaterialIcons          name={name} size={size} color={color} />;
  return                    <Ionicons               name={name} size={size} color={color} />;
}

// ── Status Badge ───────────────────────────────────────────────────────────────
function StatusBadge({ status }) {
  const cfg = {
    pending:   { bg: "#fff8e1", color: "#f59e0b", label: "Pending"   },
    completed: { bg: "#e8f5ee", color: "#1a7a3c", label: "Completed" },
  }[status] || { bg: "#f0f0f0", color: "#666", label: status };
  return (
    <View style={{ backgroundColor: cfg.bg, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 }}>
      <Text style={{ fontSize: 11, fontFamily: "Poppins_600SemiBold", color: cfg.color }}>
        {cfg.label}
      </Text>
    </View>
  );
}

// ── Section Header ─────────────────────────────────────────────────────────────
function SectionHeader({ iconLib, iconName, title, onSeeAll }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={{
          width: 38, height: 38, borderRadius: 11,
          backgroundColor: "#e0ede0", alignItems: "center", justifyContent: "center",
        }}>
          <Icon lib={iconLib} name={iconName} size={20} color="#2e6b28" />
        </View>
        <Text style={{ fontSize: 15, fontFamily: "Poppins_700Bold", color: "#1c3d1a" }}>
          {title}
        </Text>
      </View>
      <TouchableOpacity
        onPress={onSeeAll}
        style={{
          flexDirection: "row", alignItems: "center", gap: 2,
          backgroundColor: "#e0ede0", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20,
        }}
      >
        <Text style={{ fontSize: 12, fontFamily: "Poppins_600SemiBold", color: "#2e6b28" }}>See All</Text>
        <MaterialIcons name="chevron-right" size={14} color="#2e6b28" />
      </TouchableOpacity>
    </View>
  );
}

// ── Main Screen ────────────────────────────────────────────────────────────────
export default function FarmerHome({ navigation, route }) {

  const firstName = route?.params?.firstName || "Farmer";
  const lastName  = route?.params?.lastName  || "";
  const farmName  = route?.params?.farmName  || "My Farm";
  const district  = route?.params?.district  || "";
  const token     = route?.params?.token;

  // ── API-driven state ──────────────────────────────────────────────────────
  const [pricePredictions, setPricePredictions] = useState([]);
  const [recentOrders,     setRecentOrders]     = useState([]);
  const [stats,            setStats]            = useState({ totalSales: 0, revenue: 0, active: 0 });
  const [loading,          setLoading]          = useState(true);
  const [priceAlerts,      setPriceAlerts]      = useState([]); // Price Monitoring Agent
  const [weather,          setWeather]          = useState(null);
  const [myListings,       setMyListings]       = useState([]); // used to compute Freshness Alerts
  const { t, language, toggleLanguage } = useLanguage();
  const freshnessAlerts = useMemo(() => computeFreshnessAlerts(myListings), [myListings]);

  const [fontsLoaded] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
    Poppins_800ExtraBold,
  });

  // ── Fetch data on mount ───────────────────────────────────────────────────
  useEffect(() => {
    async function fetchDashboardData() {
      try {
        const farmerId = route?.params?.id;
        const token    = route?.params?.token;

        const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "ngrok-skip-browser-warning": "true" };

        // NOTE: /orders/farmer and /farmers/:id/stats aren't implemented on the
        // backend yet — that's part of the next feature pass. Using allSettled
        // so the real price-predictions call still works even while those 404.
        const [predRes, ordersRes, statsRes, alertsRes, weatherRes, listingsRes] = await Promise.allSettled([
          fetch(`${FARMER_URL}/api/predictions/all?district=${encodeURIComponent(district)}`, { headers }),
          fetch(`${FARMER_URL}/orders/farmer/${farmerId}?limit=3`, { headers }),
          fetch(`${FARMER_URL}/farmers/${farmerId}/stats`, { headers }),
          fetch(`${FARMER_URL}/api/watchlist/alerts?farmerId=${farmerId}`, { headers }),
          fetch(`${FARMER_URL}/api/weather?district=${encodeURIComponent(district)}`, { headers }),
          fetch(`${FARMER_URL}/api/vegetables?farmer_id=${farmerId}`, { headers }),
        ]);

        if (listingsRes.status === "fulfilled" && listingsRes.value.ok) {
          const listingsData = await listingsRes.value.json();
          if (listingsData.success) setMyListings(listingsData.data);
        }

        if (weatherRes.status === "fulfilled" && weatherRes.value.ok) {
          const weatherData = await weatherRes.value.json();
          if (weatherData.success) setWeather(weatherData.data);
        }

        if (alertsRes.status === "fulfilled" && alertsRes.value.ok) {
          const alertsData = await alertsRes.value.json();
          if (alertsData.success) setPriceAlerts(alertsData.data);
        }

        if (predRes.status === "fulfilled" && predRes.value.ok) {
          const predData = await predRes.value.json();
          if (predData.success) setPricePredictions(predData.data);
        }
        if (ordersRes.status === "fulfilled" && ordersRes.value.ok) {
          const ordersData = await ordersRes.value.json();
          if (ordersData.success) setRecentOrders(ordersData.data);
        }
        if (statsRes.status === "fulfilled" && statsRes.value.ok) {
          const statsData = await statsRes.value.json();
          if (statsData.success) setStats(statsData.data);
        }

      } catch (err) {
        console.error("Dashboard fetch error:", err.message);
        // Keep empty state — user sees zeros instead of crashing
      } finally {
        setLoading(false);
      }
    }
    fetchDashboardData();
  }, []);

  if (!fontsLoaded) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#f7f9f4" }}>
        <ActivityIndicator size="large" color="#3a6b35" />
      </View>
    );
  }

  return (
    <View style={S.root}>
      <StatusBar barStyle="dark-content" backgroundColor="#f7f9f4" />

      {/* ── Header ── */}
      <View style={S.header}>
        <View style={{ flex: 1 }}>
          <Text style={[S.headerGreeting, { fontFamily: "Poppins_500Medium" }]}>{t("hello")}</Text>
          <Text style={[S.headerName, { fontFamily: "Poppins_800ExtraBold" }]}>
            {firstName} {lastName}
          </Text>
          <Text style={[S.headerSub, { fontFamily: "Poppins_400Regular" }]}>
            {farmName}{district ? ` · ${district}` : ""}
          </Text>
        </View>
        <TouchableOpacity
          onPress={toggleLanguage}
          style={{ backgroundColor: "#e0ede0", borderRadius: 14, paddingHorizontal: 10, paddingVertical: 6, marginRight: 8 }}
        >
          <Text style={{ fontSize: 12, fontFamily: "Poppins_700Bold", color: "#2e6b28" }}>
            {language === "en" ? "සිං" : "EN"}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={S.notifBtn}
          onPress={() => navigation?.navigate("FarmerNotifications", { farmerId: route?.params?.id, token })}
        >
          <Ionicons name="notifications-outline" size={22} color="#2e6b28" />
          {priceAlerts.length > 0 && <View style={S.notifDot} />}
        </TouchableOpacity>
      </View>

      {/* ── Main Scroll ── */}
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>

        {/* ── Farm Stats Card ── */}
        <View style={S.farmCardWrapper}>
          <View style={S.farmCard}>
            {loading ? (
              <ActivityIndicator color="#ffffff" style={{ paddingVertical: 20 }} />
            ) : (
              <View style={S.farmCardStatsRow}>
                <View style={S.farmCardStat}>
                  <MaterialCommunityIcons name="trending-up" size={18} color="rgba(255,255,255,0.45)" style={{ marginBottom: 6 }} />
                  <Text style={[S.farmCardStatValue, { fontFamily: "Poppins_800ExtraBold" }]}>
                    {stats.totalSales.toLocaleString()}
                  </Text>
                  <Text style={[S.farmCardStatLabel, { fontFamily: "Poppins_500Medium" }]}>Total Sales</Text>
                </View>

                <View style={S.farmCardStatDivider} />

                <View style={S.farmCardStat}>
                  <MaterialCommunityIcons name="cash-multiple" size={18} color="rgba(255,255,255,0.45)" style={{ marginBottom: 6 }} />
                  <Text style={[S.farmCardStatValue, { fontFamily: "Poppins_800ExtraBold" }]}>
                    {stats.revenue >= 1000000
                      ? `${(stats.revenue / 1000000).toFixed(1)}M`
                      : stats.revenue >= 1000
                      ? `${(stats.revenue / 1000).toFixed(0)}K`
                      : stats.revenue}
                  </Text>
                  <Text style={[S.farmCardStatLabel, { fontFamily: "Poppins_500Medium" }]}>Revenue</Text>
                </View>

                <View style={S.farmCardStatDivider} />

                <View style={S.farmCardStat}>
                  <MaterialCommunityIcons name="shopping-outline" size={18} color="rgba(255,255,255,0.45)" style={{ marginBottom: 6 }} />
                  <Text style={[S.farmCardStatValue, { fontFamily: "Poppins_800ExtraBold" }]}>
                    {stats.active}
                  </Text>
                  <Text style={[S.farmCardStatLabel, { fontFamily: "Poppins_500Medium" }]}>Active</Text>
                </View>
              </View>
            )}
          </View>
        </View>

        {/* ── Today's Weather (real live data) ── */}
        {weather && (
          <View style={{
            marginHorizontal: 16, marginTop: 16, backgroundColor: "#e8f5e9",
            borderRadius: 16, padding: 16, flexDirection: "row", alignItems: "center", gap: 14,
            borderWidth: 1, borderColor: "#c8e6c9",
          }}>
            <MaterialCommunityIcons
              name={
                weather.icon === "rainy" ? "weather-rainy" :
                weather.icon === "sunny" ? "weather-sunny" :
                weather.icon === "cloudy" ? "weather-cloudy" : "weather-partly-cloudy"
              }
              size={36}
              color="#2e7d32"
            />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 15, fontFamily: "Poppins_700Bold", color: "#1a2410" }}>
                {Math.round(weather.temperature)}°C · {Math.round(weather.humidity)}% humidity
              </Text>
              <Text style={{ fontSize: 12, fontFamily: "Poppins_400Regular", color: "#4a6741", marginTop: 3, lineHeight: 17 }}>
                {weather.tip}
              </Text>
            </View>
          </View>
        )}

        {/* ── 4 Quick Action Cards ── */}
        <View style={{ flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 16, paddingTop: 16, gap: 12 }}>
          {QUICK_CARDS.map((card, i) => (
            <TouchableOpacity
              key={i}
              activeOpacity={0.75}
              onPress={() => {
                if (card.key === "addVegetable")  navigation?.navigate("AddVegetable");
                if (card.key === "aiAssistant")   navigation?.navigate("FarmerAIChat", {
                  token, farmerName: firstName, farmerId: route?.params?.id, district,
                });
                if (card.key === "viewOrders")    navigation?.navigate("ViewOrders", { farmerId: route?.params?.id, token, district });
                if (card.key === "priceForecast") navigation?.navigate("MarketPrices", { farmerId: route?.params?.id, token, district });
                if (card.key === "sellDecisions") navigation?.navigate("SellDecisions", {
                  farmerId: route?.params?.id, token, district,
                });
                if (card.key === "farmerMessages") navigation?.navigate("FarmerChatList", {
                  farmerId: route?.params?.id, token,
                });
              }}
              style={{
                width: "47%",
                backgroundColor: "#ffffff",
                borderRadius: 16,
                paddingVertical: 20,
                paddingHorizontal: 12,
                alignItems: "center",
                justifyContent: "center",
                minHeight: 118,
                borderWidth: 1,
                borderColor: "#dce8dc",
                shadowColor: "#2d5a27", shadowOpacity: 0.07,
                shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2,
              }}
            >
              <View style={{ position: "relative", marginBottom: 10 }}>
                <View style={{
                  width: 52, height: 52, borderRadius: 14,
                  backgroundColor: card.iconBg,
                  alignItems: "center", justifyContent: "center",
                }}>
                  <Icon lib={card.lib} name={card.icon} size={26} color={card.iconColor} />
                </View>
                {card.addPlus && (
                  <View style={{
                    position: "absolute", top: -5, right: -5,
                    width: 20, height: 20, borderRadius: 10,
                    backgroundColor: "#2e7d32",
                    alignItems: "center", justifyContent: "center",
                    borderWidth: 2, borderColor: "#ffffff",
                  }}>
                    <MaterialIcons name="add" size={13} color="#ffffff" />
                  </View>
                )}
              </View>
              <Text style={{ fontSize: 13, fontFamily: "Poppins_600SemiBold", color: "#2e5c29", textAlign: "center" }}>
                {t(card.key)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* ── Price Alerts (Price Monitoring Agent) ── */}
        {priceAlerts.length > 0 && (
          <View style={{ paddingHorizontal: 16, paddingTop: 20, gap: 8 }}>
            <Text style={{ fontSize: 13, fontFamily: "Poppins_700Bold", color: "#b07d00" }}>
              🔔 Price Alerts
            </Text>
            {priceAlerts.map((a, i) => (
              <View key={i} style={{
                flexDirection: "row", alignItems: "center", gap: 10,
                backgroundColor: "#fff8e1", borderRadius: 12, padding: 12,
                borderWidth: 1, borderColor: "#f0d080",
              }}>
                <MaterialCommunityIcons
                  name={a.trend === "up" ? "trending-up" : "trending-down"}
                  size={20}
                  color={a.trend === "up" ? "#2e7d32" : "#c0392b"}
                />
                <Text style={{ flex: 1, fontSize: 12, fontFamily: "Poppins_500Medium", color: "#7a5c00" }}>
                  {a.message}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* ── Freshness Alerts (real harvest_date + shelf-life guideline) ── */}
        {freshnessAlerts.length > 0 && (
          <View style={{ paddingHorizontal: 16, paddingTop: 20, gap: 8 }}>
            <Text style={{ fontSize: 13, fontFamily: "Poppins_700Bold", color: "#c0392b" }}>
              🥬 Freshness Alerts
            </Text>
            {freshnessAlerts.map((f, i) => {
              const critical = f.level === "critical";
              return (
                <View key={i} style={{
                  flexDirection: "row", alignItems: "center", gap: 10,
                  backgroundColor: critical ? "#fdecea" : "#fff8e1",
                  borderRadius: 12, padding: 12,
                  borderWidth: 1, borderColor: critical ? "#f5c6c2" : "#f0d080",
                }}>
                  <MaterialCommunityIcons
                    name={critical ? "alert-circle" : "clock-alert-outline"}
                    size={20}
                    color={critical ? "#c0392b" : "#b07d00"}
                  />
                  <Text style={{ flex: 1, fontSize: 12, fontFamily: "Poppins_500Medium", color: critical ? "#8c2a20" : "#7a5c00" }}>
                    {f.name} — {f.age} day(s) since harvest ({f.shelfLife} day guideline).{" "}
                    {critical ? "Past typical freshness — sell or discount now." : "Getting old — consider selling soon."}
                  </Text>
                </View>
              );
            })}
            <TouchableOpacity
              style={{
                flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
                backgroundColor: "#1c3d1a", borderRadius: 12, paddingVertical: 12, marginTop: 4,
              }}
              onPress={() => navigation?.navigate("FarmerAIChat", {
                token, farmerName: firstName, farmerId: route?.params?.id, district,
                runFreshnessAgent: true,
              })}
            >
              <Text style={{ fontSize: 13 }}>🤖</Text>
              <Text style={{ fontSize: 13, fontFamily: "Poppins_700Bold", color: "#fff" }}>
                Get AI Action Plan
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ── Government Subsidy Quick-Ask ── */}
        <TouchableOpacity
          style={{
            flexDirection: "row", alignItems: "center", gap: 10,
            marginHorizontal: 16, marginTop: 16, padding: 14,
            backgroundColor: "#e3f2fd", borderRadius: 14,
            borderWidth: 1, borderColor: "#bbdefb",
          }}
          onPress={() => navigation?.navigate("FarmerAIChat", {
            token, farmerName: firstName, farmerId: route?.params?.id, district,
            initialQuery: `What government subsidies or agricultural support programs are available for farmers in ${district || "Sri Lanka"}?`,
          })}
        >
          <MaterialCommunityIcons name="bank-outline" size={22} color="#1565c0" />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 13, fontFamily: "Poppins_700Bold", color: "#0d47a1" }}>
              Ask about government subsidies
            </Text>
            <Text style={{ fontSize: 11, fontFamily: "Poppins_400Regular", color: "#1565c0", marginTop: 1 }}>
              AI Assistant will check what's available for {district || "your area"}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#1565c0" />
        </TouchableOpacity>

        {/* ── Price Predictions ── */}
        <View style={{ paddingTop: 28 }}>
          <View style={{ paddingHorizontal: 16 }}>
            <SectionHeader
              iconLib="mci"
              iconName="chart-line"
              title="Price Predictions"
              onSeeAll={() => navigation?.navigate("MarketPrices", { farmerId: route?.params?.id, token, district })}
            />
          </View>

          {loading ? (
            <ActivityIndicator color="#3a6b35" style={{ marginTop: 20 }} />
          ) : pricePredictions.length === 0 ? (
            <Text style={{ textAlign: "center", color: "#7a9e76", fontFamily: "Poppins_400Regular", fontSize: 13, marginTop: 12 }}>
              No price data available
            </Text>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingBottom: 4 }}
            >
              {pricePredictions.map((item, i) => (
                <View key={i} style={{
                  width: 152, backgroundColor: "#ffffff", borderRadius: 16,
                  padding: 14, borderWidth: 1, borderColor: "#e8f0e8",
                  shadowColor: "#2d5a27", shadowOpacity: 0.07,
                  shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 2,
                }}>
                  <View style={{
                    width: 46, height: 46, borderRadius: 13,
                    backgroundColor: item.iconBg || "#f1f8e9",
                    alignItems: "center", justifyContent: "center", marginBottom: 10,
                  }}>
                    <Icon lib={item.lib || "mci"} name={item.icon || "leaf"} size={24} color={item.iconColor || "#388e3c"} />
                  </View>

                  <Text style={{ fontSize: 14, fontFamily: "Poppins_700Bold", color: "#1c3d1a", marginBottom: 1 }}>
                    {item.name}
                  </Text>
                  <Text style={{ fontSize: 10, fontFamily: "Poppins_400Regular", color: "#7a9e76", marginBottom: 10 }}>
                    {item.market}
                  </Text>

                  <View style={{ height: 1, backgroundColor: "#f0f5f0", marginBottom: 10 }} />

                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                    <Text style={{ fontSize: 10, fontFamily: "Poppins_400Regular", color: "#9ab59a" }}>Current</Text>
                    <Text style={{ fontSize: 12, fontFamily: "Poppins_600SemiBold", color: "#2e5c29" }}>
                      Rs. {item.current}
                    </Text>
                  </View>

                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                    <Text style={{ fontSize: 10, fontFamily: "Poppins_400Regular", color: "#9ab59a" }}>Predicted</Text>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
                      <MaterialCommunityIcons
                        name={item.trend === "up" ? "trending-up" : "trending-down"}
                        size={14}
                        color={item.trend === "up" ? "#2e7d32" : "#c62828"}
                      />
                      <Text style={{ fontSize: 12, fontFamily: "Poppins_700Bold", color: item.trend === "up" ? "#2e7d32" : "#c62828" }}>
                        Rs. {item.predicted}
                      </Text>
                    </View>
                  </View>
                </View>
              ))}
            </ScrollView>
          )}
        </View>

        {/* ── Recent Orders ── */}
        <View style={{ paddingHorizontal: 16, paddingTop: 28 }}>
          <SectionHeader
            iconLib="mci"
            iconName="receipt-outline"
            title="Recent Orders"
            onSeeAll={() => navigation?.navigate("ViewOrders", { farmerId: route?.params?.id, token, district })}
          />

          {loading ? (
            <ActivityIndicator color="#3a6b35" style={{ marginTop: 12 }} />
          ) : recentOrders.length === 0 ? (
            <Text style={{ textAlign: "center", color: "#7a9e76", fontFamily: "Poppins_400Regular", fontSize: 13, marginTop: 12 }}>
              No orders yet
            </Text>
          ) : (
            recentOrders.map((o, i) => (
              <View key={i} style={{
                backgroundColor: "#ffffff", borderRadius: 14,
                paddingVertical: 14, paddingHorizontal: 14, marginBottom: 10,
                borderWidth: 1, borderColor: "#e8f0e8",
                shadowColor: "#2d5a27", shadowOpacity: 0.05,
                shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 1,
              }}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: "#f0f5f0", alignItems: "center", justifyContent: "center" }}>
                      <MaterialCommunityIcons name="store-outline" size={20} color="#3a6b35" />
                    </View>
                    <View>
                      <Text style={{ fontSize: 13, fontFamily: "Poppins_600SemiBold", color: "#1c3d1a" }}>{o.buyer}</Text>
                      <Text style={{ fontSize: 11, fontFamily: "Poppins_400Regular", color: "#7a9e76" }}>{o.id} · {o.date}</Text>
                    </View>
                  </View>
                  <StatusBadge status={o.status} />
                </View>

                <View style={{
                  flexDirection: "row", justifyContent: "space-between", alignItems: "center",
                  marginTop: 6, paddingTop: 10, borderTopWidth: 1, borderTopColor: "#f0f5f0",
                }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <MaterialCommunityIcons name="package-variant-closed" size={14} color="#7a9e76" />
                    <Text style={{ fontSize: 12, fontFamily: "Poppins_400Regular", color: "#5a7a58" }}>{o.item}</Text>
                  </View>
                  <Text style={{ fontSize: 14, fontFamily: "Poppins_700Bold", color: "#2e5c29" }}>{o.amount}</Text>
                </View>
              </View>
            ))
          )}
        </View>

      </ScrollView>
    </View>
  );
}