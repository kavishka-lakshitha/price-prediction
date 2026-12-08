// Backend/shared/validation.js
// One set of input rules used by BOTH services (farmer-service and buyer-service).
// The mobile app has the same rules in Froentend/utils/validation.js, so the user
// sees the error before sending — but the server always checks again, because a
// request can come from anywhere (Postman, a modified app, an attacker).

const DISTRICTS = [
  "Ampara", "Anuradhapura", "Badulla", "Batticaloa", "Colombo", "Galle", "Gampaha",
  "Hambantota", "Jaffna", "Kalutara", "Kandy", "Kegalle", "Kilinochchi", "Kurunegala",
  "Mannar", "Matale", "Matara", "Monaragala", "Mullaitivu", "Nuwara Eliya", "Polonnaruwa",
  "Puttalam", "Ratnapura", "Trincomalee", "Vavuniya",
];
const CATEGORIES = ["Root Vegetables", "Leafy Greens", "Fruit Vegetables", "Bulb Vegetables", "Gourds", "Beans & Pods", "Other"];
const BUSINESS_TYPES = ["Retailer", "Restaurant / Hotel", "Supermarket", "Wholesaler", "Food Processor", "Individual Buyer"];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NAME_RE = /^[A-Za-z඀-෿஀-௿][A-Za-z඀-෿஀-௿ .'-]{1,49}$/; // English, Sinhala, Tamil
const str = (v) => (v === undefined || v === null ? "" : String(v)).trim();

const rules = {
  name: (v) => NAME_RE.test(str(v)),
  email: (v) => str(v).length <= 100 && EMAIL_RE.test(str(v).toLowerCase()),
  // Sri Lankan NIC: old 9 digits + V/X, or new 12 digits
  nic: (v) => /^(\d{9}[VvXx]|\d{12})$/.test(str(v)),
  // Sri Lankan mobile: 7XXXXXXXX, 07XXXXXXXX or +947XXXXXXXX
  mobile: (v) => /^(?:\+94|0)?7\d{8}$/.test(str(v).replace(/[\s-]/g, "")),
  password: (v) => typeof v === "string" && v.length >= 8 && v.length <= 72 && /[A-Za-z]/.test(v) && /\d/.test(v),
  district: (v) => DISTRICTS.includes(str(v)),
  category: (v) => CATEGORIES.includes(str(v)),
  businessType: (v) => BUSINESS_TYPES.includes(str(v)),
  businessName: (v) => /^[A-Za-z0-9\u0D80-\u0DFF\s&.'-]{3,100}$/.test(str(v)),
  businessReg: (v) => /^[A-Za-z0-9][A-Za-z0-9\/\-. ]{3,49}$/.test(str(v)),
  price: (v) => Number.isFinite(Number(v)) && Number(v) > 0 && Number(v) <= 100000,
  quantity: (v) => Number.isFinite(Number(v)) && Number(v) > 0 && Number(v) <= 100000,
  id: (v) => /^\d{1,9}$/.test(str(v)) && Number(v) > 0,
  text: (max) => (v) => str(v).length <= max,
  // YYYY-MM-DD, a real date, not in the future and not older than 60 days
  harvestDate: (v) => {
    const s = str(v);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const d = new Date(`${s}T00:00:00Z`);
    if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) return false;
    const today = new Date(); today.setUTCHours(0, 0, 0, 0);
    const diffDays = (today - d) / 86400000;
    return diffDays >= -1 && diffDays <= 60;
  },
};

// Normalise a Sri Lankan mobile to 07XXXXXXXX
const normalizeMobile = (v) => {
  const d = str(v).replace(/[\s-]/g, "");
  if (d.startsWith("+94")) return "0" + d.slice(3);
  if (d.startsWith("7") && d.length === 9) return "0" + d;
  return d;
};

// Express helper: validate route params that must be positive integer ids.
// Without this, "/orders/abc" reaches PostgreSQL and returns a 500 error.
function idParams(router, names) {
  names.forEach((name) =>
    router.param(name, (req, res, next, value) =>
      rules.id(value) ? next() : res.status(400).json({ success: false, error: `Invalid ${name}.` })
    )
  );
}

// Collects field errors: check(errors, field, ok, message)
function check(errors, field, ok, message) {
  if (!ok && !errors[field]) errors[field] = message;
}

// Sends 400 with the first message + all field errors, or returns false when valid
function reject(res, errors) {
  const keys = Object.keys(errors);
  if (!keys.length) return false;
  res.status(400).json({ success: false, error: errors[keys[0]], fields: errors });
  return true;
}

module.exports = { DISTRICTS, CATEGORIES, BUSINESS_TYPES, rules, normalizeMobile, idParams, check, reject, str };
