// Pages/Buyer/PaymentScreen.js — Checkout (route name "Checkout").
// 1. Buyer confirms delivery address, mobile and payment method (validated here).
// 2. POST /orders/checkout places every item in ONE server transaction.
// 3. Cash on Delivery -> done.  PayHere -> the server gives a signed payment link
//    that opens PayHere's secure page; the app never handles card numbers.
import React, { useState } from "react";
import { View, TouchableOpacity, StyleSheet, ScrollView, StatusBar, KeyboardAvoidingView, Platform, Linking } from "react-native";
import { Text } from "../../i18n/autoTranslate"; // shows the text in Sinhala when Sinhala is selected
import { Ionicons } from "@expo/vector-icons";
import buyerTheme from "../../theme/buyer";
import { useCart } from "../../context/CartContext";
import { useSession } from "../../context/AuthContext";
import { useFeedback, FormField, InfoBanner } from "../../components/feedback";
import { buyerApi } from "../../services/api";
import { is, msg, collect, normalizeMobile, formatRs } from "../../utils/validation";

const { colors, spacing, radius, fonts, shadow } = buyerTheme;

const METHODS = [
  { id: "COD", title: "Cash on Delivery", sub: "Pay the farmer when your order arrives", icon: "cash-outline" },
  { id: "PayHere", title: "Pay online with PayHere", sub: "Visa, Mastercard, Amex, eZ Cash, mCash — secure PayHere page", icon: "card-outline" },
];

