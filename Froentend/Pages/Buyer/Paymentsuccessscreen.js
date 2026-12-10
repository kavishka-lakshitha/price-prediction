// Pages/Buyer/Paymentsuccessscreen.js — shown after checkout.
// The payment status always comes from the server (GET /orders/checkout/:ref),
// which only marks an order "Paid" after PayHere's signed notification — so the
// app never shows a payment as successful unless it really is.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { View, TouchableOpacity, StyleSheet, StatusBar, Animated, ScrollView, Linking, ActivityIndicator } from "react-native";
import { Text } from "../../i18n/autoTranslate"; // shows the text in Sinhala when Sinhala is selected
import { Ionicons } from "@expo/vector-icons";
import buyerTheme from "../../theme/buyer";
import { useSession } from "../../context/AuthContext";
import { useFeedback, InfoBanner } from "../../components/feedback";
import { buyerApi } from "../../services/api";
import { formatRs } from "../../utils/validation";

const { colors, spacing, radius, fonts, shadow } = buyerTheme;

export default function PaymentSuccessScreen({ navigation, route }) {
  const { checkoutRef, total, method, orderCount, paymentError } = route?.params || {};
  const session = useSession(route);
  const { toast } = useFeedback();
  const [info, setInfo] = useState(null);
  const [checking, setChecking] = useState(false);
  const [paying, setPaying] = useState(false);
  const scale = useRef(new Animated.Value(0.6)).current;

  const refresh = useCallback(async (manual) => {
    if (!checkoutRef || !session.token) return;
    setChecking(true);
    try {
      const r = await buyerApi.get(`/orders/checkout/${checkoutRef}`, { token: session.token });
      setInfo(r.data);
      if (manual) toast(r.data.payment_status === "Paid" ? "Payment confirmed." : "Payment not confirmed yet.", r.data.payment_status === "Paid" ? "success" : "info");
    } catch (e) {
      if (manual) toast(e.message, "error");
    } finally {
      setChecking(false);
    }
  }, [checkoutRef, session.token]);

  useEffect(() => {
    Animated.spring(scale, { toValue: 1, friction: 5, useNativeDriver: false }).start();
    refresh(false);
  }, []);

  async function payNow() {
    setPaying(true);
    try {
      const r = await buyerApi.post("/payments/payhere/start", { checkout_ref: checkoutRef }, { token: session.token });
      await Linking.openURL(r.data.checkoutUrl);
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setPaying(false);
    }
  }

  const paid = info?.payment_status === "Paid";
  const farmers = info ? new Set(info.orders.map((o) => o.farmer_id)).size : 1;
  const isCOD = method === "COD";
  const online = method === "PayHere";
  const headline = isCOD ? "Order placed!" : paid ? "Payment successful!" : "Order placed — payment pending";
  const icon = isCOD || paid ? "checkmark" : "time-outline";
  const tint = isCOD || paid ? colors.green600 : colors.amber;

  const goHome = () => navigation.reset({ index: 0, routes: [{ name: "Buyerhome", params: { token: session.token, buyerId: session.buyerId, id: session.buyerId, firstName: session.user?.first_name, lastName: session.user?.last_name, district: session.district } }] });

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar barStyle="dark-content" />
      <ScrollView contentContainerStyle={{ padding: spacing.xl, paddingTop: 80, alignItems: "center" }}>
        <Animated.View style={[s.circle, { backgroundColor: tint, transform: [{ scale }] }]}>
          <Ionicons name={icon} size={52} color="#fff" />
        </Animated.View>
        <Text style={s.title} testID="success-title">{headline}</Text>
        <Text style={s.sub}>
          {isCOD
            ? `Your order${orderCount > 1 ? "s were" : " was"} sent to ${farmers > 1 ? `${farmers} farmers` : "the farmer"}. Pay in cash when it is delivered.`
            : paid
              ? "Thank you! PayHere confirmed your payment and the farmers have been notified."
              : "Complete the payment on the PayHere page. When you come back, tap “Check payment status”."}
        </Text>

        <View style={s.card}>
          <Row label="Order reference" value={checkoutRef} />
          <Row label="Items" value={String(info?.orders?.length ?? orderCount ?? "—")} />
          <Row label="Payment" value={isCOD ? "Cash on Delivery" : "PayHere (online)"} />
          <Row label="Payment status" value={info ? (isCOD ? "Pay on delivery" : info.payment_status) : "…"} strong={paid} />
          <Row label="Total" value={formatRs(info?.total ?? total)} big />
        </View>

        {paymentError && online && !paid ? (
          <InfoBanner tone="warn" icon="alert-circle-outline" style={{ alignSelf: "stretch", marginBottom: spacing.md }}>
            {paymentError} Your order is saved — you can pay now or cancel it from My Orders.
          </InfoBanner>
        ) : null}

        {online && !paid ? (
          <>
            <TouchableOpacity style={s.primary} onPress={payNow} disabled={paying} testID="pay-now">
              {paying ? <ActivityIndicator color="#fff" /> : <><Ionicons name="card-outline" size={18} color="#fff" /><Text style={s.primaryText}>Pay now with PayHere</Text></>}
            </TouchableOpacity>
            <TouchableOpacity style={s.secondary} onPress={() => refresh(true)} disabled={checking}>
              {checking ? <ActivityIndicator color={colors.green700} /> : <><Ionicons name="refresh" size={17} color={colors.green700} /><Text style={s.secondaryText}>Check payment status</Text></>}
            </TouchableOpacity>
          </>
        ) : null}

        <TouchableOpacity style={online && !paid ? s.secondary : s.primary} onPress={() => navigation.replace("MyOrders", { token: session.token, buyerId: session.buyerId })}>
          <Ionicons name="receipt-outline" size={18} color={online && !paid ? colors.green700 : "#fff"} />
          <Text style={online && !paid ? s.secondaryText : s.primaryText}>View my orders</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.link} onPress={goHome}>
          <Text style={s.linkText}>Continue shopping</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

function Row({ label, value, big, strong }) {
  return (
    <View style={s.row}>
      <Text style={s.rowLabel}>{label}</Text>
      <Text style={[s.rowValue, big && { fontSize: 18, color: colors.green700 }, strong && { color: colors.green700 }]}>{value}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  circle: { width: 104, height: 104, borderRadius: 52, alignItems: "center", justifyContent: "center", marginBottom: spacing.lg, ...shadow.card },
  title: { fontFamily: fonts.extrabold, fontSize: 23, color: colors.textDark, textAlign: "center" },
  sub: { fontFamily: fonts.regular, fontSize: 14, color: colors.textSub, textAlign: "center", marginTop: 8, marginBottom: spacing.lg, lineHeight: 21, maxWidth: 320 },
  card: { alignSelf: "stretch", backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.lg, ...shadow.soft },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 8 },
  rowLabel: { fontFamily: fonts.medium, fontSize: 13, color: colors.textSub },
  rowValue: { fontFamily: fonts.bold, fontSize: 14, color: colors.textDark },
  primary: { alignSelf: "stretch", flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", backgroundColor: colors.green600, borderRadius: radius.md, paddingVertical: 15, marginBottom: spacing.sm },
  primaryText: { color: "#fff", fontFamily: fonts.bold, fontSize: 15 },
  secondary: { alignSelf: "stretch", flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", backgroundColor: colors.green100, borderRadius: radius.md, paddingVertical: 14, marginBottom: spacing.sm },
  secondaryText: { color: colors.green700, fontFamily: fonts.bold, fontSize: 14.5 },
  link: { paddingVertical: 14 },
  linkText: { color: colors.textSub, fontFamily: fonts.semibold, fontSize: 14 },
});
