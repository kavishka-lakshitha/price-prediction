// Pages/Farmer/MyListings.js — the farmer's own listings: edit, mark sold out, remove.
// Removing a listing that has open orders is blocked by the server; one with past
// orders is hidden instead of deleted so order history is kept.
import React, { useCallback, useState } from "react";
import { View, TouchableOpacity, FlatList, StyleSheet, StatusBar, Image, RefreshControl } from "react-native";
import { Text } from "../../i18n/autoTranslate"; // shows the text in Sinhala when Sinhala is selected
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { colors, spacing, radius, fonts, shadow } from "../../theme";
import { useSession } from "../../context/AuthContext";
import { useFeedback, ErrorState } from "../../components/feedback";
import { Loader } from "../../components/ui";
import { farmerApi, imageUrl } from "../../services/api";
import { FARMER_URL } from "../../config";
import { vegetableImage } from "../../constants/images";
import { formatRs } from "../../utils/validation";

const FILTERS = ["All", "In stock", "Sold out"];

function Listing({ item, onEdit, onSoldOut, onDelete }) {
  const [failed, setFailed] = useState(false);
  const cover = Array.isArray(item.photos) && item.photos[0]?.url ? imageUrl(FARMER_URL, item.photos[0].url) : vegetableImage(item.name);
  const qty = Number(item.quantity);
  return (
    <View style={s.card} testID={`listing-${item.id}`}>
      <View style={{ flexDirection: "row" }}>
        {!failed && cover ? <Image source={{ uri: cover }} style={s.img} onError={() => setFailed(true)} />
          : <View style={[s.img, s.imgFallback]}><Ionicons name="leaf-outline" size={24} color={colors.green400} /></View>}
        <View style={{ flex: 1, marginLeft: spacing.sm }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text style={s.name} numberOfLines={1}>{item.name}</Text>
            <View style={[s.badge, qty > 0 ? s.badgeOn : s.badgeOff]}>
              <Text style={[s.badgeText, { color: qty > 0 ? colors.green700 : colors.danger }]}>{qty > 0 ? "In stock" : "Sold out"}</Text>
            </View>
          </View>
          <Text style={s.meta}>{item.category || "Vegetable"} · {item.district}</Text>
          <Text style={s.price}>{formatRs(item.price)} <Text style={s.per}>/ kg</Text></Text>
          <Text style={s.meta}>{qty} kg left{item.open_orders ? ` · ${item.open_orders} open order${item.open_orders > 1 ? "s" : ""}` : ""}</Text>
        </View>
      </View>
      <View style={s.actions}>
        <TouchableOpacity style={s.action} onPress={onEdit} testID={`edit-${item.id}`}>
          <Ionicons name="create-outline" size={16} color={colors.green700} /><Text style={s.actionText}>Edit</Text>
        </TouchableOpacity>
        {qty > 0 ? (
          <TouchableOpacity style={s.action} onPress={onSoldOut}>
            <Ionicons name="close-circle-outline" size={16} color={colors.amberText} /><Text style={[s.actionText, { color: colors.amberText }]}>Sold out</Text>
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity style={s.action} onPress={onDelete} testID={`delete-${item.id}`}>
          <Ionicons name="trash-outline" size={16} color={colors.danger} /><Text style={[s.actionText, { color: colors.danger }]}>Remove</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function MyListings({ navigation, route }) {
  const session = useSession(route);
  const { toast, confirm } = useFeedback();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState("All");

  const load = useCallback(async () => {
    setError(null);
    try {
      const r = await farmerApi.get(`/api/vegetables?farmer_id=${session.farmerId}`);
      setItems(r.data || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [session.farmerId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function markSoldOut(item) {
    const ok = await confirm({ title: "Mark as sold out?", message: `${item.name} will stop showing to buyers. You can add stock again later with Edit.`, confirmLabel: "Mark sold out", icon: "close-circle-outline" });
    if (!ok) return;
    try {
      await farmerApi.put(`/api/vegetables/${item.id}`, { quantity: 0 }, { token: session.token });
      toast(`${item.name} marked as sold out.`, "success");
      load();
    } catch (e) { toast(e.message, "error"); }
  }

  async function remove(item) {
    const ok = await confirm({ title: "Remove listing?", message: `Remove ${item.name} (${formatRs(item.price)}/kg)? This cannot be undone.`, confirmLabel: "Remove", destructive: true, icon: "trash-outline" });
    if (!ok) return;
    try {
      const r = await farmerApi.del(`/api/vegetables/${item.id}`, { token: session.token });
      toast(r.message || "Listing removed.", "success");
      setItems((list) => list.filter((x) => x.id !== item.id));
    } catch (e) { toast(e.message, "error"); }
  }

  const shown = items.filter((i) => filter === "All" || (filter === "In stock" ? Number(i.quantity) > 0 : Number(i.quantity) <= 0));
  const stockValue = items.reduce((sum, i) => sum + Number(i.price) * Number(i.quantity), 0);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar barStyle="dark-content" />
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.iconBtn} accessibilityLabel="Back"><Ionicons name="arrow-back" size={20} color={colors.textStrong} /></TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>My Listings</Text>
          <Text style={s.subtitle}>{items.length} listing{items.length === 1 ? "" : "s"} · stock worth {formatRs(stockValue)}</Text>
        </View>
        <TouchableOpacity style={s.addBtn} onPress={() => navigation.navigate("AddVegetable", route?.params)} testID="new-listing">
          <Ionicons name="add" size={20} color="#fff" />
        </TouchableOpacity>
      </View>
      <View style={s.filters}>
        {FILTERS.map((f) => (
          <TouchableOpacity key={f} onPress={() => setFilter(f)} style={[s.filter, filter === f && s.filterOn]}>
            <Text style={[s.filterText, filter === f && { color: "#fff" }]}>{f}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {loading ? <Loader label="Loading your listings…" /> : error ? <ErrorState message={error} onRetry={() => { setLoading(true); load(); }} /> : (
        <FlatList
          data={shown}
          keyExtractor={(i) => String(i.id)}
          contentContainerStyle={{ padding: spacing.lg, paddingTop: spacing.xs, paddingBottom: 40, flexGrow: 1 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.green600} />}
          ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
          renderItem={({ item }) => (
            <Listing item={item}
              onEdit={() => navigation.navigate("AddVegetable", { ...route?.params, listing: item })}
              onSoldOut={() => markSoldOut(item)}
              onDelete={() => remove(item)} />
          )}
          ListEmptyComponent={
            <View style={s.empty}>
              <View style={s.emptyIcon}><Ionicons name="leaf-outline" size={36} color={colors.green500} /></View>
              <Text style={s.emptyTitle}>{filter === "All" ? "No listings yet" : `No ${filter.toLowerCase()} listings`}</Text>
              <Text style={s.emptyMsg}>List your harvest so buyers across Sri Lanka can order it.</Text>
              <TouchableOpacity style={s.primary} onPress={() => navigation.navigate("AddVegetable", route?.params)}>
                <Ionicons name="add-circle-outline" size={18} color="#fff" /><Text style={s.primaryText}>Add a vegetable</Text>
              </TouchableOpacity>
            </View>
          }
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: 52, paddingBottom: spacing.sm },
  iconBtn: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center", ...shadow.soft },
  addBtn: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.green600, alignItems: "center", justifyContent: "center" },
  title: { fontFamily: fonts.bold, fontSize: 20, color: colors.textDark },
  subtitle: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.textSub },
  filters: { flexDirection: "row", gap: 8, paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  filter: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  filterOn: { backgroundColor: colors.green600, borderColor: colors.green600 },
  filterText: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.textSub },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.sm, ...shadow.soft },
  img: { width: 84, height: 84, borderRadius: radius.md, backgroundColor: colors.green50 },
  imgFallback: { alignItems: "center", justifyContent: "center" },
  name: { flex: 1, fontFamily: fonts.bold, fontSize: 15.5, color: colors.textDark },
  meta: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSub },
  price: { fontFamily: fonts.extrabold, fontSize: 16, color: colors.green700, marginTop: 2 },
  per: { fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, marginLeft: 6 },
  badgeOn: { backgroundColor: colors.green100 },
  badgeOff: { backgroundColor: colors.dangerBg },
  badgeText: { fontFamily: fonts.semibold, fontSize: 10.5 },
  actions: { flexDirection: "row", borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider, marginTop: spacing.sm, paddingTop: 6 },
  action: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, paddingVertical: 8 },
  actionText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.green700 },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 60 },
  emptyIcon: { width: 76, height: 76, borderRadius: 38, backgroundColor: colors.green100, alignItems: "center", justifyContent: "center", marginBottom: spacing.md },
  emptyTitle: { fontFamily: fonts.bold, fontSize: 17, color: colors.textDark },
  emptyMsg: { fontFamily: fonts.regular, fontSize: 13.5, color: colors.textSub, textAlign: "center", marginTop: 4, marginBottom: spacing.lg, maxWidth: 260 },
  primary: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.green600, borderRadius: radius.md, paddingVertical: 13, paddingHorizontal: spacing.xl },
  primaryText: { color: "#fff", fontFamily: fonts.bold, fontSize: 14.5 },
});
