// utils/validation.js — the app's input rules.
// They are the same rules the server uses (Backend/shared/validation.js), so the
// user sees a clear message under the field before anything is sent. The server
// still checks everything again.

export const DISTRICTS = [
  "Ampara", "Anuradhapura", "Badulla", "Batticaloa", "Colombo", "Galle", "Gampaha",
  "Hambantota", "Jaffna", "Kalutara", "Kandy", "Kegalle", "Kilinochchi", "Kurunegala",
  "Mannar", "Matale", "Matara", "Monaragala", "Mullaitivu", "Nuwara Eliya", "Polonnaruwa",
  "Puttalam", "Ratnapura", "Trincomalee", "Vavuniya",
];
export const CATEGORIES = ["Root Vegetables", "Leafy Greens", "Fruit Vegetables", "Bulb Vegetables", "Gourds", "Beans & Pods", "Other"];
export const BUSINESS_TYPES = ["Retailer", "Restaurant / Hotel", "Supermarket", "Wholesaler", "Food Processor", "Individual Buyer"];

const NAME_RE = /^[A-Za-z඀-෿஀-௿][A-Za-z඀-෿஀-௿ .'-]{1,49}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const s = (v) => (v === undefined || v === null ? "" : String(v)).trim();

export const is = {
  name: (v) => NAME_RE.test(s(v)),
  email: (v) => s(v).length <= 100 && EMAIL_RE.test(s(v)),
  nic: (v) => /^(\d{9}[VvXx]|\d{12})$/.test(s(v)),
  mobile: (v) => /^(?:\+94|0)?7\d{8}$/.test(s(v).replace(/[\s-]/g, "")),
  password: (v) => typeof v === "string" && v.length >= 8 && v.length <= 72 && /[A-Za-z]/.test(v) && /\d/.test(v),
  price: (v) => s(v) !== "" && Number.isFinite(Number(v)) && Number(v) > 0 && Number(v) <= 100000,
  quantity: (v) => s(v) !== "" && Number.isFinite(Number(v)) && Number(v) > 0 && Number(v) <= 100000 && /^\d+(\.\d{1,2})?$/.test(s(v)),
  vegetableName: (v) => s(v).length >= 2 && s(v).length <= 60 && /^[A-Za-z඀-෿][A-Za-z඀-෿ ()'-]*$/.test(s(v)),
  address: (v) => s(v).length >= 10 && s(v).length <= 300,
  harvestDate: (v) => {
    const t = s(v);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return false;
    const d = new Date(`${t}T00:00:00Z`);
    if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== t) return false;
    const today = new Date(); today.setUTCHours(0, 0, 0, 0);
    const days = (today - d) / 86400000;
    return days >= -1 && days <= 60;
  },
};

// Messages shown under the field
export const msg = {
  name: "Use letters only (2–50 characters).",
  email: "Enter a valid email, e.g. name@example.com.",
  nic: "Enter 9 digits + V/X (old NIC) or 12 digits (new NIC).",
  mobile: "Enter a Sri Lankan mobile number, e.g. 0771234567.",
  password: "At least 8 characters, with letters and numbers.",
  price: "Enter a price between Rs 1 and Rs 100,000 per kg.",
  quantity: "Enter a quantity between 0.01 and 100,000 kg (max 2 decimals).",
  vegetableName: "Enter the vegetable name (2–60 letters).",
  address: "Enter the full delivery address (at least 10 characters).",
  harvestDate: "Use YYYY-MM-DD, not in the future, within the last 60 days.",
  district: "Select your district.",
  required: "This field is required.",
};

// Build an errors object from a list of [field, ok, message] checks
export function collect(checks) {
  const errors = {};
  checks.forEach(([field, ok, message]) => { if (!ok && !errors[field]) errors[field] = message; });
  return errors;
}

export const normalizeMobile = (v) => {
  const d = s(v).replace(/[\s-]/g, "");
  if (d.startsWith("+94")) return "0" + d.slice(3);
  if (d.startsWith("7") && d.length === 9) return "0" + d;
  return d;
};

export const todayISO = (offsetDays = 0) => {
  const d = new Date(); d.setDate(d.getDate() + offsetDays);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

export const formatRs = (n) => `Rs. ${Number(n || 0).toLocaleString("en-LK", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
