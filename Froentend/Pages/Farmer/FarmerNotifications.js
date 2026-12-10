// Pages/Farmer/FarmerNotifications.js
// Two kinds of notifications in one place:
//   • Orders & payments — stored in the notifications table (new order, cancelled, paid)
//   • Price alerts      — worked out live from the farmer's watchlist + price forecast
import React, { useCallback, useState } from "react";
import { View, ScrollView, TouchableOpacity, StatusBar, StyleSheet, RefreshControl } from "react-native";
import { Text } from "../../i18n/autoTranslate"; // shows the text in Sinhala when Sinhala is selected
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { colors, spacing, radius, fonts, shadow } from "../../theme";
import { useSession } from "../../context/AuthContext";
import { useLanguage } from "../../i18n/LanguageContext";
import { farmerApi } from "../../services/api";
import { ErrorState } from "../../components/feedback";
import { Loader } from "../../components/ui";

const ICONS = {
  order: { icon: "package-variant", color: colors.info, bg: colors.infoBg },
  payment: { icon: "credit-card-check-outline", color: colors.green700, bg: colors.green100 },
  default: { icon: "bell-outline", color: colors.amberText, bg: colors.amberBg },
};
const timeAgo = (d) => {
  const m = Math.floor((Date.now() - new Date(d)) / 60000);
  if (m < 1) return "Just now"; if (m < 60) return `${m}m ago`; if (m < 1440) return `${Math.floor(m / 60)}h ago`;
  return `${Math.floor(m / 1440)}d ago`;
};

export default function FarmerNotifications({ navigation, route }) {
  const session = useSession(route);
  const { t } = useLanguage();
  const [notes, setNotes] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [n, a] = await Promise.all([
        farmerApi.get("/api/notifications", { token: session.token }),
        farmerApi.get("/api/watchlist/alerts", { token: session.token }).catch(() => ({ data: [] })),
      ]);
      setNotes(n.data || []);
      setAlerts(a.data || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [session.token]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function markAll() {
    try { await farmerApi.patch("/api/notifications/read-all", undefined, { token: session.token }); setNotes((x) => x.map((n) => ({ ...n, is_read: true }))); } catch {}
  }
  async function open(n) {
    if (!n.is_read) farmerApi.patch(`/api/notifications/${n.id}/read`, undefined, { token: session.token }).catch(() => {});
    setNotes((x) => x.map((y) => (y.id === n.id ? { ...y, is_read: true } : y)));
    if (n.order_id) navigation.navigate("ViewOrders", { farmerId: session.farmerId, token: session.token, district: session.district });
  }

  const unread = notes.filter((n) => !n.is_read).length;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar barStyle="dark-content" />
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.iconBtn} accessibilityLabel="Back"><Ionicons name="arrow-back" size={20} color={colors.textStrong} /></TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>Notifications</Text>
          <Text style={s.subtitle}>{unread ? `${unread} unread` : "You're all caught up"}</Text>
        </View>
        {unread ? <TouchableOpacity onPress={markAll}><Text style={s.markAll}>Mark all read</Text></TouchableOpacity> : null}
      </View>

      {loading ? <Loader label="Loading…" /> : error ? <ErrorState message={error} onRetry={() => { setLoading(true); load(); }} /> : (
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingTop: spacing.xs, paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.green600} />}>
          <Text style={s.section}>ORDERS & PAYMENTS</Text>
          {notes.length === 0 ? <Text style={s.none}>No order notifications yet. You'll be told here when a buyer orders.</Text> : notes.map((n) => {
            const cfg = ICONS[n.type] || ICONS.default;
            return (
              <TouchableOpacity key={n.id} activeOpacity={0.85} onPress={() => open(n)} style={[s.card, !n.is_read && s.unread]}>
                <View style={[s.icon, { backgroundColor: cfg.bg }]}><MaterialCommunityIcons name={cfg.icon} size={20} color={cfg.color} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={s.cardTitle}>{n.title}</Text>
                  <Text style={s.cardMsg}>{n.message}</Text>
                  <Text style={s.time}>{timeAgo(n.created_at)}</Text>
                </View>
                {!n.is_read ? <View style={s.dot} /> : null}
              </TouchableOpacity>
            );
          })}

          <Text style={[s.section, { marginTop: spacing.lg }]}>{(t("priceAlerts") || "Price alerts").toUpperCase()}</Text>
          {alerts.length === 0 ? (
            <Text style={s.none}>No price alerts. Star a vegetable in Market Prices to be told when its price is forecast to move by 5% or more.</Text>
          ) : alerts.map((a, i) => {
            const up = a.trend === "up";
            return (
              <View key={i} style={s.card}>
                <View style={[s.icon, { backgroundColor: up ? colors.green100 : colors.dangerBg }]}>
                  <MaterialCommunityIcons name={up ? "trending-up" : "trending-down"} size={20} color={up ? colors.green700 : colors.danger} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.cardTitle}>{a.vegetable} · {a.district}</Text>
                  <Text style={s.cardMsg}>{a.message}</Text>
                </View>
              </View>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: 52, paddingBottom: spacing.sm },
  iconBtn: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center", ...shadow.soft },
  title: { fontFamily: fonts.bold, fontSize: 20, color: colors.textDark },
  subtitle: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.textSub },
  markAll: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.green700 },
  section: { fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 1, color: colors.textMuted, marginBottom: spacing.xs },
  none: { fontFamily: fonts.regular, fontSize: 13, color: colors.textSub, lineHeight: 19, backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md },
  card: { flexDirection: "row", gap: spacing.sm, alignItems: "flex-start", backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.xs, borderWidth: 1, borderColor: "transparent", ...shadow.soft },
  unread: { borderColor: colors.green300, backgroundColor: "#FBFFF8" },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  cardTitle: { fontFamily: fonts.bold, fontSize: 13.5, color: colors.textDark },
  cardMsg: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.textSub, lineHeight: 18, marginTop: 2 },
  time: { fontFamily: fonts.regular, fontSize: 11, color: colors.textMuted, marginTop: 4 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.green600, marginTop: 4 },
});
