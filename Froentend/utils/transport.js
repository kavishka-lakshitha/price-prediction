// utils/transport.js — small helpers shared by the Find Transport and My Transport screens.
import { Linking } from "react-native";

export const VEHICLE_TYPES = ["Three-wheeler", "Mini truck", "Lorry", "Large lorry", "Refrigerated truck"];

export const VEHICLE_ICON = {
  "Three-wheeler": "rickshaw",
  "Mini truck": "truck-outline",
  Lorry: "truck",
  "Large lorry": "truck-trailer",
  "Refrigerated truck": "truck-snowflake",
};

export const TRANSPORT_STATUS = {
  Requested: { label: "Requested", color: "#8D6E00", bg: "#FFF8E1", icon: "clock-outline", hint: "Call the driver to confirm" },
  Confirmed: { label: "Confirmed", color: "#1B5E20", bg: "#E8F5E9", icon: "check-circle-outline", hint: "Driver agreed to the trip" },
  Completed: { label: "Completed", color: "#1565C0", bg: "#E3F2FD", icon: "truck-check-outline", hint: "Delivered" },
  Cancelled: { label: "Cancelled", color: "#C62828", bg: "#FDECEA", icon: "close-circle-outline", hint: "Not going ahead" },
};

/** 0771234567 / +94771234567 → 94771234567 (WhatsApp wants the country code, no +). */
export const intlMobile = (m) => {
  const d = String(m || "").replace(/\D/g, "");
  if (d.startsWith("94")) return d;
  if (d.startsWith("0")) return "94" + d.slice(1);
  return "94" + d;
};

export const callDriver = (mobile) => Linking.openURL(`tel:${String(mobile || "").replace(/\s/g, "")}`);

/** Opens WhatsApp with a ready-made message; falls back to the WhatsApp website. */
export async function whatsappDriver(mobile, text) {
  const phone = intlMobile(mobile);
  const msg = encodeURIComponent(text || "");
  const app = `whatsapp://send?phone=${phone}&text=${msg}`;
  try {
    if (await Linking.canOpenURL(app)) return Linking.openURL(app);
  } catch {}
  return Linking.openURL(`https://wa.me/${phone}?text=${msg}`);
}

/** Google Maps driving directions from the farm to the drop-off (opens the Maps app on Android). */
export const openRoute = (from, to) =>
  Linking.openURL(
    `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(from + ", Sri Lanka")}` +
    `&destination=${encodeURIComponent(to + ", Sri Lanka")}&travelmode=driving`
  );

export const bookingMessage = ({ driverName, produce, loadKg, pickup, drop, date }) =>
  `Hello ${driverName || ""}, I am a farmer using FreshLanka. ` +
  `Can you carry ${loadKg ? loadKg + " kg of " : ""}${produce || "vegetables"} ` +
  `from ${pickup} to ${drop}${date ? " on " + date : ""}? Please let me know your price. Thank you!`;

/** WhatsApp text with the driver's Accept / Decline link (the booking updates by itself). */
export const driverLinkMessage = (base, link) =>
  `${base}

Please tap this link to ACCEPT or DECLINE the trip (no app needed):
${link}`;

/** Opens a ride app link (PickMe Truck / Uber). Web links open the app when it is installed. */
export const openRideApp = (url) => Linking.openURL(url);

export const isoDay = (offset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

export const prettyDay = (iso) => {
  if (!iso) return "";
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
};
