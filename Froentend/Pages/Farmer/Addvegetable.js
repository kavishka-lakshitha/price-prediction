// Pages/Farmer/Addvegetable.js — create a listing, or edit one (route param `listing`).
// Every field is validated as you go (utils/validation.js, the same rules as the server).
// Photos are optional (max 5, jpg/png/webp, ≤5 MB each — enforced by the server too).
import React, { useEffect, useMemo, useState } from "react";
import {
  View, Text, TouchableOpacity, ScrollView, StyleSheet, Image, StatusBar, KeyboardAvoidingView, Platform, ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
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
        added.push({ uri: a.uri, file: a.file, type: mime, name: a.fileName || `photo-${Date.now()}-${added.length}.${ext}` });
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

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <StatusBar barStyle="dark-content" />
      <View style={s.header}>
        <TouchableOpacity onPress={goBack} style={s.iconBtn} accessibilityLabel="Back"><Ionicons name="arrow-back" size={20} color={colors.textStrong} /></TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>{editing ? "Edit listing" : "List a vegetable"}</Text>
          <Text style={s.subtitle}>{editing ? "Update price, stock or details" : "Buyers see it as soon as you publish"}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 130 }} keyboardShouldPersistTaps="handled">
        {/* Photos */}
        {!editing ? (
          <View style={s.card}>
            <Text style={s.cardTitle}>Photos <Text style={s.optional}>(optional, up to 5)</Text></Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
              {photos.map((p, i) => (
                <View key={p.uri} style={s.photo}>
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
                    <Ionicons name="images-outline" size={24} color={colors.green600} />
                    <Text style={s.addPhotoText}>Gallery</Text>
                  </TouchableOpacity>
                  {Platform.OS !== "web" ? (
                    <TouchableOpacity style={s.addPhoto} onPress={() => pick(true)}>
                      <Ionicons name="camera-outline" size={24} color={colors.green600} />
                      <Text style={s.addPhotoText}>Camera</Text>
                    </TouchableOpacity>
                  ) : null}
                </>
              ) : null}
            </ScrollView>
            <Text style={s.small}>Tip: natural light and the full batch in view help buyers decide faster.</Text>
          </View>
        ) : existingPhotos.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, marginBottom: spacing.md }}>
            {existingPhotos.map((p) => <Image key={p.url} source={{ uri: imageUrl(FARMER_URL, p.url) }} style={[s.photo, { width: 72, height: 72 }]} />)}
          </ScrollView>
        ) : null}

        {/* Details */}
        <View style={s.card}>
          <Text style={s.cardTitle}>Details</Text>
          <FormField label="Vegetable name" required value={form.name} onChangeText={set("name")} placeholder="e.g. Carrot" maxLength={60} error={errors.name} testID="veg-name" />
          {!editing ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: spacing.md, marginTop: -6 }}>
              {COMMON.map(([n, c]) => (
                <TouchableOpacity key={n} onPress={() => { set("name")(n); setForm((f) => ({ ...f, name: n, category: f.category || c })); }}
                  style={[s.chip, form.name === n && s.chipOn]}>
                  <Text style={[s.chipText, form.name === n && { color: "#fff" }]}>{n}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          ) : null}
          <SelectField label="Category" value={form.category} options={CATEGORIES} onChange={set("category")} placeholder="Select category" error={errors.category} testID="veg-category" />
          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            <FormField style={{ flex: 1 }} label="Price (Rs / kg)" required value={form.price} keyboardType="decimal-pad" maxLength={9}
              onChangeText={(v) => set("price")(v.replace(/[^\d.]/g, ""))} placeholder="250" error={errors.price} testID="veg-price" />
            <FormField style={{ flex: 1 }} label={editing ? "Stock left (kg)" : "Quantity (kg)"} required value={form.quantity} keyboardType="decimal-pad" maxLength={9}
              onChangeText={(v) => set("quantity")(v.replace(/[^\d.]/g, ""))} placeholder="100" error={errors.quantity} testID="veg-qty" />
          </View>
          {fc ? (
            <InfoBanner icon="analytics-outline" tone={marketHint.isOutdated ? "warn" : "success"} style={{ marginTop: -4, marginBottom: spacing.md }}>
              {marketHint.isOutdated
                ? `Last ${marketHint.market} ${marketHint.priceType.toLowerCase()} market price: ${formatRs(marketHint.currentPrice)}/kg (week of ${marketHint.dataAsOf}; market data is old).`
                : `${marketHint.market} ${marketHint.priceType.toLowerCase()} forecast next week: ${formatRs(fc.price)}/kg (likely ${formatRs(fc.low)}–${formatRs(fc.high)}).`}
            </InfoBanner>
          ) : null}
          {form.price && is.price(form.price) && form.quantity && Number(form.quantity) > 0 ? (
            <Text style={[s.small, { marginTop: -6, marginBottom: spacing.md }]}>Stock value: {formatRs(Number(form.price) * Number(form.quantity))}</Text>
          ) : null}
          <FormField label="Harvest date" value={form.harvestDate} onChangeText={set("harvestDate")} placeholder="YYYY-MM-DD" maxLength={10} error={errors.harvestDate}
            hint="Within the last 60 days" testID="veg-date" />
          <View style={{ flexDirection: "row", gap: 8, marginTop: -6, marginBottom: spacing.md }}>
            {[["Today", 0], ["Yesterday", -1], ["2 days ago", -2]].map(([l, d]) => (
              <TouchableOpacity key={l} style={[s.chip, form.harvestDate === todayISO(d) && s.chipOn]} onPress={() => set("harvestDate")(todayISO(d))}>
                <Text style={[s.chipText, form.harvestDate === todayISO(d) && { color: "#fff" }]}>{l}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <SelectField label="District" required value={form.district} options={DISTRICTS} onChange={set("district")} placeholder="Select district" searchable error={errors.district} testID="veg-district" />
          <FormField label="Description (optional)" value={form.description} onChangeText={set("description")} multiline maxLength={500}
            placeholder="e.g. Freshly harvested, grown without pesticides" error={errors.description} hint={`${form.description.length}/500`} style={{ marginBottom: 0 }} />
        </View>
      </ScrollView>

      <View style={s.footer}>
        <TouchableOpacity style={[s.primary, saving && { opacity: 0.6 }]} onPress={submit} disabled={saving} testID="publish-listing">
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

const s = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: 52, paddingBottom: spacing.sm },
  iconBtn: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center", ...shadow.soft },
  title: { fontFamily: fonts.bold, fontSize: 20, color: colors.textDark },
  subtitle: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.textSub },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.md, ...shadow.soft },
  cardTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.textDark, marginBottom: spacing.sm },
  optional: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted },
  photo: { width: 92, height: 92, borderRadius: radius.md, overflow: "hidden", backgroundColor: colors.green50 },
  cover: { position: "absolute", left: 6, bottom: 6, backgroundColor: "rgba(0,0,0,0.55)", borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  coverText: { color: "#fff", fontSize: 10, fontFamily: fonts.semibold },
  photoX: { position: "absolute", top: 5, right: 5, width: 22, height: 22, borderRadius: 11, backgroundColor: "rgba(0,0,0,0.6)", alignItems: "center", justifyContent: "center" },
  addPhoto: { width: 92, height: 92, borderRadius: radius.md, borderWidth: 1.5, borderStyle: "dashed", borderColor: colors.green300, alignItems: "center", justifyContent: "center", backgroundColor: colors.green50 },
  addPhotoText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.green700, marginTop: 4 },
  small: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.textMuted, marginTop: spacing.xs },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: colors.green50, borderWidth: 1, borderColor: colors.green200 },
  chipOn: { backgroundColor: colors.green600, borderColor: colors.green600 },
  chipText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.green700 },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, padding: spacing.lg, paddingBottom: 28, backgroundColor: colors.surface, ...shadow.card },
  primary: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: colors.green600, borderRadius: radius.md, paddingVertical: 16 },
  primaryText: { color: "#fff", fontFamily: fonts.bold, fontSize: 15.5 },
});
