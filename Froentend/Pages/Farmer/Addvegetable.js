import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
  Image,
  Alert,
} from "react-native";
import { AS } from "./Addvegetablestyles";
import {
  MaterialCommunityIcons,
  MaterialIcons,
  Ionicons,
  Feather,
} from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import {
  useFonts,
  Poppins_400Regular,
  Poppins_600SemiBold,
  Poppins_700Bold,
  Poppins_800ExtraBold,
} from "@expo-google-fonts/poppins";
import { FARMER_URL } from "../../config";

const MAX_PHOTOS = 5;

const CATEGORIES = [
  "Fruit Vegetables",
  "Leafy Greens",
  "Root Vegetables",
  "Bulb Vegetables",
  "Other",
];

const DISTRICTS = [
  "Colombo", "Kandy", "Galle", "Jaffna", "Kurunegala",
  "Nuwara Eliya", "Badulla", "Matara", "Ratnapura", "Anuradhapura",
  "Gampaha", "Kalutara", "Matale", "Hambantota", "Trincomalee",
  "Batticaloa", "Ampara", "Polonnaruwa", "Kegalle", "Moneragala",
];

function Dropdown({ label, value, options, onSelect }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ zIndex: open ? 99 : 1 }}>
      <TouchableOpacity
        style={AS.dropdownBtn}
        activeOpacity={0.8}
        onPress={() => setOpen(!open)}
      >
        <Text style={[AS.dropdownBtnText, !value && { color: "#b0c8b0" }]}>
          {value || `Select ${label}`}
        </Text>
        <MaterialIcons
          name={open ? "keyboard-arrow-up" : "keyboard-arrow-down"}
          size={20} color="#7a9e76"
        />
      </TouchableOpacity>
      {open && (
        <View style={AS.dropdownList}>
          {options.map((opt, i) => (
            <TouchableOpacity
              key={i}
              style={[AS.dropdownItem, i === options.length - 1 && { borderBottomWidth: 0 }]}
              onPress={() => { onSelect(opt); setOpen(false); }}
            >
              <Text style={[AS.dropdownItemText, value === opt && { color: "#2d7a4f", fontFamily: "Poppins_700Bold" }]}>
                {opt}
              </Text>
              {value === opt && <MaterialIcons name="check" size={16} color="#2d7a4f" />}
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

function FieldLabel({ text }) {
  return <Text style={AS.fieldLabel}>{text}</Text>;
}

function PhotoUploader({ photos, onAdd, onRemove, onSetPrimary }) {
  return (
    <View>
      <View style={AS.photoInfoBar}>
        <Feather name="info" size={13} color="#7a9e76" />
        <Text style={AS.photoInfoText}>
          First photo is your cover. Up to {MAX_PHOTOS} photos.
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={AS.photoRow}
      >
        {photos.map((uri, index) => (
          <View key={uri} style={AS.photoThumbWrap}>
            <Image source={{ uri }} style={AS.photoThumb} resizeMode="cover" />
            {index === 0 && (
              <View style={AS.photoPrimaryBadge}>
                <Text style={AS.photoPrimaryBadgeText}>COVER</Text>
              </View>
            )}
            <TouchableOpacity
              style={AS.photoRemoveBtn}
              onPress={() => onRemove(index)}
              hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
            >
              <MaterialIcons name="close" size={12} color="#fff" />
            </TouchableOpacity>
            {index !== 0 && (
              <TouchableOpacity
                style={AS.photoStarBtn}
                onPress={() => onSetPrimary(index)}
                hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
              >
                <MaterialIcons name="star-outline" size={14} color="#fff" />
              </TouchableOpacity>
            )}
          </View>
        ))}

        {photos.length < MAX_PHOTOS && (
          <TouchableOpacity
            style={[AS.photoAddSlot, photos.length === 0 && AS.photoAddSlotPrimary]}
            activeOpacity={0.75}
            onPress={onAdd}
          >
            <View style={AS.photoAddSlotInner}>
              <View style={AS.photoAddIcon}>
                <MaterialCommunityIcons name="camera-plus-outline" size={26} color="#2d7a4f" />
              </View>
              <Text style={AS.photoAddSlotLabel}>
                {photos.length === 0 ? "Add Cover Photo" : "Add Photo"}
              </Text>
              <Text style={AS.photoAddSlotCount}>
                {photos.length}/{MAX_PHOTOS}
              </Text>
            </View>
          </TouchableOpacity>
        )}
      </ScrollView>

      {photos.length === 0 && (
        <View style={AS.photoTipsBox}>
          <Text style={AS.photoTipsTitle}>📸 Photo tips</Text>
          <Text style={AS.photoTipItem}>• Use natural light for best results</Text>
          <Text style={AS.photoTipItem}>• Show the full batch, not just one piece</Text>
          <Text style={AS.photoTipItem}>• Include a weight reference if possible</Text>
        </View>
      )}
    </View>
  );
}

export default function AddVegetable({ navigation, route }) {
  const [fontsLoaded] = useFonts({
    Poppins_400Regular,
    Poppins_600SemiBold,
    Poppins_700Bold,
    Poppins_800ExtraBold,
  });

  const [form, setForm] = useState({
    name:        "",
    category:    "",
    price:       "",
    quantity:    "",
    harvestDate: "",
    district:    "",
    description: "",
  });

  const [photos, setPhotos]         = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const set = (key, val) => setForm(prev => ({ ...prev, [key]: val }));

  const handleAddPhoto = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission needed", "Please allow photo access in your device settings.");
      return;
    }
    Alert.alert(
      "Add Photo", "Choose a source",
      [
        { text: "📷  Take Photo",          onPress: () => pickFromCamera()  },
        { text: "🖼️  Choose from Library", onPress: () => pickFromLibrary() },
        { text: "Cancel", style: "cancel" },
      ],
      { cancelable: true }
    );
  };

  // ✅ FIXED: replaced deprecated ImagePicker.MediaTypeOptions.Images
  const pickFromLibrary = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: MAX_PHOTOS - photos.length,
      quality: 0.85,
      exif: false,
    });
    if (!result.canceled && result.assets?.length) {
      const uris = result.assets.map(a => a.uri);
      setPhotos(prev => [...prev, ...uris].slice(0, MAX_PHOTOS));
    }
  };

  const pickFromCamera = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Camera permission needed", "Please enable camera access in settings.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.85, exif: false });
    if (!result.canceled && result.assets?.[0]) {
      setPhotos(prev => [...prev, result.assets[0].uri].slice(0, MAX_PHOTOS));
    }
  };

  const handleRemovePhoto = (index) => setPhotos(prev => prev.filter((_, i) => i !== index));
  const handleSetPrimary  = (index) => setPhotos(prev => {
    const next = [...prev];
    const [picked] = next.splice(index, 1);
    next.unshift(picked);
    return next;
  });

  const handleSubmit = async () => {
    if (!form.name || !form.price || !form.quantity || !form.district) {
      Alert.alert("Missing details", "Please fill in name, price, quantity and district.");
      return;
    }

    if (isNaN(parseFloat(form.price)) || isNaN(parseFloat(form.quantity))) {
      Alert.alert("Invalid values", "Price and quantity must be valid numbers.");
      return;
    }

    setSubmitting(true);

    try {
      const farmerId = route?.params?.farmerId
        || route?.params?.id
        || route?.params?.farmer_id;
      const token = route?.params?.token || "";

      if (!farmerId) {
        setSubmitting(false);
        Alert.alert("Session expired", "Please sign in again to add a listing.");
        return;
      }

      const formData = new FormData();
      formData.append("farmer_id",    String(farmerId));
      formData.append("name",         form.name);
      formData.append("category",     form.category);
      formData.append("price",        form.price);
      formData.append("quantity",     form.quantity);
      formData.append("harvest_date", form.harvestDate);
      formData.append("district",     form.district);
      formData.append("description",  form.description);

      photos.forEach((uri, idx) => {
        const base   = (uri.split("?")[0].split("/").pop()) || `photo-${idx}`;
        const hasExt = /\.(jpe?g|png|webp)$/i.test(base);
        const ext    = hasExt ? base.split(".").pop().toLowerCase() : "jpg";
        const type   = ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
        const name   = hasExt ? base : `${base}.jpg`;
        formData.append("photos", { uri, name, type });
      });

      const res = await fetch(`${FARMER_URL}/api/vegetables`, {
        method:  "POST",
        headers: {
          "Authorization": "Bearer " + token,
          "ngrok-skip-browser-warning": "true",
        },
        body: formData,
      });

      const text = await res.text();
      let data;
      try { data = JSON.parse(text); } catch { data = null; }

      if (!data) {
        Alert.alert("Server error", `Unexpected response (${res.status}). Please try again.`);
        return;
      }

      if (res.ok && data.success) {
        Alert.alert(
          "Success! 🎉",
          "Your vegetable listing is now live for buyers!",
          [{ text: "OK", onPress: () => navigation.goBack() }]
        );
      } else {
        Alert.alert("Error", data.error || "Something went wrong.");
      }
    } catch (err) {
      console.error("Submit error:", err);
      Alert.alert("Error", "Could not connect to server. Check your connection.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!fontsLoaded) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#faf8f4" }}>
        <ActivityIndicator size="large" color="#2d7a4f" />
      </View>
    );
  }

  return (
    <View style={AS.root}>
      <StatusBar barStyle="light-content" backgroundColor="#1a4a2e" />

      <View style={AS.header}>
        <TouchableOpacity style={AS.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color="rgba(255,255,255,0.8)" />
          <Text style={AS.backText}>Back</Text>
        </TouchableOpacity>
        <Text style={AS.headerTitle}>List a Vegetable</Text>
        <Text style={AS.headerSub}>Fill in details to publish your listing</Text>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          style={AS.scroll}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={AS.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Photos */}
          <View style={AS.field}>
            <FieldLabel text="PHOTOS" />
            <PhotoUploader
              photos={photos}
              onAdd={handleAddPhoto}
              onRemove={handleRemovePhoto}
              onSetPrimary={handleSetPrimary}
            />
          </View>

          {/* Vegetable Name */}
          <View style={AS.field}>
            <FieldLabel text="VEGETABLE NAME" />
            <View style={AS.inputWrapper}>
              <MaterialCommunityIcons name="sprout-outline" size={18} color="#7a9e76" style={{ marginRight: 8 }} />
              <TextInput
                style={AS.input}
                placeholder="e.g. Tomato"
                placeholderTextColor="#b0c8b0"
                value={form.name}
                onChangeText={v => set("name", v)}
              />
            </View>
          </View>

          {/* Category */}
          <View style={AS.field}>
            <FieldLabel text="CATEGORY" />
            <Dropdown label="Category" value={form.category} options={CATEGORIES} onSelect={v => set("category", v)} />
          </View>

          {/* Price + Quantity */}
          <View style={AS.fieldRow}>
            <View style={[AS.field, { flex: 1 }]}>
              <FieldLabel text="PRICE (RS/KG)" />
              <View style={AS.inputWrapper}>
                <MaterialCommunityIcons name="tag-outline" size={18} color="#7a9e76" style={{ marginRight: 8 }} />
                <TextInput
                  style={AS.input}
                  placeholder="200"
                  placeholderTextColor="#b0c8b0"
                  value={form.price}
                  onChangeText={v => set("price", v)}
                  keyboardType="numeric"
                />
              </View>
            </View>
            <View style={[AS.field, { flex: 1 }]}>
              <FieldLabel text="QUANTITY (KG)" />
              <View style={AS.inputWrapper}>
                <MaterialCommunityIcons name="weight-kilogram" size={18} color="#7a9e76" style={{ marginRight: 8 }} />
                <TextInput
                  style={AS.input}
                  placeholder="50"
                  placeholderTextColor="#b0c8b0"
                  value={form.quantity}
                  onChangeText={v => set("quantity", v)}
                  keyboardType="numeric"
                />
              </View>
            </View>
          </View>

          {/* Harvest Date */}
          <View style={AS.field}>
            <FieldLabel text="HARVEST DATE" />
            <View style={AS.inputWrapper}>
              <MaterialCommunityIcons name="calendar-outline" size={18} color="#7a9e76" style={{ marginRight: 8 }} />
              <TextInput
                style={AS.input}
                placeholder="e.g. 2026-04-20"
                placeholderTextColor="#b0c8b0"
                value={form.harvestDate}
                onChangeText={v => set("harvestDate", v)}
              />
            </View>
          </View>

          {/* District */}
          <View style={AS.field}>
            <FieldLabel text="DISTRICT" />
            <Dropdown label="District" value={form.district} options={DISTRICTS} onSelect={v => set("district", v)} />
          </View>

          {/* Description */}
          <View style={AS.field}>
            <FieldLabel text="DESCRIPTION (OPTIONAL)" />
            <View style={AS.textAreaWrapper}>
              <TextInput
                style={AS.textArea}
                placeholder="e.g. Freshly harvested, organic, no pesticides..."
                placeholderTextColor="#b0c8b0"
                value={form.description}
                onChangeText={v => set("description", v)}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
              />
            </View>
          </View>

          {/* Submit Button */}
          <TouchableOpacity
            style={[AS.submitBtn, submitting && { opacity: 0.7 }]}
            activeOpacity={0.88}
            onPress={handleSubmit}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#fff" style={{ marginRight: 8 }} />
            ) : (
              <MaterialIcons name="check-circle-outline" size={20} color="#fff" style={{ marginRight: 8 }} />
            )}
            <Text style={AS.submitBtnText}>
              {submitting ? "Publishing..." : "Publish Listing"}
            </Text>
          </TouchableOpacity>

          <Text style={AS.submitHint}>Your listing will go live instantly.</Text>

        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}