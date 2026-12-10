// Pages/Farmer/FindTransport.js — find a lorry / truck / three-wheeler near the farm,
// call or WhatsApp the driver, and book a pickup to a delivery location.
// Opened from Farmer Home ("Find Transport") or from a buyer order ("Arrange Transport"),
// in which case route.params.order fills in the load, buyer address and district.
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { View, ScrollView, TouchableOpacity, StyleSheet, StatusBar, Modal, KeyboardAvoidingView, Platform, ActivityIndicator, RefreshControl } from "react-native";
import { Text, TextInput } from "../../i18n/autoTranslate"; // shows the text in Sinhala when Sinhala is selected
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { colors, spacing, radius, fonts, shadow } from "../../theme";
import { useSession } from "../../context/AuthContext";
import { useFeedback, FormField, SelectField, ErrorState } from "../../components/feedback";
import { farmerApi } from "../../services/api";
import { DISTRICTS, formatRs } from "../../utils/validation";
import {
  VEHICLE_TYPES, VEHICLE_ICON, callDriver, whatsappDriver, bookingMessage, isoDay, prettyDay, openRoute,
  driverLinkMessage, openRideApp,
} from "../../utils/transport";

const FILTERS = ["All", ...VEHICLE_TYPES];
const DAY_CHOICES = [0, 1, 2, 3].map((n) => ({ iso: isoDay(n), label: n === 0 ? "Today" : n === 1 ? "Tomorrow" : prettyDay(isoDay(n)) }));

