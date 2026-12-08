// context/AuthContext.js — the signed-in user, kept across app restarts.
//
// After sign-in the token (a JWT) and the user are saved in AsyncStorage, so the
// app opens straight on the dashboard next time. On start we check the token's
// expiry date; an expired token, a 401 from the server, or "Sign out" all clear it.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { setUnauthorizedHandler } from "../services/api";

const KEY = "FL_SESSION";
const AuthContext = createContext(null);

// Read the "exp" (expiry, seconds) from a JWT without verifying it — the server verifies.
function tokenExpired(token) {
  try {
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const json = typeof atob === "function" ? atob(part) : Buffer.from(part, "base64").toString("utf8");
    const { exp } = JSON.parse(json);
    return !exp || exp * 1000 < Date.now();
  } catch {
    return true;
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);   // { token, role, user }
  const [ready, setReady] = useState(false);
  const [expired, setExpired] = useState(false);  // true when the server rejected the token

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        const s = raw ? JSON.parse(raw) : null;
        if (s?.token && !tokenExpired(s.token)) setSession(s);
        else if (s) await AsyncStorage.removeItem(KEY);
      } catch { /* start signed out */ }
      setReady(true);
    })();
  }, []);

  const signIn = useCallback(async (role, token, user) => {
    const s = { role, token, user };
    setSession(s);
    setExpired(false);
    try {
      await AsyncStorage.multiSet([[KEY, JSON.stringify(s)], ["userToken", token], [role === "farmer" ? "farmerId" : "buyerId", String(user.id)]]);
    } catch { /* still signed in for this run */ }
  }, []);

  const updateUser = useCallback(async (patch) => {
    setSession((prev) => {
      if (!prev) return prev;
      const next = { ...prev, user: { ...prev.user, ...patch } };
      AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const signOut = useCallback(async () => {
    setSession(null);
    try { await AsyncStorage.multiRemove([KEY, "userToken", "farmerId", "buyerId"]); } catch {}
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => { setExpired(true); signOut(); });
    return () => setUnauthorizedHandler(null);
  }, [signOut]);

  const value = useMemo(() => ({ session, ready, expired, signIn, signOut, updateUser, clearExpired: () => setExpired(false) }),
    [session, ready, expired, signIn, signOut, updateUser]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

// Params the dashboards expect (same shape the sign-in screen has always passed)
export function homeParams(role, token, u = {}) {
  return role === "farmer"
    ? { firstName: u.first_name, lastName: u.last_name, id: u.id, farmerId: u.id, farmName: u.farm_name, district: u.district, token }
    : { id: u.id, buyerId: u.id, firstName: u.first_name, lastName: u.last_name, district: u.district, businessName: u.business_name, token };
}

// Session for a screen: navigation params first (older screens pass them), then the saved session.
export function useSession(route) {
  const auth = useAuth();
  const p = route?.params || {};
  const s = auth?.session;
  const role = s?.role;
  const id = p.farmerId ?? p.buyerId ?? p.id ?? s?.user?.id;
  return {
    token: p.token || s?.token,
    role,
    user: s?.user || {},
    id,
    farmerId: p.farmerId ?? (role === "farmer" ? s?.user?.id : p.id),
    buyerId: p.buyerId ?? (role === "buyer" ? s?.user?.id : p.id),
    district: p.district || s?.user?.district,
  };
}
