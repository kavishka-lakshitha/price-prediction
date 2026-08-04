// utils/payhere.js
// PayHere Sri Lanka Payment Gateway Integration
const crypto = require("crypto");

const PAYHERE_MERCHANT_ID  = process.env.PAYHERE_MERCHANT_ID;
const PAYHERE_SECRET       = process.env.PAYHERE_SECRET;
const PAYHERE_MODE         = process.env.PAYHERE_MODE || "sandbox"; // sandbox | live

const PAYHERE_URLS = {
  sandbox: "https://sandbox.payhere.lk/pay/checkout",
  live:    "https://www.payhere.lk/pay/checkout",
};

// Generate MD5 hash for PayHere payment verification
function generateHash(merchantId, orderId, amount, currency, secret) {
  const hashedSecret  = crypto.createHash("md5").update(secret).digest("hex").toUpperCase();
  const amountFormatted = parseFloat(amount).toFixed(2);
  const hashStr = `${merchantId}${orderId}${amountFormatted}${currency}${hashedSecret}`;
  return crypto.createHash("md5").update(hashStr).digest("hex").toUpperCase();
}

// Verify PayHere payment notification hash
function verifyPayHereNotification({ merchant_id, order_id, payhere_amount, payhere_currency, status_code, md5sig }) {
  const hashedSecret = crypto.createHash("md5").update(PAYHERE_SECRET).digest("hex").toUpperCase();
  const hashStr      = `${merchant_id}${order_id}${payhere_amount}${payhere_currency}${status_code}${hashedSecret}`;
  const localHash    = crypto.createHash("md5").update(hashStr).digest("hex").toUpperCase();
  return localHash === md5sig;
}

// Build PayHere payment payload for the mobile app
function buildPayHerePayload({ orderId, amount, buyerFirstName, buyerLastName, buyerEmail, buyerPhone }) {
  const hash = generateHash(PAYHERE_MERCHANT_ID, orderId, amount, "LKR", PAYHERE_SECRET);
  return {
    merchant_id:  PAYHERE_MERCHANT_ID,
    return_url:   `${process.env.APP_BASE_URL}/payment/success`,
    cancel_url:   `${process.env.APP_BASE_URL}/payment/cancel`,
    notify_url:   `${process.env.SERVER_URL}/payments/notify`,
    order_id:     orderId.toString(),
    items:        "FreshLanka Vegetable Order",
    currency:     "LKR",
    amount:       parseFloat(amount).toFixed(2),
    first_name:   buyerFirstName,
    last_name:    buyerLastName,
    email:        buyerEmail,
    phone:        buyerPhone,
    address:      "Sri Lanka",
    city:         "Colombo",
    country:      "Sri Lanka",
    hash,
    checkoutUrl:  PAYHERE_URLS[PAYHERE_MODE],
  };
}

module.exports = { buildPayHerePayload, verifyPayHereNotification };