export default function FindTransport({ navigation, route }) {
  const session = useSession(route);
  const order = route?.params?.order || null; // { orderId, produce, loadKg, dropAddress, dropDistrict, buyerName }
  const { toast, confirm } = useFeedback();
  const farmDistrict = session.district || session.user?.district || "";
  const farmName = session.user?.farm_name || route?.params?.farmName || "";

  const [pickupDistrict, setPickupDistrict] = useState(farmDistrict);
  const [dropDistrict, setDropDistrict] = useState(order?.dropDistrict && DISTRICTS.includes(order.dropDistrict) ? order.dropDistrict : "");
  const [loadKg, setLoadKg] = useState(order?.loadKg ? String(order.loadKg) : "");
  const [vehicle, setVehicle] = useState("All");
  const [coldOnly, setColdOnly] = useState(false);
  const [list, setList] = useState(null);
  const [meta, setMeta] = useState(null); // { tripKm, distanceSource: "osrm" | "estimate" }
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [booking, setBooking] = useState(null); // provider being booked

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    setError(null);
    try {
      const q = new URLSearchParams();
      if (pickupDistrict) q.set("pickupDistrict", pickupDistrict);
      if (dropDistrict) q.set("dropDistrict", dropDistrict);
      const kg = Number(loadKg);
      if (loadKg && kg > 0) q.set("loadKg", String(kg));
      if (vehicle !== "All") q.set("vehicleType", vehicle);
      if (coldOnly) q.set("refrigerated", "true");
      const r = await farmerApi.get(`/api/transport/providers?${q}`, { token: session.token });
      setList(r.data || []);
      setMeta(r.meta || null);
    } catch (e) {
      setError(e.message);
    } finally {
      setRefreshing(false);
    }
  }, [pickupDistrict, dropDistrict, loadKg, vehicle, coldOnly, session.token]);

  // reload when filters change (small delay while the load is being typed)
  useEffect(() => {
    const id = setTimeout(() => load(), 350);
    return () => clearTimeout(id);
  }, [load]);

  const nearbyCount = useMemo(() => (list || []).filter((p) => p.nearby).length, [list]);

  const ask = (p) => whatsappDriver(p.mobile, bookingMessage({
    driverName: p.driverName.split(" ")[0], produce: order?.produce, loadKg: loadKg || order?.loadKg,
    pickup: farmName ? `${farmName}, ${pickupDistrict}` : pickupDistrict, drop: order?.dropAddress || dropDistrict || "the market",
  }));

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar barStyle="dark-content" />
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.iconBtn} accessibilityLabel="Back">
          <Ionicons name="arrow-back" size={20} color={colors.textStrong} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>Find Transport</Text>
          <Text style={s.subtitle}>Lorries & trucks near your farm</Text>
        </View>
        <TouchableOpacity onPress={() => navigation.navigate("TransportRequests", { farmerId: session.farmerId, token: session.token })}
          style={[s.iconBtn, { width: undefined, paddingHorizontal: 12, flexDirection: "row", gap: 6 }]} accessibilityLabel="My transport bookings">
          <MaterialCommunityIcons name="clipboard-list-outline" size={18} color={colors.green700} />
          <Text style={s.myBtnText} numberOfLines={1}>Bookings</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, paddingTop: spacing.xs, paddingBottom: 60 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.green600} />}
      >
        {order ? (
          <View style={s.orderBanner}>
            <MaterialCommunityIcons name="package-variant-closed" size={20} color={colors.info} />
            <Text style={s.orderBannerText}>
              For order #{order.orderId}: {order.loadKg} kg {order.produce} to {order.buyerName || "the buyer"}
              {order.dropAddress ? ` — ${order.dropAddress}` : ""}
            </Text>
          </View>
        ) : null}

        {/* ── Trip details ── */}
        <View style={s.card}>
          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            <SelectField style={{ flex: 1, marginBottom: spacing.sm }} label="From (farm)" value={pickupDistrict}
              options={DISTRICTS} onChange={setPickupDistrict} searchable testID="transport-from" />
            <SelectField style={{ flex: 1, marginBottom: spacing.sm }} label="To (delivery)" value={dropDistrict}
              placeholder="Any" options={DISTRICTS} onChange={setDropDistrict} searchable testID="transport-to" />
          </View>
          <View style={{ flexDirection: "row", alignItems: "flex-end", gap: spacing.sm }}>
            <FormField style={{ flex: 1, marginBottom: 0 }} label="Load (kg)" value={loadKg} placeholder="e.g. 500"
              onChangeText={(v) => setLoadKg(v.replace(/[^\d.]/g, "").slice(0, 7))} keyboardType="decimal-pad" testID="transport-load" />
            <TouchableOpacity onPress={() => setColdOnly((v) => !v)} activeOpacity={0.8}
              style={[s.coldToggle, coldOnly && s.coldToggleOn]} accessibilityRole="switch" accessibilityState={{ checked: coldOnly }}>
              <MaterialCommunityIcons name="snowflake" size={16} color={coldOnly ? "#fff" : colors.info} />
              <Text style={[s.coldText, coldOnly && { color: "#fff" }]}>Cold</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ── Vehicle type chips ── */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: spacing.sm }}>
          {FILTERS.map((f) => (
            <TouchableOpacity key={f} onPress={() => setVehicle(f)} activeOpacity={0.8} style={[s.chip, vehicle === f && s.chipOn]}>
              {f !== "All" ? <MaterialCommunityIcons name={VEHICLE_ICON[f]} size={15} color={vehicle === f ? "#fff" : colors.textMid} /> : null}
              <Text style={[s.chipText, vehicle === f && { color: "#fff" }]}>{f}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* ── Route: real road distance (OpenStreetMap) + open in Google Maps ── */}
        {dropDistrict && meta?.tripKm ? (
          <TouchableOpacity style={s.routeBar} activeOpacity={0.85} onPress={() => openRoute(pickupDistrict, dropDistrict)}
            accessibilityLabel="Open the route in Google Maps" testID="transport-route">
            <MaterialCommunityIcons name="map-marker-distance" size={20} color={colors.green700} />
            <View style={{ flex: 1 }}>
              <Text style={s.routeTitle}>{pickupDistrict} → {dropDistrict} · {Math.round(meta.tripKm)} km</Text>
              <Text style={s.routeSub}>
                {meta.distanceSource === "osrm" ? "Road distance from OpenStreetMap" : "Estimated distance (offline)"} · tap for the map
              </Text>
            </View>
            <MaterialCommunityIcons name="google-maps" size={22} color={colors.green700} />
          </TouchableOpacity>
        ) : null}

        {/* ── Results ── */}
        {error ? <ErrorState message={error} onRetry={() => load()} /> : list === null ? (
          <ActivityIndicator color={colors.green600} style={{ marginTop: 40 }} />
        ) : list.length === 0 ? (
          <View style={s.empty}>
            <MaterialCommunityIcons name="truck-remove-outline" size={40} color={colors.textMuted} />
            <Text style={s.emptyTitle}>No vehicles match</Text>
            <Text style={s.emptyText}>Try a smaller load, another vehicle type, or turn off “Cold”.</Text>
          </View>
        ) : (
          <>
            <Text style={s.resultsHead}>
              {list.length} vehicle{list.length === 1 ? "" : "s"}{nearbyCount ? ` · ${nearbyCount} near ${pickupDistrict}` : ""}
              {dropDistrict ? `  ·  prices to ${dropDistrict}` : "  ·  choose “To” for a price"}
            </Text>
            {list.map((p) => (
              <ProviderCard key={p.id} p={p} onCall={() => callDriver(p.mobile)} onWhatsApp={() => ask(p)} onBook={() => setBooking(p)} />
            ))}
          </>
        )}

        {/* ── Or book on a ride app (PickMe Truck / Uber) ── */}
        {!error && meta?.rideApps?.length ? (
          <View style={s.rideBox} testID="ride-apps">
            <Text style={s.rideTitle}>Or book on a ride app</Text>
            <View style={{ flexDirection: "row", gap: spacing.sm }}>
              {meta.rideApps.map((a) => (
                <TouchableOpacity key={a.id} onPress={() => openRideApp(a.url).catch(() => toast("Could not open " + a.name, "error"))}
                  style={[s.rideBtn, a.id === "uber" && { backgroundColor: "#111" }]} activeOpacity={0.85}
                  accessibilityLabel={`Book on ${a.name}`} testID={`ride-${a.id}`}>
                  <MaterialCommunityIcons name={a.id === "uber" ? "car" : "truck-delivery"} size={18} color="#fff" />
                  <View style={{ flexShrink: 1 }}>
                    <Text style={s.rideName}>{a.name}</Text>
                    <Text style={s.rideHint} numberOfLines={2}>{a.hint}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>

      <BookingSheet
        provider={booking}
        onClose={() => setBooking(null)}
        defaults={{
          pickupAddress: farmName ? `${farmName}, ${pickupDistrict}` : "",
          pickupDistrict, dropDistrict, loadKg: loadKg || (order?.loadKg ? String(order.loadKg) : ""),
          dropAddress: order?.dropAddress || "", produce: order?.produce || "",
        }}
        orderId={order?.orderId}
        token={session.token}
        onBooked={async (r, p) => {
          setBooking(null);
          const est = r.estCost ? `Estimated ${formatRs(r.estCost)} for about ${r.estDistanceKm} km.` : "";
          const first = p.driverName.split(" ")[0];
          if (r.driverLink) {
            // Driver confirmation link: the driver taps Accept / Decline and the booking updates by itself
            const send = await confirm({
              title: "Pickup requested ✅",
              message: `${est} Send ${first} the trip link on WhatsApp? When ${first} taps Accept, this booking becomes “Confirmed” automatically.`,
              confirmLabel: "Send on WhatsApp", cancelLabel: "Later", icon: "logo-whatsapp",
            });
            if (send) whatsappDriver(p.mobile, driverLinkMessage(bookingMessage({
              driverName: first, produce: r.produce, loadKg: r.loadKg, pickup: r.pickupAddress, drop: r.dropAddress, date: r.pickupDate,
            }), r.driverLink));
          } else {
            const call = await confirm({
              title: "Pickup requested ✅",
              message: `${est} Call ${first} now to confirm the trip? Then mark it “Confirmed” in My bookings.`,
              confirmLabel: "Call driver", cancelLabel: "Later", icon: "call-outline",
            });
            if (call) callDriver(p.mobile);
          }
          toast("Booking saved in My bookings.", "success");
          navigation.navigate("TransportRequests", { farmerId: session.farmerId, token: session.token });
        }}
      />
    </View>
  );
}

// ── One vehicle ──────────────────────────────────────────────────────────────
function ProviderCard({ p, onCall, onWhatsApp, onBook }) {
  return (
    <View style={s.provider} testID={`provider-${p.id}`}>
      <View style={{ flexDirection: "row", gap: spacing.sm }}>
        <View style={[s.vehicleIcon, p.refrigerated && { backgroundColor: colors.infoBg }]}>
          <MaterialCommunityIcons name={VEHICLE_ICON[p.vehicleType] || "truck"} size={26} color={p.refrigerated ? colors.info : colors.green700} />
        </View>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Text style={s.driver} numberOfLines={1}>{p.driverName}</Text>
            {p.nearby ? <View style={s.nearBadge}><Text style={s.nearText}>NEARBY</Text></View> : null}
          </View>
          <Text style={s.meta} numberOfLines={1}>
            {p.vehicleType}{p.vehicleNumber ? ` · ${p.vehicleNumber}` : ""}{p.businessName ? ` · ${p.businessName}` : ""}
          </Text>
          <View style={s.factsRow}>
            <Fact icon="weight-kilogram" text={`up to ${p.capacityKg.toLocaleString()} kg`} />
            <Fact icon="map-marker" text={p.approachKm ? `${p.district} · ${Math.round(p.approachKm)} km away` : p.district} />
            <Fact icon="star" color="#F9A825" text={`${p.rating.toFixed(1)} · ${p.tripsCompleted} trips`} />
          </View>
        </View>
      </View>

      <View style={s.priceRow}>
        {p.estimate ? (
          <View>
            <Text style={s.price}>{formatRs(p.estimate.cost)}</Text>
            <Text style={s.priceSub}>est. trip · ~{Math.round(p.estimate.distanceKm)} km</Text>
          </View>
        ) : (
          <View>
            <Text style={s.price}>{formatRs(p.ratePerKm)}<Text style={s.priceUnit}> /km</Text></Text>
            <Text style={s.priceSub}>min {formatRs(p.minCharge)}</Text>
          </View>
        )}
        <View style={{ flexDirection: "row", gap: 8 }}>
          <TouchableOpacity onPress={onCall} style={s.roundBtn} accessibilityLabel={`Call ${p.driverName}`}>
            <Ionicons name="call" size={18} color={colors.green700} />
          </TouchableOpacity>
          <TouchableOpacity onPress={onWhatsApp} style={[s.roundBtn, { backgroundColor: "#E7F8EE" }]} accessibilityLabel={`WhatsApp ${p.driverName}`}>
            <MaterialCommunityIcons name="whatsapp" size={20} color="#128C7E" />
          </TouchableOpacity>
          <TouchableOpacity onPress={onBook} style={s.bookBtn} testID={`book-${p.id}`}>
            <MaterialCommunityIcons name="truck-fast-outline" size={17} color="#fff" />
            <Text style={s.bookText}>Book</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const Fact = ({ icon, text, color = colors.textMuted }) => (
  <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
    <MaterialCommunityIcons name={icon} size={13} color={color} />
    <Text style={s.fact}>{text}</Text>
  </View>
);

// ── Booking form (bottom sheet) ──────────────────────────────────────────────
function BookingSheet({ provider, onClose, defaults, orderId, token, onBooked }) {
  const { toast } = useFeedback();
  const [f, setF] = useState(defaults);
  const [day, setDay] = useState(DAY_CHOICES[1].iso);
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (provider) { setF(defaults); setErrors({}); setNote(""); setDay(DAY_CHOICES[1].iso); } }, [provider]); // eslint-disable-line

  if (!provider) return null;
  const set = (k) => (v) => { setF((x) => ({ ...x, [k]: v })); if (errors[k]) setErrors((e) => ({ ...e, [k]: null })); };

  async function submit() {
    const e = {};
    const kg = Number(f.loadKg);
    if ((f.pickupAddress || "").trim().length < 3) e.pickupAddress = "Enter where to pick up (farm address).";
    if (!DISTRICTS.includes(f.pickupDistrict)) e.pickupDistrict = "Choose the pickup district.";
    if ((f.dropAddress || "").trim().length < 3) e.dropAddress = "Enter the delivery address.";
    if (!DISTRICTS.includes(f.dropDistrict)) e.dropDistrict = "Choose the delivery district.";
    if (!(kg > 0)) e.loadKg = "Enter the load in kg.";
    else if (kg > provider.capacityKg) e.loadKg = `This vehicle carries up to ${provider.capacityKg} kg.`;
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    try {
      const r = await farmerApi.post("/api/transport/requests", {
        transporterId: provider.id, orderId: orderId || undefined,
        pickupAddress: f.pickupAddress.trim(), pickupDistrict: f.pickupDistrict,
        dropAddress: f.dropAddress.trim(), dropDistrict: f.dropDistrict,
        loadKg: kg, produce: f.produce || undefined, pickupDate: day, note: note.trim() || undefined,
      }, { token });
      onBooked(r.data, provider);
    } catch (err) {
      if (err.fields) setErrors(err.fields);
      toast(err.message, "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={s.sheetBackdrop} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={onClose} />
        <View style={s.sheet}>
          <View style={s.sheetHandle} />
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.md }}>
            <View style={s.vehicleIcon}>
              <MaterialCommunityIcons name={VEHICLE_ICON[provider.vehicleType] || "truck"} size={24} color={colors.green700} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.sheetTitle}>Book {provider.driverName.split(" ")[0]}'s {provider.vehicleType.toLowerCase()}</Text>
              <Text style={s.meta}>Up to {provider.capacityKg.toLocaleString()} kg · {formatRs(provider.ratePerKm)}/km</Text>
            </View>
            <TouchableOpacity onPress={onClose} accessibilityLabel="Close"><Ionicons name="close" size={24} color={colors.textMuted} /></TouchableOpacity>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 460 }}>
            <FormField label="Pickup address" required value={f.pickupAddress} onChangeText={set("pickupAddress")} maxLength={200}
              placeholder="Farm name, village" error={errors.pickupAddress} />
            <SelectField label="Pickup district" required value={f.pickupDistrict} options={DISTRICTS} onChange={set("pickupDistrict")}
              searchable error={errors.pickupDistrict} />
            <FormField label="Deliver to (address)" required value={f.dropAddress} onChangeText={set("dropAddress")} maxLength={200}
              placeholder="Buyer's shop / market address" error={errors.dropAddress} />
            <SelectField label="Delivery district" required value={f.dropDistrict} options={DISTRICTS} onChange={set("dropDistrict")}
              searchable error={errors.dropDistrict} />
            <View style={{ flexDirection: "row", gap: spacing.sm }}>
              <FormField style={{ flex: 1 }} label="Load (kg)" required value={f.loadKg} keyboardType="decimal-pad"
                onChangeText={(v) => set("loadKg")(v.replace(/[^\d.]/g, "").slice(0, 7))} error={errors.loadKg} />
              <FormField style={{ flex: 1 }} label="Produce" value={f.produce} onChangeText={set("produce")} maxLength={100} placeholder="e.g. Carrot" />
            </View>

            <Text style={s.label}>Pickup day</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: spacing.md }}>
              {DAY_CHOICES.map((d) => (
                <TouchableOpacity key={d.iso} onPress={() => setDay(d.iso)} style={[s.chip, day === d.iso && s.chipOn]}>
                  <MaterialCommunityIcons name="calendar" size={14} color={day === d.iso ? "#fff" : colors.textMid} />
                  <Text style={[s.chipText, day === d.iso && { color: "#fff" }]}>{d.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={s.label}>Note for the driver <Text style={{ color: colors.textMuted, fontFamily: fonts.regular }}>(optional)</Text></Text>
            <TextInput value={note} onChangeText={setNote} maxLength={300} multiline placeholder="e.g. Bring crates and a cover"
              placeholderTextColor={colors.textLight} style={s.noteBox} />
            {errors.pickupDate ? <Text style={{ color: colors.danger, fontSize: 12 }}>{errors.pickupDate}</Text> : null}
          </ScrollView>

          <TouchableOpacity onPress={submit} disabled={saving} style={[s.primary, saving && { opacity: 0.6 }]} testID="transport-submit">
            {saving ? <ActivityIndicator color="#fff" /> : (
              <>
                <MaterialCommunityIcons name="truck-check-outline" size={19} color="#fff" />
                <Text style={s.primaryText}>Request pickup</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: 52, paddingBottom: spacing.sm },
  iconBtn: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center", ...shadow.soft },
  title: { fontFamily: fonts.bold, fontSize: 20, color: colors.textDark },
  subtitle: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted },
  myBtnText: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.green700 },
  orderBanner: { flexDirection: "row", gap: 8, alignItems: "center", backgroundColor: colors.infoBg, borderRadius: radius.md, padding: spacing.sm, marginBottom: spacing.sm },
  orderBannerText: { flex: 1, fontFamily: fonts.medium, fontSize: 12.5, color: "#0D47A1" },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.sm, ...shadow.soft },
  coldToggle: { flexDirection: "row", alignItems: "center", gap: 5, height: 48, paddingHorizontal: 14, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.info, backgroundColor: colors.surface },
  coldToggleOn: { backgroundColor: colors.info },
  coldText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.info },
  chip: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 13, paddingVertical: 8, borderRadius: 20, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  chipOn: { backgroundColor: colors.green600, borderColor: colors.green600 },
  chipText: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.textMid },
  resultsHead: { fontFamily: fonts.medium, fontSize: 12, color: colors.textSub, marginVertical: spacing.xs },
  routeBar: {
    flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "#fff", borderRadius: radius.md,
    padding: spacing.md, marginBottom: spacing.sm, borderWidth: 1, borderColor: colors.border,
  },
  rideBox: { marginTop: spacing.md, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.surface, ...shadow.soft },
  rideTitle: { fontFamily: fonts.bold, fontSize: 13.5, color: colors.textDark, marginBottom: spacing.sm },
  rideBtn: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 10, paddingHorizontal: 12, borderRadius: radius.md, backgroundColor: "#00A651" },
  rideName: { fontFamily: fonts.bold, fontSize: 13, color: "#fff" },
  rideHint: { fontFamily: fonts.regular, fontSize: 10.5, color: "rgba(255,255,255,0.85)" },
  routeTitle: { fontFamily: fonts.bold, fontSize: 14, color: colors.textStrong },
  routeSub: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted, marginTop: 2 },
  provider: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.sm, ...shadow.soft },
  vehicleIcon: { width: 50, height: 50, borderRadius: radius.md, backgroundColor: colors.green100, alignItems: "center", justifyContent: "center" },
  driver: { fontFamily: fonts.bold, fontSize: 15, color: colors.textDark, flexShrink: 1 },
  nearBadge: { backgroundColor: colors.green100, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1 },
  nearText: { fontFamily: fonts.bold, fontSize: 9.5, color: colors.green700, letterSpacing: 0.5 },
  meta: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSub, marginTop: 1 },
  factsRow: { flexDirection: "row", flexWrap: "wrap", columnGap: 10, rowGap: 3, marginTop: 6 },
  fact: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.textSub },
  priceRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider },
  price: { fontFamily: fonts.extrabold, fontSize: 17, color: colors.green700 },
  priceUnit: { fontFamily: fonts.medium, fontSize: 12, color: colors.textSub },
  priceSub: { fontFamily: fonts.regular, fontSize: 11, color: colors.textMuted },
  roundBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.green100, alignItems: "center", justifyContent: "center" },
  bookBtn: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: colors.green600, borderRadius: 20, paddingHorizontal: 16, height: 40 },
  bookText: { color: "#fff", fontFamily: fonts.bold, fontSize: 13.5 },
  empty: { alignItems: "center", padding: spacing.xl, gap: 6 },
  emptyTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.textDark },
  emptyText: { fontFamily: fonts.regular, fontSize: 13, color: colors.textSub, textAlign: "center" },
  sheetBackdrop: { flex: 1, backgroundColor: colors.scrim, justifyContent: "flex-end" },
  sheet: { backgroundColor: colors.bg, borderTopLeftRadius: radius.xxl, borderTopRightRadius: radius.xxl, padding: spacing.lg, paddingBottom: spacing.xl },
  sheetHandle: { alignSelf: "center", width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border, marginBottom: spacing.md },
  sheetTitle: { fontFamily: fonts.bold, fontSize: 16, color: colors.textDark },
  label: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.textStrong, marginBottom: 6 },
  noteBox: { minHeight: 70, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.surface, padding: 12, textAlignVertical: "top", fontFamily: fonts.regular, fontSize: 14, color: colors.textDark, marginBottom: spacing.sm },
  primary: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: colors.green600, borderRadius: radius.md, paddingVertical: 15, marginTop: spacing.sm },
  primaryText: { color: "#fff", fontFamily: fonts.bold, fontSize: 15 },
});
