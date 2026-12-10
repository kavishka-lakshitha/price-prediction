// Pages/Buyer/Cartscreen.js — the buyer's cart.
// Items come from CartContext, which keeps the cart in the database (buyer-service
// /cart → cart_items). Price and stock are read from the database when the cart
// loads; the server checks stock again at checkout.
import React from "react";
import { View, TouchableOpacity, StyleSheet, FlatList, StatusBar, Image } from "react-native";
import { Text } from "../../i18n/autoTranslate"; // shows the text in Sinhala when Sinhala is selected
import { Ionicons } from "@expo/vector-icons";
import buyerTheme from "../../theme/buyer";
import { useCart } from "../../context/CartContext";
import { useFeedback, QuantityStepper } from "../../components/feedback";
import { formatRs } from "../../utils/validation";
import { vegetableImage } from "../../constants/images";

const { colors, spacing, radius, fonts, shadow } = buyerTheme;

function CartRow({ item, onQty, onRemove, onOpen }) {
  const [imgFailed, setImgFailed] = React.useState(false);
  const uri = item.photo || vegetableImage(item.name);
  return (
    <View style={s.row} testID={`cart-item-${item.vegetable_id}`}>
      <TouchableOpacity onPress={onOpen} activeOpacity={0.85}>
        {!imgFailed && uri ? (
          <Image source={{ uri }} style={s.img} onError={() => setImgFailed(true)} />
        ) : (
          <View style={[s.img, s.imgFallback]}><Ionicons name="leaf-outline" size={26} color={colors.green400} /></View>
        )}
      </TouchableOpacity>
      <View style={{ flex: 1, marginLeft: spacing.sm }}>
        <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
          <View style={{ flex: 1 }}>
            <Text style={s.name} numberOfLines={1}>{item.name}</Text>
            <Text style={s.meta} numberOfLines={1}>{item.farm_name || "Farmer"} · {item.district}</Text>
          </View>
          <TouchableOpacity onPress={onRemove} hitSlop={10} accessibilityLabel={`Remove ${item.name}`}>
            <Ionicons name="trash-outline" size={19} color={colors.danger} />
          </TouchableOpacity>
        </View>
        <Text style={s.unit}>{formatRs(item.price)} / kg · {item.available} kg available</Text>
        <View style={s.rowBottom}>
          <QuantityStepper value={Number(item.quantity)} min={Math.min(1, item.available)} max={Number(item.available)} onChange={onQty} />
          <Text style={s.lineTotal}>{formatRs(item.price * item.quantity)}</Text>
        </View>
      </View>
    </View>
  );
}

