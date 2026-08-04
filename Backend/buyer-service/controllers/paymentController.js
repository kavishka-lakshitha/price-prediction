const crypto = require('crypto');

// PayHere hash generate
const generateHash = (req, res) => {
  try {
    const {
      merchant_id, order_id, amount, currency
    } = req.body;

    const secret     = process.env.PAYHERE_MERCHANT_SECRET;
    const merchantId = process.env.PAYHERE_MERCHANT_ID;

    // Hash = MD5(merchant_id + order_id + amount + currency + MD5(secret).toUpperCase())
    const hashedSecret = crypto
      .createHash('md5')
      .update(secret)
      .digest('hex')
      .toUpperCase();

    const hash = crypto
      .createHash('md5')
      .update(merchantId + order_id + amount + currency + hashedSecret)
      .digest('hex')
      .toUpperCase();

    return res.json({ success: true, hash, merchant_id: merchantId });
  } catch (err) {
    console.error('generateHash error:', err);
    return res.status(500).json({ success: false, error: 'Hash generation failed' });
  }
};

// PayHere notify (webhook)
const paymentNotify = (req, res) => {
  try {
    console.log('PayHere Notify:', req.body);
    // ඔයාගේ DB update logic මෙතන — order status update
    res.sendStatus(200);
  } catch (err) {
    console.error('paymentNotify error:', err);
    res.sendStatus(500);
  }
};

module.exports = { generateHash, paymentNotify };