export default function Checkout({ navigation, route }) {
  const cart = useCart();
  const session = useSession(route);
  const { toast } = useFeedback();
  const buyNow = !!route?.params?.buyNow;
  const items = buyNow ? route.params.items || [] : cart.items;

  const [address, setAddress] = useState("");
  const [mobile, setMobile] = useState(session.user?.mobile || "");
  const [note, setNote] = useState("");
  const [method, setMethod] = useState("COD");
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [problem, setProblem] = useState("");

  const total = Math.round(items.reduce((sum, i) => sum + Number(i.price) * Number(i.quantity), 0) * 100) / 100;

  function validate() {
    const e = collect([
      ["address", is.address(address), msg.address],
      ["mobile", is.mobile(mobile), msg.mobile],
      ["note", note.trim().length <= 300, "The note can be at most 300 characters."],
    ]);
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function placeOrder() {
    setProblem("");
    if (!items.length) { toast("Your cart is empty.", "error"); return; }
    if (!validate()) { toast("Please fix the highlighted fields.", "error"); return; }
    if (!session.token) { toast("Please sign in again to place an order.", "error"); return; }

    setSubmitting(true);
    try {
      const res = await buyerApi.post("/orders/checkout", {
        items: items.map((i) => ({ vegetable_id: i.vegetable_id, quantity: Number(i.quantity) })),
        delivery_address: address.trim(),
        contact_mobile: normalizeMobile(mobile),
        payment_method: method,
        note: note.trim(),
      }, { token: session.token });

      const order = res.data;
      if (!buyNow) cart.clear();

      let paymentError = null;
      if (method === "PayHere") {
        try {
          const pay = await buyerApi.post("/payments/payhere/start", { checkout_ref: order.checkout_ref }, { token: session.token });
          await Linking.openURL(pay.data.checkoutUrl);
        } catch (e) {
          paymentError = e.message;
        }
      }
      navigation.reset({
        index: 1,
        routes: [
          { name: "Buyerhome", params: { token: session.token, buyerId: session.buyerId, id: session.buyerId, firstName: session.user?.first_name, lastName: session.user?.last_name, district: session.district } },
          { name: "PaymentSuccess", params: { checkoutRef: order.checkout_ref, total: order.total, method, orderCount: order.orders.length, paymentError } },
        ],
      });
    } catch (e) {
      if (e.status === 409 && e.data?.problems) {
        // Stock changed since the item was added: update the cart and explain
        if (!buyNow) cart.applyAvailability(e.data.problems);
        setProblem(e.data.problems.map((p) => p.error).join("\n"));
      } else if (e.fields) {
        setErrors({ address: e.fields.delivery_address, mobile: e.fields.contact_mobile, note: e.fields.note });
        setProblem(e.message);
      } else {
        setProblem(e.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <StatusBar barStyle="dark-content" />
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.iconBtn} accessibilityLabel="Back">
          <Ionicons name="arrow-back" size={20} color={colors.textDark} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>Checkout</Text>
          <Text style={s.subtitle}>{items.length} item{items.length === 1 ? "" : "s"} · {formatRs(total)}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 140 }} keyboardShouldPersistTaps="handled">
        {/* Order summary */}
        <Text style={s.section}>ORDER SUMMARY</Text>
        <View style={s.card}>
          {items.map((i, idx) => (
            <View key={i.vegetable_id} style={[s.itemRow, idx > 0 && s.itemBorder]}>
              <View style={{ flex: 1 }}>
                <Text style={s.itemName}>{i.name}</Text>
                <Text style={s.itemMeta}>{i.quantity} kg × {formatRs(i.price)} · {i.farm_name || "Farmer"}</Text>
              </View>
              <Text style={s.itemTotal}>{formatRs(i.price * i.quantity)}</Text>
            </View>
          ))}
          <View style={[s.itemRow, s.itemBorder]}>
            <Text style={[s.itemName, { flex: 1 }]}>Total</Text>
            <Text style={[s.itemTotal, { fontSize: 18 }]}>{formatRs(total)}</Text>
          </View>
          <Text style={s.small}>Delivery is arranged directly with each farmer. Final prices are confirmed by the server when you place the order.</Text>
        </View>

        {/* Delivery */}
        <Text style={s.section}>DELIVERY DETAILS</Text>
        <View style={s.card}>
          <FormField label="Delivery address" required value={address} testID="checkout-address"
            onChangeText={(v) => { setAddress(v); if (errors.address) setErrors({ ...errors, address: null }); }}
            placeholder="House no, street, city" multiline maxLength={300} error={errors.address}
            hint={`${address.trim().length}/300`} />
          <FormField label="Contact mobile" required value={mobile} testID="checkout-mobile"
            onChangeText={(v) => { setMobile(v.replace(/[^\d+\s-]/g, "")); if (errors.mobile) setErrors({ ...errors, mobile: null }); }}
            placeholder="07X XXX XXXX" keyboardType="phone-pad" maxLength={15} error={errors.mobile} />
          <FormField label="Note to the farmer (optional)" value={note} onChangeText={setNote}
            placeholder="e.g. Deliver before 10 am" maxLength={300} error={errors.note} style={{ marginBottom: 0 }} />
        </View>

        {/* Payment */}
        <Text style={s.section}>PAYMENT METHOD</Text>
        {METHODS.map((m) => (
          <TouchableOpacity key={m.id} onPress={() => setMethod(m.id)} activeOpacity={0.85} testID={`pay-${m.id}`}
            style={[s.method, method === m.id && s.methodActive]} accessibilityRole="radio" accessibilityState={{ checked: method === m.id }}>
            <View style={[s.methodIcon, method === m.id && { backgroundColor: colors.green600 }]}>
              <Ionicons name={m.icon} size={20} color={method === m.id ? "#fff" : colors.green700} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.methodTitle}>{m.title}</Text>
              <Text style={s.methodSub}>{m.sub}</Text>
            </View>
            <Ionicons name={method === m.id ? "radio-button-on" : "radio-button-off"} size={22} color={method === m.id ? colors.green600 : colors.textLight} />
          </TouchableOpacity>
        ))}
        {method === "PayHere" ? (
          <InfoBanner icon="lock-closed-outline" style={{ marginTop: spacing.xs }}>
            You will be taken to PayHere's secure page to pay. FreshLanka never sees your card details.
          </InfoBanner>
        ) : null}

        {problem ? <InfoBanner tone="error" icon="alert-circle-outline" style={{ marginTop: spacing.md }}>{problem}</InfoBanner> : null}
      </ScrollView>

      <View style={s.footer}>
        <TouchableOpacity style={[s.primaryBtn, (submitting || !items.length) && { opacity: 0.6 }]} disabled={submitting || !items.length} onPress={placeOrder} testID="place-order">
          {submitting ? <Text style={s.primaryText}>Placing order…</Text> : (
            <>
              <Ionicons name={method === "COD" ? "checkmark-circle-outline" : "lock-closed-outline"} size={19} color="#fff" />
              <Text style={s.primaryText}>{method === "COD" ? "Place order" : "Place order & pay"} · {formatRs(total)}</Text>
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
  section: { fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 1, color: colors.textMuted, marginTop: spacing.md, marginBottom: spacing.xs },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, ...shadow.soft },
  itemRow: { flexDirection: "row", alignItems: "center", paddingVertical: 10 },
  itemBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider },
  itemName: { fontFamily: fonts.semibold, fontSize: 14, color: colors.textDark },
  itemMeta: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSub },
  itemTotal: { fontFamily: fonts.bold, fontSize: 14.5, color: colors.green700 },
  small: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.textMuted, marginTop: 6, lineHeight: 16 },
  method: { flexDirection: "row", alignItems: "center", gap: spacing.sm, backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.xs, borderWidth: 1.5, borderColor: "transparent", ...shadow.soft },
  methodActive: { borderColor: colors.green600, backgroundColor: colors.green50 },
  methodIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.green100, alignItems: "center", justifyContent: "center" },
  methodTitle: { fontFamily: fonts.semibold, fontSize: 14.5, color: colors.textDark },
  methodSub: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSub },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, padding: spacing.lg, paddingBottom: 28, backgroundColor: colors.surface, ...shadow.card },
  primaryBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: colors.green600, borderRadius: radius.md, paddingVertical: 16 },
  primaryText: { color: "#fff", fontFamily: fonts.bold, fontSize: 15.5 },
});