export default function CartScreen({ navigation, route }) {
  const cart = useCart();
  const { confirm, toast } = useFeedback();

  async function removeItem(item) {
    const ok = await confirm({ title: "Remove item?", message: `Remove ${item.name} from your cart?`, confirmLabel: "Remove", destructive: true, icon: "trash-outline" });
    if (ok) { cart.remove(item.vegetable_id); toast(`${item.name} removed`, "info"); }
  }
  async function clearAll() {
    const ok = await confirm({ title: "Clear cart?", message: "All items will be removed from your cart.", confirmLabel: "Clear all", destructive: true, icon: "trash-outline" });
    if (ok) cart.clear();
  }

  const farmers = new Set(cart.items.map((i) => i.farmer_id)).size;

  return (
    <View style={s.root}>
      <StatusBar barStyle="dark-content" />
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.iconBtn} accessibilityLabel="Back">
          <Ionicons name="arrow-back" size={20} color={colors.textDark} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>My Cart</Text>
          <Text style={s.subtitle}>{cart.count === 0 ? "No items yet" : `${cart.count} item${cart.count > 1 ? "s" : ""} from ${farmers} farm${farmers > 1 ? "s" : ""}`}</Text>
        </View>
        {cart.count > 0 ? (
          <TouchableOpacity onPress={clearAll} accessibilityLabel="Clear cart"><Text style={s.clear}>Clear</Text></TouchableOpacity>
        ) : null}
      </View>

      <FlatList
        data={cart.items}
        keyExtractor={(i) => String(i.vegetable_id)}
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: 200, flexGrow: 1 }}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        renderItem={({ item }) => (
          <CartRow
            item={item}
            onQty={(q) => cart.setQuantity(item.vegetable_id, q)}
            onRemove={() => removeItem(item)}
            onOpen={() => navigation.navigate("VegetableDetail", { vegetableId: item.vegetable_id })}
          />
        )}
        ListEmptyComponent={
          <View style={s.empty}>
            <View style={s.emptyIcon}><Ionicons name="cart-outline" size={40} color={colors.green500} /></View>
            <Text style={s.emptyTitle}>Your cart is empty</Text>
            <Text style={s.emptyMsg}>Browse fresh vegetables from local farms and add them here.</Text>
            <TouchableOpacity style={s.primaryBtn} onPress={() => navigation.navigate("VegetableList", route?.params)}>
              <Ionicons name="basket-outline" size={18} color="#fff" />
              <Text style={s.primaryText}>Browse vegetables</Text>
            </TouchableOpacity>
          </View>
        }
      />

      {cart.count > 0 ? (
        <View style={s.summary}>
          <View style={s.sumRow}><Text style={s.sumLabel}>Subtotal</Text><Text style={s.sumValue}>{formatRs(cart.subtotal)}</Text></View>
          <View style={s.sumRow}><Text style={s.sumLabel}>Delivery</Text><Text style={s.sumHint}>Arranged with each farmer</Text></View>
          <TouchableOpacity style={[s.primaryBtn, { marginTop: spacing.sm }]} onPress={() => navigation.navigate("Checkout", { items: cart.items })} testID="cart-checkout">
            <Text style={s.primaryText}>Checkout · {formatRs(cart.subtotal)}</Text>
            <Ionicons name="arrow-forward" size={18} color="#fff" />
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: 52, paddingBottom: spacing.sm },
  iconBtn: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center", ...shadow.soft },
  title: { fontFamily: fonts.bold, fontSize: 20, color: colors.textDark },
  subtitle: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.textSub },
  clear: { fontFamily: fonts.semibold, fontSize: 13.5, color: colors.danger },
  row: { flexDirection: "row", backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.sm, ...shadow.soft },
  img: { width: 78, height: 78, borderRadius: radius.md, backgroundColor: colors.green50 },
  imgFallback: { alignItems: "center", justifyContent: "center" },
  name: { fontFamily: fonts.bold, fontSize: 15, color: colors.textDark },
  meta: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSub },
  unit: { fontFamily: fonts.medium, fontSize: 11.5, color: colors.textMuted, marginTop: 2 },
  rowBottom: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 8 },
  lineTotal: { fontFamily: fonts.extrabold, fontSize: 15, color: colors.green700 },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 60 },
  emptyIcon: { width: 84, height: 84, borderRadius: 42, backgroundColor: colors.green100, alignItems: "center", justifyContent: "center", marginBottom: spacing.md },
  emptyTitle: { fontFamily: fonts.bold, fontSize: 18, color: colors.textDark },
  emptyMsg: { fontFamily: fonts.regular, fontSize: 13.5, color: colors.textSub, textAlign: "center", marginTop: 4, marginBottom: spacing.lg, maxWidth: 260 },
  summary: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: colors.surface, padding: spacing.lg, paddingBottom: 28, borderTopLeftRadius: radius.xxl, borderTopRightRadius: radius.xxl, ...shadow.card },
  sumRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 6 },
  sumLabel: { fontFamily: fonts.medium, fontSize: 13.5, color: colors.textSub },
  sumValue: { fontFamily: fonts.bold, fontSize: 15, color: colors.textDark },
  sumHint: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.textMuted },
  primaryBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: colors.green600, borderRadius: radius.md, paddingVertical: 15, paddingHorizontal: spacing.xl },
  primaryText: { color: "#fff", fontFamily: fonts.bold, fontSize: 15 },
});
