// Pages/Farmer/Addvegetable.js — create a listing, or edit one (route param `listing`).
// Every field is validated as you go (utils/validation.js, the same rules as the server).
// Photos are optional (max 5, jpg/png/webp, ≤5 MB each — enforced by the server too).
import React, { useEffect, useMemo, useState } from "react";
import { View, TouchableOpacity, ScrollView, StyleSheet, Image, StatusBar, KeyboardAvoidingView, Platform, ActivityIndicator } from "react-native";
import { Text } from "../../i18n/autoTranslate"; // shows the text in Sinhala when Sinhala is selected
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as ImagePicker from "expo-image-picker";
import { colors, spacing, radius, fonts, shadow } from "../../theme";
import { useSession } from "../../context/AuthContext";
import { useFeedback, FormField, SelectField, InfoBanner } from "../../components/feedback";
import { farmerApi, imageUrl } from "../../services/api";
import { FARMER_URL } from "../../config";
import { is, msg, collect, CATEGORIES, DISTRICTS, todayISO, formatRs } from "../../utils/validation";

const MAX_PHOTOS = 5;
const COMMON = [
  ["Carrot", "Root Vegetables"], ["Potato", "Root Vegetables"], ["Beans", "Beans & Pods"], ["Cabbage", "Leafy Greens"],
  ["Tomato", "Fruit Vegetables"], ["Brinjal", "Fruit Vegetables"], ["Onion", "Bulb Vegetables"], ["Pumpkin", "Gourds"],
  ["Snake Gourd", "Gourds"], ["Leeks", "Bulb Vegetables"], ["Capsicum", "Fruit Vegetables"], ["Beetroot", "Root Vegetables"],
];
const FORECAST_VEG = ["Beans", "Brinjal", "Cabbage", "Carrot", "Onion", "Potato", "Pumpkin", "Snake Gourd", "Tomato"];

// A titled card. Defined outside the screen so typing never remounts the inputs inside it.
function Section({ icon, title, note, children }) {
  return (
    <View style={s.card}>
      <View style={s.cardHead}>
        <View style={s.cardIcon}><Ionicons name={icon} size={17} color={G.green} /></View>
        <Text style={s.cardTitle}>{title}</Text>
        {note ? <Text style={s.cardNote}>{note}</Text> : null}
      </View>
      {children}
    </View>
  );
}

