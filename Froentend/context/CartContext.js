// context/CartContext.js — the buyer's shopping cart.
// Stored in the DATABASE (buyer-service: GET/PUT /cart → table cart_items), so the same
// cart shows on every phone and survives reinstalling the app. Prices and stock come from
// the database each time the cart loads; at checkout the server checks them again inside
// one transaction.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "./AuthContext";
import { BASE_URL, FARMER_URL } from "../config";

const CartContext = createContext(null);
const MAX_ITEMS = 20;
const round2 = (n) => Math.round(Number(n) * 100) / 100;
const fullPhoto = (p) => (!p ? null : String(p).startsWith("http") ? p : `${FARMER_URL}${p}`);

// Server row → the item shape the screens use
const fromServer = (rows = []) =>
  rows.map((r) => ({
    vegetable_id: Number(r.vegetable_id),
    name: r.name,
    price: Number(r.price),
    available: Number(r.available),
    quantity: Number(r.quantity),
    farmer_id: r.farmer_id,
    farm_name: r.farm_name,
    district: r.district,
    photo: fullPhoto(r.photo),
  }));

export function CartProvider({ children }) {
  const { session } = useAuth() || {};
  const buyerId = session?.role === "buyer" ? session.user?.id : null;
  const token = session?.role === "buyer" ? session.token : null;
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [syncError, setSyncError] = useState(null);
  const latest = useRef(0); // only the newest save may overwrite the cart on screen

  const call = useCallback(async (method, body) => {
    const res = await fetch(`${BASE_URL}/cart`, {
      method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.error || `Cart error (${res.status})`);
    return fromServer(data.data);
  }, [token]);

  // Load the cart from the database when a buyer signs in
  useEffect(() => {
    if (!buyerId || !token) { setItems([]); return; }
    let alive = true;
    setLoading(true);
    (async () => {
      try {
        let server = await call("GET");
        // One time only: a cart that an older version kept on this phone is moved into the database.
        const oldKey = `FL_CART_${buyerId}`;
        const raw = await AsyncStorage.getItem(oldKey).catch(() => null);
        if (raw) {
          const old = JSON.parse(raw || "[]");
          if (!server.length && Array.isArray(old) && old.length) {
            server = await call("PUT", { items: old.slice(0, MAX_ITEMS).map((i) => ({ vegetable_id: i.vegetable_id, quantity: i.quantity })) });
          }
          await AsyncStorage.removeItem(oldKey).catch(() => {});
        }
        if (alive) { setItems(server); setSyncError(null); }
      } catch (e) {
        if (alive) setSyncError(e.message);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [buyerId, token, call]);

  // Show the change at once, then save it in the database and show what the database holds.
  const save = useCallback((next) => {
    setItems(next);
    if (!token) return;
    const n = ++latest.current;
    call("PUT", { items: next.map((i) => ({ vegetable_id: i.vegetable_id, quantity: i.quantity })) })
      .then((server) => { if (n === latest.current) { setItems(server); setSyncError(null); } })
      .catch((e) => { if (n === latest.current) setSyncError(e.message); });
  }, [token, call]);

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
    return { items, count, subtotal, loading, syncError, add, setQuantity, remove, clear, applyAvailability };
  }, [items, loading, syncError, add, setQuantity, remove, clear, applyAvailability]);
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
