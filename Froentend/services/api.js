// services/api.js — one place for every network call.
//  • adds the JSON + auth headers
//  • times out after 15 s instead of hanging forever
//  • turns every failure into an ApiError with a message a user can understand
//  • tells the AuthContext when the session has expired (HTTP 401)
import { Platform } from "react-native";
import { BASE_URL, FARMER_URL } from "../config";

export class ApiError extends Error {
  constructor(message, { status = 0, fields = null, data = null } = {}) {
    super(message);
    this.status = status;   // 0 = network problem
    this.fields = fields;   // per-field errors from the server, e.g. { email: "Email already registered." }
    this.data = data;
  }
}

let onUnauthorized = null;
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

const TIMEOUT_MS = 15000;

// Sends a request with XMLHttpRequest and returns a small fetch-like response.
function xhrSend(url, method, headers, body, signal) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    xhr.onload = () => {
      const text = xhr.responseText || "";
      resolve({ status: xhr.status, ok: xhr.status >= 200 && xhr.status < 300, json: async () => JSON.parse(text) });
    };
    xhr.onerror = () => reject(new TypeError("Network request failed"));
    xhr.ontimeout = xhr.onerror;
    signal.addEventListener("abort", () => {
      xhr.abort();
      const e = new Error("Aborted");
      e.name = "AbortError";
      reject(e);
    });
    xhr.send(body);
  });
}

async function request(base, path, { method = "GET", body, token, form, timeout = TIMEOUT_MS } = {}) {
  const headers = { Accept: "application/json", "ngrok-skip-browser-warning": "true" };
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (form) payload = form; // FormData: the browser/RN sets the multipart boundary itself
  else if (body !== undefined) { headers["Content-Type"] = "application/json"; payload = JSON.stringify(body); }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  let res;
  try {
    // Photo uploads on Android/iOS: Expo's fetch cannot send { uri, name, type } files,
    // so they go through React Native's XMLHttpRequest, which can.
    res = form && Platform.OS !== "web"
      ? await xhrSend(`${base}${path}`, method, headers, payload, controller.signal)
      : await fetch(`${base}${path}`, { method, headers, body: payload, signal: controller.signal });
  } catch (e) {
    throw new ApiError(
      e.name === "AbortError"
        ? "The server is taking too long to respond. Please try again."
        : "Cannot reach the server. Check your internet connection and try again."
    );
  } finally {
    clearTimeout(timer);
  }

  let data = null;
  try { data = await res.json(); } catch { /* not JSON */ }

  if (res.status === 401 && token && onUnauthorized) onUnauthorized();
  if (!res.ok || (data && data.success === false)) {
    const fallback = {
      400: "Please check the details you entered.",
      401: "Your session has expired. Please sign in again.",
      403: "You are not allowed to do that.",
      404: "We couldn't find what you were looking for.",
      409: "This could not be completed because the data changed. Please refresh.",
      429: "Too many attempts. Please wait a few minutes and try again.",
    }[res.status] || "Something went wrong. Please try again.";
    throw new ApiError((data && data.error) || fallback, { status: res.status, fields: data?.fields || null, data });
  }
  return data;
}

export const farmerApi = {
  get: (path, opts) => request(FARMER_URL, path, { ...opts, method: "GET" }),
  post: (path, body, opts) => request(FARMER_URL, path, { ...opts, method: "POST", body }),
  put: (path, body, opts) => request(FARMER_URL, path, { ...opts, method: "PUT", body }),
  patch: (path, body, opts) => request(FARMER_URL, path, { ...opts, method: "PATCH", body }),
  del: (path, opts) => request(FARMER_URL, path, { ...opts, method: "DELETE" }),
  upload: (path, form, opts) => request(FARMER_URL, path, { ...opts, method: "POST", form, timeout: 60000 }),
};
export const buyerApi = {
  get: (path, opts) => request(BASE_URL, path, { ...opts, method: "GET" }),
  post: (path, body, opts) => request(BASE_URL, path, { ...opts, method: "POST", body }),
  put: (path, body, opts) => request(BASE_URL, path, { ...opts, method: "PUT", body }),
  patch: (path, body, opts) => request(BASE_URL, path, { ...opts, method: "PATCH", body }),
  del: (path, opts) => request(BASE_URL, path, { ...opts, method: "DELETE" }),
};
export const imageUrl = (base, url) => (!url ? null : /^https?:\/\//.test(url) ? url : `${base}${url}`);
