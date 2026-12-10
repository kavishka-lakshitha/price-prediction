// Pages/Farmer/TransportRequests.js — the farmer's transport bookings.
// Requested → (driver taps Accept on the trip link, or agrees on the phone) Confirmed → Completed, or Cancelled.
// Confirming a booking for a buyer's order tells the buyer which vehicle is coming.
import React, { useCallback, useState } from "react";
import { View, ScrollView, TouchableOpacity, StyleSheet, StatusBar, RefreshControl, ActivityIndicator } from "react-native";
import { Text } from "../../i18n/autoTranslate"; // shows the text in Sinhala when Sinhala is selected
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { colors, spacing, radius, fonts, shadow } from "../../theme";
import { useSession } from "../../context/AuthContext";
import { useFeedback, ErrorState } from "../../components/feedback";
import { farmerApi } from "../../services/api";
import { formatRs } from "../../utils/validation";
import { TRANSPORT_STATUS, VEHICLE_ICON, callDriver, whatsappDriver, openRoute, prettyDay, driverLinkMessage } from "../../utils/transport";

const TABS = ["Active", "Completed", "Cancelled"];

export default function TransportRequests({ navigation, route }) {
  const session = useSession(route);
  const { toast, confirm } = useFeedback();
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState("Active");
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    setError(null);
    try {
      const r = await farmerApi.get("/api/transport/requests", { token: session.token });
      setItems(r.data || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setRefreshing(false);
    }
  }, [session.token]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function setStatus(item, status) {
    const texts = {
      Confirmed: { title: "Driver agreed?", message: `Mark this trip as confirmed with ${item.driver.name}?${item.orderId ? " The buyer will be told which vehicle is coming." : ""}`, confirmLabel: "Yes, confirmed", icon: "checkmark-circle-outline" },
      Completed: { title: "Trip finished?", message: "Mark this trip as completed (load delivered)?", confirmLabel: "Mark completed", icon: "flag-outline" },
      Cancelled: { title: "Cancel this booking?", message: "Let the driver know you no longer need the vehicle.", confirmLabel: "Cancel booking", destructive: true, icon: "close-circle-outline" },
    }[status];
    if (!(await confirm(texts))) return;
    setBusyId(item.id);
    try {
      const r = await farmerApi.patch(`/api/transport/requests/${item.id}/status`, { status }, { token: session.token });
      setItems((list) => list.map((x) => (x.id === item.id ? r.data : x)));
      toast(status === "Confirmed" ? "Trip confirmed." : status === "Completed" ? "Trip completed." : "Booking cancelled.", "success");
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusyId(null);
    }
  }

  const shown = (items || []).filter((x) =>
    tab === "Active" ? ["Requested", "Confirmed"].includes(x.status) : x.status === tab);
  const count = (t) => (items || []).filter((x) => (t === "Active" ? ["Requested", "Confirmed"].includes(x.status) : x.status === t)).length;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar barStyle="dark-content" />
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.iconBtn} accessibilityLabel="Back">
          <Ionicons name="arrow-back" size={20} color={colors.textStrong} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>My Transport</Text>
          <Text style={s.subtitle}>Your lorry & truck bookings</Text>
        </View>
        <TouchableOpacity onPress={() => navigation.navigate("FindTransport", { farmerId: session.farmerId, token: session.token, district: session.district })}
          style={[s.iconBtn, { backgroundColor: colors.green600 }]} accessibilityLabel="Find a vehicle">
          <Ionicons name="add" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      <View style={s.tabs}>
        {TABS.map((t) => (
          <TouchableOpacity key={t} onPress={() => setTab(t)} style={[s.tab, tab === t && s.tabOn]} activeOpacity={0.8}>
            <Text style={[s.tabText, tab === t && s.tabTextOn]}>{t} ({count(t)})</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingTop: spacing.sm, paddingBottom: 60 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.green600} />}>
        {error ? <ErrorState message={error} onRetry={() => load()} /> : items === null ? (
          <ActivityIndicator color={colors.green600} style={{ marginTop: 40 }} />
        ) : shown.length === 0 ? (
          <View style={s.empty}>
            <MaterialCommunityIcons name="truck-outline" size={42} color={colors.textMuted} />
            <Text style={s.emptyTitle}>{tab === "Active" ? "No active bookings" : `No ${tab.toLowerCase()} trips`}</Text>
            {tab === "Active" ? (
              <TouchableOpacity style={s.findBtn} onPress={() => navigation.navigate("FindTransport", { farmerId: session.farmerId, token: session.token, district: session.district })}>
                <MaterialCommunityIcons name="truck-fast-outline" size={18} color="#fff" />
                <Text style={s.findText}>Find a vehicle</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : shown.map((x) => (
          <BookingCard key={x.id} x={x} busy={busyId === x.id} onStatus={(st) => setStatus(x, st)} />
        ))}
      </ScrollView>
    </View>
  );
}

function BookingCard({ x, busy, onStatus }) {
  const st = TRANSPORT_STATUS[x.status] || TRANSPORT_STATUS.Requested;
  const from = `${x.pickupAddress}`;
  const to = `${x.dropAddress}`;
  const hello = `Hello ${x.driver.name.split(" ")[0]}, about the FreshLanka pickup on ${prettyDay(x.pickupDate)}: ${x.loadKg} kg from ${x.pickupDistrict} to ${x.dropDistrict}.`;
  const waitingForDriver = x.status === "Requested" && !!x.driverLink;
  const sendText = waitingForDriver ? driverLinkMessage(hello, x.driverLink) : hello;
  return (
    <View style={s.card} testID={`booking-${x.id}`}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: spacing.sm }}>
        <View style={[s.status, { backgroundColor: st.bg }]}>
          <MaterialCommunityIcons name={st.icon} size={14} color={st.color} />
          <Text style={[s.statusText, { color: st.color }]}>{st.label}</Text>
        </View>
        <Text style={s.date}>Pickup {prettyDay(x.pickupDate)}</Text>
      </View>

      {/* Route */}
      <View style={{ flexDirection: "row", gap: spacing.sm }}>
        <View style={{ alignItems: "center", paddingTop: 4 }}>
          <View style={[s.dot, { backgroundColor: colors.green600 }]} />
          <View style={s.line} />
          <View style={[s.dot, { backgroundColor: colors.danger }]} />
        </View>
        <View style={{ flex: 1, gap: 10 }}>
          <View>
            <Text style={s.place} numberOfLines={2}>{from}</Text>
            <Text style={s.placeSub}>{x.pickupDistrict}</Text>
          </View>
          <View>
            <Text style={s.place} numberOfLines={2}>{to}</Text>
            <Text style={s.placeSub}>{x.dropDistrict}{x.buyerName ? ` · for ${x.buyerName} (order #${x.orderId})` : ""}</Text>
          </View>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          {x.estCost ? <Text style={s.cost}>{formatRs(x.estCost)}</Text> : null}
          {x.estDistanceKm ? <Text style={s.placeSub}>~{Math.round(x.estDistanceKm)} km</Text> : null}
          <Text style={s.placeSub}>{x.loadKg} kg{x.produce ? ` ${x.produce}` : ""}</Text>
        </View>
      </View>

      {/* Driver */}
      <View style={s.driverRow}>
        <View style={s.vehicleIcon}>
          <MaterialCommunityIcons name={VEHICLE_ICON[x.driver.vehicleType] || "truck"} size={22} color={colors.green700} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.driver}>{x.driver.name}</Text>
          <Text style={s.placeSub}>{x.driver.vehicleType}{x.driver.vehicleNumber ? ` · ${x.driver.vehicleNumber}` : ""} · {x.driver.mobile}</Text>
        </View>
        <TouchableOpacity onPress={() => callDriver(x.driver.mobile)} style={s.roundBtn} accessibilityLabel="Call driver">
          <Ionicons name="call" size={17} color={colors.green700} />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => whatsappDriver(x.driver.mobile, sendText)}
          style={[s.roundBtn, { backgroundColor: "#E7F8EE" }]} accessibilityLabel="WhatsApp driver">
          <MaterialCommunityIcons name="whatsapp" size={19} color="#128C7E" />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => openRoute(`${from}, ${x.pickupDistrict}`, `${to}, ${x.dropDistrict}`)} style={[s.roundBtn, { backgroundColor: colors.infoBg }]} accessibilityLabel="Open route in Google Maps">
          <MaterialCommunityIcons name="map-marker-path" size={19} color={colors.info} />
        </TouchableOpacity>
      </View>

      {x.note ? <Text style={s.note}>“{x.note}”</Text> : null}

      {/* Driver confirmation link: the driver answers in a browser, this card updates on refresh */}
      {waitingForDriver ? (
        <TouchableOpacity onPress={() => whatsappDriver(x.driver.mobile, sendText)} style={s.linkBtn} activeOpacity={0.85} testID={`send-link-${x.id}`}>
          <MaterialCommunityIcons name="link-variant" size={17} color="#128C7E" />
          <Text style={s.linkText}>Waiting for the driver · send the Accept link on WhatsApp</Text>
        </TouchableOpacity>
      ) : null}
      {x.driverResponse ? (
        <Text style={[s.linkNote, { color: x.driverResponse === "Accepted" ? colors.green700 : colors.danger }]}>
          {x.driverResponse === "Accepted" ? "✔ Driver accepted from the trip link" : "✖ Driver declined from the trip link"}
        </Text>
      ) : null}

      {/* Actions */}
      {x.status === "Requested" || x.status === "Confirmed" ? (
        <View style={s.actions}>
          <TouchableOpacity disabled={busy} onPress={() => onStatus("Cancelled")} style={s.cancelBtn}>
            <Text style={s.cancelText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity disabled={busy} onPress={() => onStatus(x.status === "Requested" ? "Confirmed" : "Completed")} style={s.mainBtn}>
            {busy ? <ActivityIndicator color="#fff" /> : (
              <>
                <MaterialCommunityIcons name={x.status === "Requested" ? "check-circle-outline" : "flag-checkered"} size={17} color="#fff" />
                <Text style={s.mainText}>{x.status === "Requested" ? "Driver agreed" : "Mark completed"}</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: 52, paddingBottom: spacing.sm },
  iconBtn: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center", ...shadow.soft },
  title: { fontFamily: fonts.bold, fontSize: 20, color: colors.textDark },
  subtitle: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted },
  tabs: { flexDirection: "row", gap: 8, paddingHorizontal: spacing.lg, paddingBottom: spacing.xs },
  tab: { flex: 1, alignItems: "center", paddingVertical: 9, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  tabOn: { backgroundColor: colors.green600, borderColor: colors.green600 },
  tabText: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.textMid },
  tabTextOn: { color: "#fff" },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.sm, ...shadow.soft },
  status: { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 12, paddingHorizontal: 9, paddingVertical: 4 },
  statusText: { fontFamily: fonts.bold, fontSize: 11.5 },
  date: { fontFamily: fonts.semibold, fontSize: 12, color: colors.textSub },
  dot: { width: 10, height: 10, borderRadius: 5 },
  line: { width: 2, flex: 1, minHeight: 18, backgroundColor: colors.border, marginVertical: 3 },
  place: { fontFamily: fonts.semibold, fontSize: 13.5, color: colors.textDark },
  placeSub: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.textMuted },
  cost: { fontFamily: fonts.extrabold, fontSize: 15, color: colors.green700 },
  driverRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider },
  vehicleIcon: { width: 42, height: 42, borderRadius: radius.sm, backgroundColor: colors.green100, alignItems: "center", justifyContent: "center" },
  driver: { fontFamily: fonts.bold, fontSize: 13.5, color: colors.textDark },
  roundBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.green100, alignItems: "center", justifyContent: "center" },
  linkBtn: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: spacing.sm, paddingVertical: 9, paddingHorizontal: 12, borderRadius: radius.md, backgroundColor: "#E7F8EE" },
  linkText: { flex: 1, fontFamily: fonts.semibold, fontSize: 12.5, color: "#0B6E4F" },
  linkNote: { fontFamily: fonts.semibold, fontSize: 12.5, marginTop: spacing.xs },
  note: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.textSub, fontStyle: "italic", marginTop: spacing.xs },
  actions: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm },
  cancelBtn: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 12, borderRadius: radius.md, backgroundColor: colors.dangerBg },
  cancelText: { fontFamily: fonts.bold, fontSize: 13.5, color: colors.danger },
  mainBtn: { flex: 2, flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center", paddingVertical: 12, borderRadius: radius.md, backgroundColor: colors.green600 },
  mainText: { fontFamily: fonts.bold, fontSize: 13.5, color: "#fff" },
  empty: { alignItems: "center", padding: spacing.xl, gap: 8 },
  emptyTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.textDark },
  findBtn: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.green600, borderRadius: 22, paddingHorizontal: 18, paddingVertical: 11, marginTop: 6 },
  findText: { color: "#fff", fontFamily: fonts.bold, fontSize: 14 },
});
