// context/CartContext.js — the buyer's shopping cart.
// Kept on the phone (AsyncStorage, one cart per buyer) until checkout. Prices
// shown here are only a preview: at checkout the server reads the real price and
// stock from the database inside one transaction.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "./AuthContext";

const CartContext = createContext(null);
const MAX_ITEMS = 20;
const round2 = (n) => Math.round(Number(n) * 100) / 100;

export function CartProvider({ children }) {
  const { session } = useAuth() || {};
  const buyerId = session?.role === "buyer" ? session.user?.id : null;
  const key = buyerId ? `FL_CART_${buyerId}` : null;
  const [items, setItems] = useState([]);

  useEffect(() => {
    if (!key) { setItems([]); return; }
    AsyncStorage.getItem(key).then((raw) => setItems(raw ? JSON.parse(raw) : [])).catch(() => setItems([]));
  }, [key]);

  const save = useCallback((next) => {
    setItems(next);
    if (key) AsyncStorage.setItem(key, JSON.stringify(next)).catch(() => {});
  }, [key]);

  // item: { vegetable_id, name, price, available, quantity, farmer_id, farm_name, district, photo }
  const add = useCallback((item) => {
    const existing = items.find((i) => i.vegetable_id === item.vegetable_id);
    if (!existing && items.length >= MAX_ITEMS) return { ok: false, error: `Your cart can hold up to ${MAX_ITEMS} items.` };
    const qty = round2((existing?.quantity || 0) + Number(item.quantity));
    if (qty > Number(item.available)) return { ok: false, error: `Only ${item.available} kg available${existing ? ` (you already have ${existing.quantity} kg in your cart)` : ""}.` };
    const next = existing
      ? items.map((i) => (i.vegetable_id === item.vegetable_id ? { ...i, ...item, quantity: qty } : i))
      : [...items, { ...item, quantity: round2(item.quantity) }];
    save(next);
    return { ok: true, quantity: qty };
  }, [items, save]);

  const setQuantity = useCallback((vegetableId, quantity) => {
    save(items.map((i) => (i.vegetable_id === vegetableId ? { ...i, quantity: round2(Math.max(0.5, Math.min(quantity, i.available))) } : i)));
  }, [items, save]);

  const remove = useCallback((vegetableId) => save(items.filter((i) => i.vegetable_id !== vegetableId)), [items, save]);
  const clear = useCallback(() => save([]), [save]);
  // After the server reports changed stock (409), update the cart to match
  const applyAvailability = useCallback((problems = []) => {
    const map = new Map(problems.map((p) => [Number(p.vegetable_id), p]));
    save(items
      .map((i) => (map.has(i.vegetable_id) && map.get(i.vegetable_id).available !== undefined
        ? { ...i, available: map.get(i.vegetable_id).available, quantity: Math.min(i.quantity, map.get(i.vegetable_id).available) }
        : i))
      .filter((i) => !(map.has(i.vegetable_id) && !(map.get(i.vegetable_id).available > 0))));
  }, [items, save]);

  const value = useMemo(() => {
    const count = items.length;
    const subtotal = round2(items.reduce((s, i) => s + Number(i.price) * Number(i.quantity), 0));
    return { items, count, subtotal, add, setQuantity, remove, clear, applyAvailability };
  }, [items, add, setQuantity, remove, clear, applyAvailability]);
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