export default function AddVegetable({ navigation, route }) {
  const session = useSession(route);
  const editing = route?.params?.listing || null;
  const { toast, confirm } = useFeedback();

  const [form, setForm] = useState(() => ({
    name: editing?.name || "",
    category: editing?.category || "",
    price: editing ? String(Number(editing.price)) : "",
    quantity: editing ? String(Number(editing.quantity)) : "",
    harvestDate: editing?.harvest_date ? String(editing.harvest_date).slice(0, 10) : todayISO(),
    district: editing?.district || (DISTRICTS.includes(session.district) ? session.district : ""),
    description: editing?.description || "",
  }));
  const [photos, setPhotos] = useState([]);          // new photos: { uri, file?, name, type }
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [marketHint, setMarketHint] = useState(null);
  const [dirty, setDirty] = useState(false);

  const set = (key) => (value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setDirty(true);
    if (errors[key]) setErrors((e) => ({ ...e, [key]: null }));
  };

  // Price guidance from the forecast model for the 9 supported vegetables
  useEffect(() => {
    const veg = FORECAST_VEG.find((v) => v.toLowerCase() === form.name.trim().toLowerCase());
    if (!veg || !form.district) { setMarketHint(null); return; }
    let alive = true;
    farmerApi.get(`/api/predictions?vegetable=${encodeURIComponent(veg)}&district=${encodeURIComponent(form.district)}`)
      .then((r) => alive && setMarketHint(r.data))
      .catch(() => alive && setMarketHint(null));
    return () => { alive = false; };
  }, [form.name, form.district]);

  function validate() {
    const e = collect([
      ["name", is.vegetableName(form.name), msg.vegetableName],
      ["category", !form.category || CATEGORIES.includes(form.category), "Select a category."],
      ["price", is.price(form.price), msg.price],
      ["quantity", editing ? form.quantity !== "" && Number(form.quantity) >= 0 && Number(form.quantity) <= 100000 : is.quantity(form.quantity),
        editing ? "Enter 0 (sold out) up to 100,000 kg." : msg.quantity],
      ["harvestDate", !form.harvestDate || is.harvestDate(form.harvestDate), msg.harvestDate],
      ["district", DISTRICTS.includes(form.district), msg.district],
      ["description", form.description.length <= 500, "Description must be 500 characters or fewer."],
    ]);
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function pick(fromCamera) {
    if (photos.length >= MAX_PHOTOS) { toast(`You can add up to ${MAX_PHOTOS} photos.`, "error"); return; }
    try {
      const perm = fromCamera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (perm.status !== "granted") { toast("Please allow photo access in your phone settings.", "error"); return; }
      const opts = { mediaTypes: ["images"], quality: 0.8, exif: false, allowsMultipleSelection: !fromCamera, selectionLimit: MAX_PHOTOS - photos.length };
      const result = fromCamera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
      if (result.canceled || !result.assets?.length) return;
      const added = [];
      for (const a of result.assets) {
        const mime = a.mimeType || a.file?.type || "image/jpeg";
        if (!/image\/(jpe?g|png|webp)/.test(mime)) { toast("Only JPG, PNG or WEBP photos are allowed.", "error"); continue; }
        if ((a.fileSize || a.file?.size || 0) > 5 * 1024 * 1024) { toast("Each photo must be 5 MB or smaller.", "error"); continue; }
        const ext = mime.split("/")[1].replace("jpeg", "jpg");
        added.push({ uri: a.uri, file: a.file, type: mime, name: `photo-${Date.now()}-${added.length}.${ext}` });
      }
      setPhotos((p) => [...p, ...added].slice(0, MAX_PHOTOS));
      setDirty(true);
    } catch {
      toast("Could not open the photos. Please try again.", "error");
    }
  }

  async function submit() {
    if (!validate()) { toast("Please fix the highlighted fields.", "error"); return; }
    setSaving(true);
    try {
      if (editing) {
        await farmerApi.put(`/api/vegetables/${editing.id}`, {
          name: form.name.trim(), category: form.category || undefined, price: Number(form.price), quantity: Number(form.quantity),
          harvest_date: form.harvestDate || undefined, district: form.district, description: form.description.trim(),
        }, { token: session.token });
        toast("Listing updated.", "success");
      } else {
        const fd = new FormData();
        fd.append("name", form.name.trim());
        if (form.category) fd.append("category", form.category);
        fd.append("price", String(Number(form.price)));
        fd.append("quantity", String(Number(form.quantity)));
        if (form.harvestDate) fd.append("harvest_date", form.harvestDate);
        fd.append("district", form.district);
        if (form.description.trim()) fd.append("description", form.description.trim());
        // Web gives a real File object; Android/iOS need { uri, name, type }
        photos.forEach((p) => fd.append("photos", Platform.OS === "web" && p.file ? p.file : { uri: p.uri, name: p.name, type: p.type }));
        await farmerApi.upload("/api/vegetables", fd, { token: session.token });
        toast(`${form.name.trim()} is now listed for buyers.`, "success");
      }
      setDirty(false);
      navigation.goBack();
    } catch (e) {
      if (e.fields) {
        const f = e.fields;
        setErrors({ name: f.name, category: f.category, price: f.price, quantity: f.quantity, harvestDate: f.harvest_date, district: f.district, description: f.description });
        toast(e.message, "error");
      } else toast(e.message, "error");
    } finally {
      setSaving(false);
    }
  }

  async function goBack() {
    if (dirty && !(await confirm({ title: "Discard changes?", message: "Your changes to this listing will be lost.", confirmLabel: "Discard", destructive: true }))) return;
    navigation.goBack();
  }

  const fc = marketHint?.forecasts?.[0];
  const existingPhotos = useMemo(() => (Array.isArray(editing?.photos) ? editing.photos : []), [editing]);

  const stockValue = form.price && is.price(form.price) && Number(form.quantity) > 0 ? Number(form.price) * Number(form.quantity) : null;
  const ready = form.name.trim() && form.price && form.quantity && form.district;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: G.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <StatusBar barStyle="light-content" backgroundColor={G.dark} />

      {/* Header */}
      <LinearGradient colors={[G.dark, G.green]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.header}>
        <TouchableOpacity onPress={goBack} style={s.backBtn} accessibilityLabel="Back">
          <Ionicons name="arrow-back" size={20} color="#fff" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>{editing ? "Edit listing" : "List a vegetable"}</Text>
          <Text style={s.subtitle}>{editing ? "Update price, stock or details" : "Buyers see it as soon as you publish"}</Text>
        </View>
        <View style={s.headerBadge}><MaterialCommunityIcons name="sprout" size={20} color="#fff" /></View>
      </LinearGradient>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 150 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>

        {/* Photos */}
        {!editing ? (
          <Section icon="images-outline" title="Photos" note={`${photos.length}/${MAX_PHOTOS} · optional`}>
            {photos.length === 0 ? (
              <View style={s.dropZone}>
                <View style={s.dropIcon}><Ionicons name="camera-outline" size={26} color={G.green} /></View>
                <Text style={s.dropTitle}>Add photos of your harvest</Text>
                <Text style={s.dropText}>Listings with photos get more buyers</Text>
                <View style={{ flexDirection: "row", gap: 10, marginTop: 12 }}>
                  <TouchableOpacity style={s.dropBtn} onPress={() => pick(false)} testID="add-photo">
                    <Ionicons name="images-outline" size={16} color="#fff" />
                    <Text style={s.dropBtnText}>Gallery</Text>
                  </TouchableOpacity>
                  {Platform.OS !== "web" ? (
                    <TouchableOpacity style={[s.dropBtn, s.dropBtnGhost]} onPress={() => pick(true)}>
                      <Ionicons name="camera-outline" size={16} color={G.green} />
                      <Text style={[s.dropBtnText, { color: G.green }]}>Camera</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                {photos.map((p, i) => (
                  <View key={p.uri} style={[s.photo, i === 0 && s.photoCover]}>
                    <Image source={{ uri: p.uri }} style={StyleSheet.absoluteFill} />
                    {i === 0 ? <View style={s.cover}><Text style={s.coverText}>Cover</Text></View> : null}
                    <TouchableOpacity style={s.photoX} onPress={() => setPhotos((ps) => ps.filter((_, j) => j !== i))} accessibilityLabel="Remove photo">
                      <Ionicons name="close" size={14} color="#fff" />
                    </TouchableOpacity>
                  </View>
                ))}
                {photos.length < MAX_PHOTOS ? (
                  <>
                    <TouchableOpacity style={s.addPhoto} onPress={() => pick(false)} testID="add-photo">
                      <Ionicons name="add" size={24} color={G.green} />
                      <Text style={s.addPhotoText}>Gallery</Text>
                    </TouchableOpacity>
                    {Platform.OS !== "web" ? (
                      <TouchableOpacity style={s.addPhoto} onPress={() => pick(true)}>
                        <Ionicons name="camera-outline" size={22} color={G.green} />
                        <Text style={s.addPhotoText}>Camera</Text>
                      </TouchableOpacity>
                    ) : null}
                  </>
                ) : null}
              </ScrollView>
            )}
          </Section>
        ) : existingPhotos.length ? (
          <Section icon="images-outline" title="Photos">
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
              {existingPhotos.map((p) => <Image key={p.url} source={{ uri: imageUrl(FARMER_URL, p.url) }} style={s.photo} />)}
            </ScrollView>
          </Section>
        ) : null}

        {/* What */}
        <Section icon="leaf-outline" title="What are you selling?">
          {!editing ? (
            <View style={s.chipWrap}>
              {COMMON.map(([n, c]) => {
                const on = form.name === n;
                return (
                  <TouchableOpacity key={n} activeOpacity={0.8}
                    onPress={() => { set("name")(n); setForm((f) => ({ ...f, name: n, category: f.category || c })); }}
                    style={[s.chip, on && s.chipOn]}>
                    {on ? <Ionicons name="checkmark" size={13} color="#fff" /> : null}
                    <Text style={[s.chipText, on && { color: "#fff" }]}>{n}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : null}
          <FormField label="Vegetable name" required value={form.name} onChangeText={set("name")} placeholder="e.g. Carrot" maxLength={60} error={errors.name} testID="veg-name" />
          <SelectField label="Category" value={form.category} options={CATEGORIES} onChange={set("category")} placeholder="Select category" error={errors.category} testID="veg-category" style={{ marginBottom: 0 }} />
        </Section>

        {/* Price & quantity */}
        <Section icon="pricetag-outline" title="Price & quantity">
          <View style={{ flexDirection: "row", gap: 10 }}>
            <FormField style={{ flex: 1 }} label="Price (Rs / kg)" required value={form.price} keyboardType="decimal-pad" maxLength={9}
              onChangeText={(v) => set("price")(v.replace(/[^\d.]/g, ""))} placeholder="250" error={errors.price} testID="veg-price" />
            <FormField style={{ flex: 1 }} label={editing ? "Stock left (kg)" : "Quantity (kg)"} required value={form.quantity} keyboardType="decimal-pad" maxLength={9}
              onChangeText={(v) => set("quantity")(v.replace(/[^\d.]/g, ""))} placeholder="100" error={errors.quantity} testID="veg-qty" />
          </View>
          {fc ? (
            <InfoBanner icon="analytics-outline" tone={marketHint.isOutdated ? "warn" : "success"} style={{ marginBottom: 12 }}>
              {marketHint.isOutdated
                ? `Last ${marketHint.market} ${marketHint.priceType.toLowerCase()} market price: ${formatRs(marketHint.currentPrice)}/kg (week of ${marketHint.dataAsOf}; market data is old).`
                : `${marketHint.market} ${marketHint.priceType.toLowerCase()} forecast next week: ${formatRs(fc.price)}/kg (likely ${formatRs(fc.low)}–${formatRs(fc.high)}).`}
            </InfoBanner>
          ) : null}
          <View style={s.valueBox}>
            <View>
              <Text style={s.valueLabel}>Total stock value</Text>
              <Text style={s.valueHint}>{stockValue ? `${Number(form.quantity).toLocaleString()} kg × ${formatRs(Number(form.price))}` : "Enter price and quantity"}</Text>
            </View>
            <Text style={s.valueAmount}>{stockValue ? formatRs(stockValue) : "—"}</Text>
          </View>
        </Section>

        {/* Harvest & location */}
        <Section icon="calendar-outline" title="Harvest & location">
          <View style={s.dateChips}>
            {[["Today", 0], ["Yesterday", -1], ["2 days ago", -2]].map(([l, d]) => {
              const on = form.harvestDate === todayISO(d);
              return (
                <TouchableOpacity key={l} style={[s.dateChip, on && s.dateChipOn]} onPress={() => set("harvestDate")(todayISO(d))} activeOpacity={0.8}>
                  <Text style={[s.dateChipText, on && { color: "#fff" }]}>{l}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <FormField label="Harvest date" value={form.harvestDate} onChangeText={set("harvestDate")} placeholder="YYYY-MM-DD" maxLength={10} error={errors.harvestDate}
            hint="Within the last 60 days" testID="veg-date" />
          <SelectField label="District" required value={form.district} options={DISTRICTS} onChange={set("district")} placeholder="Select district" searchable error={errors.district} testID="veg-district" style={{ marginBottom: 0 }} />
        </Section>

        {/* Description */}
        <Section icon="document-text-outline" title="Description" note="optional">
          <FormField value={form.description} onChangeText={set("description")} multiline maxLength={500}
            placeholder="e.g. Freshly harvested, grown without pesticides" error={errors.description} hint={`${form.description.length}/500`} style={{ marginBottom: 0 }} />
        </Section>
      </ScrollView>

      {/* Footer */}
      <View style={s.footer}>
        {ready ? (
          <Text style={s.footerSummary} numberOfLines={1}>
            {form.name.trim()} · {Number(form.quantity || 0).toLocaleString()} kg · {formatRs(Number(form.price || 0))}/kg
          </Text>
        ) : null}
        <TouchableOpacity style={[s.primary, saving && { opacity: 0.6 }]} onPress={submit} disabled={saving} testID="publish-listing" activeOpacity={0.88}>
          {saving ? <ActivityIndicator color="#fff" /> : (
            <>
              <Ionicons name={editing ? "save-outline" : "cloud-upload-outline"} size={19} color="#fff" />
              <Text style={s.primaryText}>{editing ? "Save changes" : "Publish listing"}</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const G = { bg: "#F3F7F4", card: "#FFFFFF", line: "#E3ECE6", soft: "#F2F8F4", text: "#13261C", sub: "#5F7468", muted: "#8A9C91", green: "#1F6A45", dark: "#0F3322" };

const s = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingTop: Platform.OS === "ios" ? 56 : 44, paddingBottom: 20, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  backBtn: { width: 40, height: 40, borderRadius: 13, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center" },
  title: { fontFamily: fonts.bold, fontSize: 19, color: "#fff" },
  subtitle: { fontFamily: fonts.regular, fontSize: 12, color: "rgba(230,246,236,0.85)", marginTop: 1 },
  headerBadge: { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center" },

  card: { backgroundColor: G.card, borderRadius: 18, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: G.line, ...shadow.soft },
  cardHead: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14 },
  cardIcon: { width: 32, height: 32, borderRadius: 10, backgroundColor: "#E3F4EA", alignItems: "center", justifyContent: "center" },
  cardTitle: { flex: 1, fontFamily: fonts.bold, fontSize: 15, color: G.text },
  cardNote: { fontFamily: fonts.medium, fontSize: 11.5, color: G.muted },

  dropZone: { alignItems: "center", paddingVertical: 22, borderRadius: 14, borderWidth: 1.5, borderStyle: "dashed", borderColor: "#B9D9C6", backgroundColor: G.soft },
  dropIcon: { width: 54, height: 54, borderRadius: 27, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", marginBottom: 8 },
  dropTitle: { fontFamily: fonts.bold, fontSize: 14, color: G.text },
  dropText: { fontFamily: fonts.regular, fontSize: 12, color: G.sub, marginTop: 2 },
  dropBtn: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: G.green, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 999 },
  dropBtnGhost: { backgroundColor: "#fff", borderWidth: 1, borderColor: "#B9D9C6" },
  dropBtnText: { fontFamily: fonts.semibold, fontSize: 13, color: "#fff" },

  photo: { width: 96, height: 96, borderRadius: 14, overflow: "hidden", backgroundColor: G.soft },
  photoCover: { borderWidth: 2, borderColor: G.green },
  cover: { position: "absolute", left: 6, bottom: 6, backgroundColor: G.green, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 },
  coverText: { color: "#fff", fontSize: 10, fontFamily: fonts.semibold },
  photoX: { position: "absolute", top: 6, right: 6, width: 22, height: 22, borderRadius: 11, backgroundColor: "rgba(0,0,0,0.6)", alignItems: "center", justifyContent: "center" },
  addPhoto: { width: 96, height: 96, borderRadius: 14, borderWidth: 1.5, borderStyle: "dashed", borderColor: "#B9D9C6", alignItems: "center", justifyContent: "center", backgroundColor: G.soft },
  addPhotoText: { fontFamily: fonts.semibold, fontSize: 12, color: G.green, marginTop: 2 },

  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 },
  chip: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: G.soft, borderWidth: 1, borderColor: G.line },
  chipOn: { backgroundColor: G.green, borderColor: G.green },
  chipText: { fontFamily: fonts.semibold, fontSize: 12.5, color: G.sub },

  valueBox: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: G.soft, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, borderWidth: 1, borderColor: G.line },
  valueLabel: { fontFamily: fonts.semibold, fontSize: 12.5, color: G.sub },
  valueHint: { fontFamily: fonts.regular, fontSize: 11.5, color: G.muted, marginTop: 1 },
  valueAmount: { fontFamily: fonts.extrabold, fontSize: 18, color: G.green },

  dateChips: { flexDirection: "row", gap: 8, marginBottom: 12 },
  dateChip: { flex: 1, alignItems: "center", paddingVertical: 9, borderRadius: 12, backgroundColor: G.soft, borderWidth: 1, borderColor: G.line },
  dateChipOn: { backgroundColor: G.green, borderColor: G.green },
  dateChipText: { fontFamily: fonts.semibold, fontSize: 12.5, color: G.sub },

  footer: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 26, backgroundColor: "#fff", borderTopWidth: 1, borderTopColor: G.line, ...shadow.card },
  footerSummary: { fontFamily: fonts.medium, fontSize: 12, color: G.sub, textAlign: "center", marginBottom: 8 },
  primary: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: G.green, borderRadius: 14, paddingVertical: 15 },
  primaryText: { color: "#fff", fontFamily: fonts.bold, fontSize: 15.5 },
});
