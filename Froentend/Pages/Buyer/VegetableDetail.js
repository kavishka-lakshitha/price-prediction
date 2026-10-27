import React, { useState, useEffect } from "react";
import {
  View, Text, Image, TouchableOpacity, StyleSheet,
  StatusBar, ScrollView, ActivityIndicator, Linking,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { BASE_URL, FARMER_URL } from "../../config";
import buyerTheme from "../../theme/buyer";
import { vegetableImage } from "../../constants/images";

const { colors, spacing, radius, fonts, shadow } = buyerTheme;

// ─── HELPERS ──────────────────────────────────────────────────────────────────
function formatDate(dateStr) {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getInitials(firstName, lastName) {
  const f = (firstName || "?")[0].toUpperCase();
  const l = (lastName || "?")[0].toUpperCase();
  return f + l;
}

// ─── COMPONENT ────────────────────────────────────────────────────────────────
export default function VegetableDetailScreen({ navigation, route }) {
  const { listing: passedListing, vegetableId, token, buyerId, id } = route?.params || {};

  const [vegetable, setVegetable] = useState(null);
  const [farmer, setFarmer]       = useState(null);
  const [loading, setLoading]     = useState(!passedListing);
  const [error, setError]         = useState(null);
  const [qty, setQty]             = useState(1);
  const [activePhoto, setActivePhoto] = useState(0);
  const [imgFailed, setImgFailed] = useState(false);

  function normalize(raw) {
    if (!raw) return null;
    return {
      id: raw.id,
      farmer_id: raw.farmer_id,
      name: raw.name,
      category: raw.category,
      price: Number(raw.price ?? raw.price_per_kg ?? 0),
      quantity: Number(raw.quantity ?? raw.available_kg ?? 0),
      harvest_date: raw.harvest_date,
      district: raw.district ?? raw.farmer_district ?? "",
      description: raw.description,
      photos: raw.photos || [],
    };
  }

  function normalizeFarmer(raw) {
    if (!raw) return null;
    const fullName = raw.farmer_name || raw.farmer || `${raw.first_name || ""} ${raw.last_name || ""}`.trim();
    const [first_name = "", ...rest] = fullName.split(" ");
    return {
      first_name,
      last_name: rest.join(" "),
      farm_name: raw.farm_name,
      district: raw.farmer_home_district || raw.district,
      mobile: raw.farmer_mobile || raw.mobile,
      farming_practice: raw.farming_practice,
      land_size: raw.land_size,
    };
  }

  useEffect(() => {
    if (passedListing) {
      setVegetable(normalize(passedListing));
      setFarmer(normalizeFarmer(passedListing));
      setLoading(false);
    } else if (vegetableId) {
      fetchVegetableDetail();
    } else {
      setError("No vegetable specified.");
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vegetableId]);

  async function fetchVegetableDetail() {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(`${BASE_URL}/listings/vegetables/${vegetableId}`, {
        headers: { "ngrok-skip-browser-warning": "true" },
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || `Server error: ${res.status}`);
      setVegetable(normalize(data.data));
      setFarmer(normalizeFarmer(data.data));
    } catch (err) {
      console.error("VegetableDetail fetch error:", err.message);
      setError("Could not load this listing. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  function handleBuyNow() {
    if (!vegetable) return;
    navigation.navigate("PlaceOrder", {
      listing: {
        id: vegetable.id,
        name: vegetable.name,
        price_per_kg: vegetable.price,
        available_kg: vegetable.quantity,
      },
      quantity: qty,
      token, buyerId: buyerId || id, id: buyerId || id,
    });
  }

  // Photos
  function photoUrl(photo) {
    const url = typeof photo === "string" ? photo : photo?.url;
    if (!url) return null;
    return url.startsWith("http") ? url : `${FARMER_URL}${url}`;
  }

  const hasPhotos =
    vegetable?.photos && Array.isArray(vegetable.photos) && vegetable.photos.length > 0;

  function getActiveUri() {
    if (hasPhotos) {
      const u = photoUrl(vegetable.photos[activePhoto]);
      if (u) return u;
    }
    return vegetableImage(vegetable.name);
  }

  // ─── LOADING / ERROR ─────────────────────────────────────────────────────────
  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.green600} />
        <Text style={styles.loadingText}>Loading listing…</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centered}>
        <Ionicons name="alert-circle-outline" size={48} color={colors.danger} />
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryBtn} onPress={fetchVegetableDetail}>
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!vegetable) return null;

  const totalPrice = (vegetable.price * qty).toLocaleString();

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor="transparent" translucent />

      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: spacing.xxl }}>

        {/* ── Main image ── */}
        <View style={styles.hero}>
          {!imgFailed ? (
            <Image
              source={{ uri: getActiveUri() }}
              style={StyleSheet.absoluteFill}
              resizeMode="cover"
              onError={() => setImgFailed(true)}
            />
          ) : (
            <View style={[StyleSheet.absoluteFill, styles.heroFallback]}>
              <Ionicons name="leaf-outline" size={42} color={colors.green400} />
            </View>
          )}
          <View style={styles.heroScrim} />

          {/* Back button */}
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation?.goBack()} activeOpacity={0.8}>
            <Ionicons name="arrow-back" size={20} color={colors.textDark} />
          </TouchableOpacity>

          {/* Harvest badge */}
          <View style={styles.harvestBadge}>
            <Ionicons name="calendar-outline" size={12} color={colors.green700} />
            <Text style={styles.harvestText}> Harvest: {formatDate(vegetable.harvest_date)}</Text>
          </View>

          {/* Thumbnails */}
          {hasPhotos && vegetable.photos.length > 1 && (
            <View style={styles.thumbRow}>
              {vegetable.photos.map((p, i) => {
                const u = photoUrl(p);
                if (!u) return null;
                return (
                  <TouchableOpacity key={i} onPress={() => { setActivePhoto(i); setImgFailed(false); }}>
                    <Image
                      source={{ uri: u }}
                      style={[styles.thumb, activePhoto === i && styles.thumbActive]}
                      onError={() => {}}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

        {/* ── Details card ── */}
        <View style={styles.card}>
          <View style={styles.titleRow}>
            <Text style={styles.title}>{vegetable.name}</Text>
            <View style={styles.catBadge}>
              <Text style={styles.catText}>{vegetable.category}</Text>
            </View>
          </View>

          <View style={styles.metaRow}>
            <Ionicons name="location-outline" size={14} color={colors.green600} />
            <Text style={styles.metaText}> {vegetable.district}</Text>
          </View>

          <Text style={styles.price}>Rs. {vegetable.price.toLocaleString()} <Text style={styles.priceUnit}>/ kg</Text></Text>

          <Text style={styles.desc}>{vegetable.description || "Fresh from the farm, delivered straight to your door."}</Text>

          {/* Info chips */}
          <View style={styles.infoRow}>
            <View style={styles.infoChip}>
              <Text style={styles.chipLabel}>Available</Text>
              <Text style={styles.chipVal}>{vegetable.quantity} kg</Text>
            </View>
            <View style={styles.infoChip}>
              <Text style={styles.chipLabel}>Category</Text>
              <Text style={styles.chipVal}>{vegetable.category}</Text>
            </View>
            <View style={styles.infoChip}>
              <Text style={styles.chipLabel}>District</Text>
              <Text style={styles.chipVal}>{vegetable.district}</Text>
            </View>
          </View>

          <View style={styles.divider} />

          {/* Farmer */}
          {farmer && (
            <>
              <Text style={styles.sectionLabel}>FARMER DETAILS</Text>
              <View style={styles.farmerCard}>
                <View style={styles.farmerAvatar}>
                  <Text style={styles.avatarText}>{getInitials(farmer.first_name, farmer.last_name)}</Text>
                </View>
                <View style={styles.farmerInfo}>
                  <Text style={styles.farmerName}>{farmer.first_name} {farmer.last_name}</Text>
                  <Text style={styles.farmerMeta}>{farmer.farm_name}</Text>
                  <Text style={styles.farmerMeta}>{farmer.district} • {farmer.farming_practice}</Text>
                </View>
                <TouchableOpacity
                  style={styles.actionBtn}
                  onPress={() => farmer.mobile && Linking.openURL(`tel:${farmer.mobile}`)}
                >
                  <Ionicons name="call-outline" size={18} color={colors.green700} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionBtn, { marginLeft: 8 }]}
                  onPress={() => navigation.navigate("ChatScreen", {
                    farmerId: vegetable.farmer_id,
                    farmerName: farmer.farm_name || `${farmer.first_name} ${farmer.last_name}`,
                    token, buyerId: buyerId || id,
                  })}
                >
                  <Ionicons name="chatbubble-outline" size={18} color={colors.green700} />
                </TouchableOpacity>
              </View>
            </>
          )}

          {/* Total */}
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total for {qty} kg</Text>
            <Text style={styles.totalPrice}>Rs. {totalPrice}</Text>
          </View>
        </View>
      </ScrollView>

      {/* ── Sticky action bar ── */}
      <View style={styles.footer}>
        <View style={styles.qtyBox}>
          <TouchableOpacity onPress={() => setQty(Math.max(1, qty - 1))}>
            <Text style={styles.qtyBtn}>−</Text>
          </TouchableOpacity>
          <Text style={styles.qtyText}>{qty} kg</Text>
          <TouchableOpacity onPress={() => setQty(Math.min(vegetable.quantity, qty + 1))}>
            <Text style={styles.qtyBtn}>+</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.cartBtn} onPress={handleBuyNow} activeOpacity={0.85}>
          <Ionicons name="cart-outline" size={18} color="#fff" />
          <Text style={styles.cartText}> Buy Now</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── STYLES ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },

  centered: {
    flex: 1, alignItems: "center", justifyContent: "center",
    backgroundColor: colors.bg, gap: 12, padding: 24,
  },
  loadingText: { fontSize: 13, color: colors.green600, fontFamily: fonts.medium },
  errorText: { fontSize: 14, color: colors.danger, textAlign: "center", fontFamily: fonts.regular },
  retryBtn: { backgroundColor: colors.green600, paddingHorizontal: 24, paddingVertical: 10, borderRadius: radius.sm },
  retryText: { color: "#fff", fontFamily: fonts.semibold },

  scroll: { flex: 1 },

  hero: { height: 330, backgroundColor: colors.green100, justifyContent: "flex-end" },
  heroFallback: { alignItems: "center", justifyContent: "center", backgroundColor: colors.green50 },
  heroScrim: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(8,22,10,0.12)" },

  backBtn: {
    position: "absolute", top: 54, left: 20, zIndex: 20,
    backgroundColor: "rgba(255,255,255,0.95)",
    width: 40, height: 40, borderRadius: radius.md,
    alignItems: "center", justifyContent: "center",
    ...shadow.soft,
  },

  harvestBadge: {
    position: "absolute", top: 56, right: 20, zIndex: 20,
    backgroundColor: "rgba(255,255,255,0.94)",
    paddingHorizontal: 11, paddingVertical: 6, borderRadius: radius.sm,
    flexDirection: "row", alignItems: "center",
    ...shadow.soft,
  },
  harvestText: { fontSize: 11, color: colors.green700, fontFamily: fonts.medium },

  thumbRow: {
    flexDirection: "row", gap: 8,
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
  },
  thumb: { width: 52, height: 52, borderRadius: radius.sm, borderWidth: 2, borderColor: "transparent" },
  thumbActive: { borderColor: colors.surface },

  card: {
    backgroundColor: colors.surface,
    marginTop: -26,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    padding: spacing.xl,
    ...shadow.card,
  },

  titleRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 },
  title: { fontFamily: fonts.bold, fontSize: 24, flex: 1, color: colors.textDark },
  catBadge: { backgroundColor: colors.green100, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.sm, marginLeft: 8 },
  catText: { fontSize: 11, color: colors.green700, fontFamily: fonts.semibold },

  metaRow: { flexDirection: "row", alignItems: "center", marginBottom: 4 },
  metaText: { fontSize: 13, color: colors.green600, fontFamily: fonts.medium },

  price: { fontFamily: fonts.extrabold, fontSize: 24, color: colors.textDark, marginVertical: 8 },
  priceUnit: { fontFamily: fonts.medium, fontSize: 14, color: colors.textMuted },

  desc: { fontSize: 14, color: colors.textSub, lineHeight: 22, fontFamily: fonts.regular, marginBottom: 6 },

  infoRow: { flexDirection: "row", gap: 8, marginVertical: 12 },
  infoChip: {
    flex: 1, backgroundColor: colors.green50, borderRadius: radius.sm,
    padding: 10, alignItems: "center", borderWidth: 0.5, borderColor: colors.green200,
  },
  chipLabel: { fontSize: 10, color: colors.green700, marginBottom: 2, fontFamily: fonts.medium },
  chipVal: { fontSize: 13, fontFamily: fonts.semibold, color: colors.textDark },

  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.divider, marginVertical: 16 },

  sectionLabel: { fontFamily: fonts.semibold, fontSize: 11, color: colors.textMuted, letterSpacing: 0.8, marginBottom: 8 },

  farmerCard: {
    flexDirection: "row", backgroundColor: colors.green50, borderRadius: radius.md,
    padding: 12, alignItems: "center", borderWidth: 0.5, borderColor: colors.green200, marginBottom: 6,
  },
  farmerAvatar: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: colors.green600, justifyContent: "center", alignItems: "center", marginRight: 12,
  },
  avatarText: { color: "#fff", fontSize: 15, fontFamily: fonts.bold },
  farmerInfo: { flex: 1 },
  farmerName: { fontSize: 14, fontFamily: fonts.bold, color: colors.textDark },
  farmerMeta: { fontSize: 12, color: colors.green700, fontFamily: fonts.regular, marginTop: 1 },
  actionBtn: {
    padding: 8, borderRadius: radius.sm, borderWidth: 1,
    borderColor: colors.green200, backgroundColor: colors.surface,
  },

  totalRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  totalLabel: { fontSize: 13, color: colors.textMuted, fontFamily: fonts.regular },
  totalPrice: { fontFamily: fonts.bold, fontSize: 20, color: colors.green700 },

  footer: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    paddingHorizontal: spacing.lg, paddingVertical: spacing.sm,
    paddingBottom: spacing.sm + 8,
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border,
  },
  qtyBox: {
    flexDirection: "row", backgroundColor: colors.surfaceAlt, borderRadius: radius.md,
    paddingHorizontal: 8, paddingVertical: 8, alignItems: "center", borderWidth: 1, borderColor: colors.border,
  },
  qtyBtn: { fontSize: 22, paddingHorizontal: 12, color: colors.textMid, fontFamily: fonts.medium },
  qtyText: { fontSize: 15, fontFamily: fonts.semibold, minWidth: 46, textAlign: "center", color: colors.textDark },
  cartBtn: {
    flexDirection: "row", backgroundColor: colors.green600,
    paddingHorizontal: 24, paddingVertical: 14, borderRadius: radius.md, alignItems: "center",
    ...shadow.soft,
  },
  cartText: { color: "#fff", fontFamily: fonts.bold, fontSize: 15 },
});