import crypto from 'crypto';
// Backend tests for checkout, PayHere payments, notifications, listing rules and validation.
// Run with both services up (and PAYHERE_* set the same as buyer-service):
//   PAYHERE_MERCHANT_ID=... PAYHERE_MERCHANT_SECRET=... node tests/run_checkout_tests.mjs
// Results: tests/checkout_results.json
import fs from 'fs';
const F = process.env.FARMER_URL || 'http://localhost:5002', B = process.env.BUYER_URL || 'http://localhost:5003';
const MERCHANT_ID = process.env.PAYHERE_MERCHANT_ID || '1211149', SECRET = process.env.PAYHERE_MERCHANT_SECRET || 'e2esecret';
const results = [];
let ok = 0, bad = 0;
const t = (name, cond, info = '') => { cond ? ok++ : bad++; results.push({ id: `CK-${String(results.length + 1).padStart(2, '0')}`, test: name, result: cond ? 'Pass' : 'Fail', actual: String(info || '') }); console.log(cond ? 'PASS' : 'FAIL', `CK-${String(results.length).padStart(2, '0')}`, name, info); };
const call = async (method, url, body, token, form) => {
  const h = {}; if (token) h.Authorization = 'Bearer ' + token;
  let b; if (form) { h['Content-Type'] = 'application/x-www-form-urlencoded'; b = new URLSearchParams(form).toString(); }
  else if (body !== undefined) { h['Content-Type'] = 'application/json'; b = JSON.stringify(body); }
  const r = await fetch(url, { method, headers: h, body: b });
  const text = await r.text(); let json; try { json = JSON.parse(text); } catch {}
  return { s: r.status, j: json, text };
};
const u = Date.now() % 100000;
// registration validation
let r = await call('POST', `${F}/api/auth/farmer`, { firstName: 'A1', lastName: 'B', nic: '123', phone: '12', email: 'x', district: 'Mars', password: 'short' });
t('farmer register rejects bad input with field errors', r.s === 400 && r.j.fields && Object.keys(r.j.fields).length >= 6, Object.keys(r.j.fields || {}).join(','));
r = await call('POST', `${F}/api/auth/farmer`, { firstName: 'Nimal', lastName: 'Perera', nic: `1990${String(u).padStart(8, '0')}`, phone: '0771234567', email: `nimal${u}@farm.lk`, district: 'Matale', password: 'Farmer123' });
t('farmer register ok + no password hash returned', r.s === 201 && r.j.user && !('password' in r.j.user), r.j.error || '');
const ftok = r.j.token, fid = r.j.user?.id;
r = await call('POST', `${F}/api/auth/buyer`, { firstName: 'Kamal', lastName: 'Silva', bizName: 'FreshMart Kandy', bizReg: `PV/${u}/2023`, bizType: 'Supermarket', phone: '+94711234567', email: `kamal${u}@shop.lk`, district: 'Kandy', password: 'Buyer1234' });
t('buyer register ok, mobile normalised', r.s === 201 && r.j.user.mobile === '0711234567', r.j.error || r.j.user?.mobile);
const btok = r.j.token, bid = r.j.user?.id;
r = await call('POST', `${F}/api/auth/login/buyer`, { email: `  KAMAL${u}@shop.lk `, password: 'Buyer1234' });
t('login trims + lowercases email', r.s === 200 && r.j.token);
// listings
r = await call('POST', `${F}/api/vegetables`, { name: 'Carrot', price: 0, quantity: -1, district: 'Nowhere', harvest_date: '2030-01-01' }, ftok);
t('listing validation', r.s === 400 && r.j.fields, Object.keys(r.j.fields || {}).join(','));
const fd = new FormData(); Object.entries({ name: 'Carrot', category: 'Root Vegetables', price: '250', quantity: '100', district: 'Matale', harvest_date: new Date().toISOString().slice(0, 10), description: 'Fresh' }).forEach(([k, v]) => fd.append(k, v));
let rr = await fetch(`${F}/api/vegetables`, { method: 'POST', headers: { Authorization: 'Bearer ' + ftok }, body: fd }); let j = await rr.json();
t('add listing', rr.status === 201, j.error || ''); const vid = j.data?.id;
const fd2 = new FormData(); Object.entries({ name: 'Beans', category: 'Beans & Pods', price: '400', quantity: '30', district: 'Matale' }).forEach(([k, v]) => fd2.append(k, v));
j = await (await fetch(`${F}/api/vegetables`, { method: 'POST', headers: { Authorization: 'Bearer ' + ftok }, body: fd2 })).json(); const vid2 = j.data?.id;
r = await call('GET', `${B}/listings/vegetables?q=carr&district=Matale&sort=price_asc`);
t('buyer search filter', r.s === 200 && r.j.data.some(x => x.id === vid) && !r.j.data.some(x => x.id === vid2));
r = await call('GET', `${B}/orders/abc`, undefined, btok); t('bad id -> 400', r.s === 400);
// checkout
r = await call('POST', `${B}/orders/checkout`, { items: [{ vegetable_id: vid, quantity: 500 }], delivery_address: 'No 12, Temple Road, Kandy', contact_mobile: '0711234567', payment_method: 'COD' }, btok);
t('checkout over stock -> 409', r.s === 409 && r.j.problems?.[0]?.available === 100, r.j.error);
r = await call('POST', `${B}/orders/checkout`, { items: [], delivery_address: 'x', contact_mobile: '1', payment_method: 'Card' }, btok);
t('checkout validation', r.s === 400 && Object.keys(r.j.fields).length === 4, Object.keys(r.j.fields || {}).join(','));
r = await call('POST', `${B}/orders/checkout`, { items: [{ vegetable_id: vid, quantity: 10 }, { vegetable_id: vid2, quantity: 2.5 }], delivery_address: 'No 12, Temple Road, Kandy', contact_mobile: '0711234567', payment_method: 'PayHere', note: 'Morning delivery' }, btok);
t('checkout 2 items', r.s === 201 && r.j.data.orders.length === 2 && r.j.data.total === 3500, `${r.j.error || ''} total=${r.j.data?.total}`);
const ref = r.j.data?.checkout_ref; const oid = r.j.data?.orders?.[0]?.id;
r = await call('GET', `${F}/api/vegetables/${vid}`); t('stock reduced', Number(r.j.data.quantity) === 90);
r = await call('GET', `${F}/api/notifications`, undefined, ftok); t('farmer notified of new orders', r.j.data.filter(n => n.type === 'order').length === 2, r.j.data.map(n => n.title).join(';'));
// payhere
r = await call('POST', `${B}/payments/payhere/start`, { checkout_ref: ref }, btok);
t('payhere start returns signed link', r.s === 200 && /checkout\/FL.*sig=/.test(r.j.data.checkoutUrl) && r.j.data.amount === 3500, r.j.error || '');
const page = await call('GET', r.j.data.checkoutUrl.replace(/^https?:\/\/[^/]+/, B));
t('checkout page posts to sandbox with hash', page.s === 200 && page.text.includes('sandbox.payhere.lk') && /name="hash" value="[0-9A-F]{32}"/.test(page.text));
const tampered = await call('GET', r.j.data.checkoutUrl.replace(/^https?:\/\/[^/]+/, B).replace(/sig=.{5}/, 'sig=00000'));
t('tampered link rejected', tampered.s === 400);
const md5u = s => crypto.createHash('md5').update(s).digest('hex').toUpperCase();
const n = { merchant_id: MERCHANT_ID, order_id: ref, payhere_amount: '3500.00', payhere_currency: 'LKR', status_code: '2', payment_id: '320025071278' };
r = await call('POST', `${B}/payments/notify`, undefined, null, { ...n, md5sig: 'BAD' }); t('forged notify rejected', r.s === 400);
r = await call('GET', `${B}/orders/checkout/${ref}`, undefined, btok); t('still unpaid after forged notify', r.j.data.payment_status === 'Unpaid');
n.md5sig = md5u(n.merchant_id + n.order_id + n.payhere_amount + n.payhere_currency + n.status_code + md5u(SECRET));
r = await call('POST', `${B}/payments/notify`, undefined, null, n); t('valid notify accepted', r.s === 200);
r = await call('GET', `${B}/orders/checkout/${ref}`, undefined, btok); t('checkout now Paid', r.j.data.payment_status === 'Paid');
// farmer updates status -> buyer notified
r = await call('PATCH', `${F}/orders/${oid}/status`, { status: 'Confirmed' }, ftok); t('farmer confirms', r.s === 200);
r = await call('GET', `${B}/notifications`, undefined, btok); t('buyer notified (placed, paid, confirmed)', ['Order placed', 'Payment received', 'Order Confirmed'].every(x => r.j.data.some(n => n.title === x)), r.j.data.map(n => n.title).join(';'));
const nid = r.j.data[0].id;
r = await call('PATCH', `${F}/api/notifications/${nid}/read`, undefined, ftok); t('cannot mark another user\'s notification', r.s === 404);
// delete rules
r = await call('DELETE', `${F}/api/vegetables/${vid}`, undefined, ftok); t('delete with open orders -> 409', r.s === 409, r.j.error);
r = await call('PATCH', `${B}/orders/${oid}/cancel`, undefined, btok); t('buyer cancels', r.s === 200);
r = await call('DELETE', `${F}/api/vegetables/${vid}`, undefined, ftok); t('delete with history -> soft delete', r.s === 200 && /history/.test(r.j.message), r.j.message);
r = await call('GET', `${B}/orders/${oid}`, undefined, btok); t('order history still there', r.s === 200 && r.j.data.vegetable_name === 'Carrot');
r = await call('GET', `${B}/listings/vegetables/${vid}`); t('removed listing hidden from buyers', r.s === 404);
// messages
r = await call('POST', `${B}/messages`, { receiver_id: fid, content: 'x'.repeat(1001) }, btok); t('message too long', r.s === 400);
r = await call('POST', `${B}/messages`, { receiver_id: 999999, content: 'hi' }, btok); t('message to unknown farmer', r.s === 404);
r = await call('POST', `${B}/messages`, { receiver_id: fid, content: 'Hello, is carrot available?' }, btok); t('message ok', r.s === 201);
r = await call('PUT', `${B}/buyers/${bid}/profile`, { mobile: '123', newPassword: 'abc' }, btok); t('profile validation', r.s === 400 && r.j.fields.mobile && r.j.fields.newPassword);
r = await fetch(`${F}/api/auth/login/farmer`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad json' }); j = await r.json(); t('bad JSON -> 400 friendly', r.status === 400 && /JSON/.test(j.error));
console.log(`${ok}/${ok + bad} passed`);
fs.writeFileSync(new URL('./checkout_results.json', import.meta.url), JSON.stringify({ date: new Date().toISOString(), passed: ok, total: ok + bad, results }, null, 2));
process.exit(bad ? 1 : 0);
