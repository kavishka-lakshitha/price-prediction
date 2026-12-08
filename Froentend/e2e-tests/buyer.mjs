import crypto from 'crypto';
import { start, APP_URL } from './lib.mjs';
const T = await start('B');
const { p, ctx, click, fill, tid, has, check, step, shot, text } = T;
const U = process.env.U || String(Date.now() % 100000);
const back = async () => { await p.getByLabel('Back', { exact: true }).last().click(); await p.waitForTimeout(900); };
await p.goto(APP_URL, { waitUntil: 'networkidle' });

await step('buyer sign-up', async () => {
  await click('Create Account', { exact: true });
  await click('Buyer', { exact: true });
  await fill('Kamal', 'Kamal'); await fill('Jayasinghe', 'Silva'); await fill('FreshMart Kandy', 'FreshMart Kandy');
  await fill('PV/1234/2023', `PV/${U}/2023`); await fill('77 123 4567', '711234567'); await fill('info@freshmart.lk', `kamal${U}@shop.lk`);
  const sels = p.locator('select');
  await sels.nth(0).selectOption('Supermarket'); await sels.nth(1).selectOption('Kandy');
  await fill('Min. 8 characters', 'Buyer1234'); await fill('Re-enter password', 'Buyer1234');
  await p.getByText(/Create Buyer Account/i).click(); await p.waitForTimeout(3500);
  await check('buyer lands on home', () => has('Welcome back'));
  await shot('home');
});

await step('cart starts empty', async () => {
  await p.getByLabel('Open cart').first().click(); await p.waitForTimeout(900);
  await check('empty cart message', () => has('Your cart is empty'));
  await back();
});

await step('product page + add to cart', async () => {
  await p.getByText('Carrot').first().click(); await p.waitForTimeout(2000);
  await check('detail shows price', () => has('Total for'));
  await p.getByLabel('Increase quantity').click(); await p.getByLabel('Increase quantity').click();
  await p.getByLabel('Add to cart').click(); await p.waitForTimeout(700);
  await check('toast: added to cart', () => has('added to cart'));
  await shot('detail_added');
  await back();
  await p.getByText('Beans').first().click(); await p.waitForTimeout(2000);
  await p.getByLabel('Add to cart').click(); await p.waitForTimeout(500);
  await back();
  await check('cart badge shows 2', async () => (await p.getByLabel('Open cart').first().innerText()).includes('2'));
});

await step('cart page', async () => {
  await p.getByLabel('Open cart').first().click(); await p.waitForTimeout(900);
  await check('cart lists 2 items from 1 farm', () => has('2 items from 1 farm'));
  await shot('cart');
});

await step('checkout validation', async () => {
  await tid('cart-checkout').click(); await p.waitForTimeout(900);
  await tid('checkout-address').fill('short'); await tid('checkout-mobile').fill('12');
  await tid('place-order').click(); await p.waitForTimeout(700);
  await check('checkout inline errors', async () => (await has('full delivery address')) && (await has('Sri Lankan mobile')));
  await shot('checkout_errors');
});

await step('place COD order', async () => {
  await tid('checkout-address').fill('No 12, Temple Road, Kandy'); await tid('checkout-mobile').fill('0711234567');
  await tid('place-order').click(); await p.waitForTimeout(3000);
  await check('success screen (COD)', async () => (await text()).includes('Order placed!'));
  await shot('success_cod');
  await click('View my orders'); await p.waitForTimeout(2000);
  await check('my orders shows 2 COD orders', async () => ((await text()).match(/Cash on delivery/g) || []).length >= 2);
  await shot('my_orders');
});

await step('cart cleared after checkout', async () => {
  await back();
  await check('cart badge gone', async () => !(await p.getByLabel('Open cart').first().innerText()).match(/\d/));
});

let ref;
await step('buy now with PayHere', async () => {
  await p.getByText('Carrot').first().click(); await p.waitForTimeout(2000);
  await click('Buy Now'); await p.waitForTimeout(900);
  await tid('checkout-address').fill('No 12, Temple Road, Kandy'); await tid('checkout-mobile').fill('0711234567');
  await tid('pay-PayHere').click();
  const popupP = ctx.waitForEvent('page', { timeout: 8000 }).catch(() => null);
  await tid('place-order').click();
  const popup = await popupP; await p.waitForTimeout(2500);
  if (popup) { await popup.waitForLoadState('domcontentloaded').catch(() => {}); console.log('   payhere page url:', popup.url().slice(0, 80)); await popup.close(); }
  await check('PayHere page opened', !!popup);
  await check('success screen says payment pending', () => has('payment pending'));
  ref = (await text()).match(/FL[A-Z0-9]{6,30}/)?.[0];
  await shot('pending');
});

await step('PayHere confirms -> app shows Paid', async () => {
  const md5u = (s) => crypto.createHash('md5').update(s).digest('hex').toUpperCase();
  const r0 = await fetch(`${process.env.FARMER_URL || 'http://localhost:5002'}/api/auth/login/buyer`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: `kamal${U}@shop.lk`, password: 'Buyer1234' }) }).then(r => r.json());
  const co = await fetch(`${process.env.BUYER_URL || 'http://localhost:5003'}/orders/checkout/${ref}`, { headers: { Authorization: 'Bearer ' + r0.token } }).then(r => r.json());
  const n = { merchant_id: process.env.PAYHERE_MERCHANT_ID || '1211149', order_id: ref, payhere_amount: co.data.total.toFixed(2), payhere_currency: 'LKR', status_code: '2', payment_id: '3200' };
  n.md5sig = md5u(n.merchant_id + n.order_id + n.payhere_amount + n.payhere_currency + n.status_code + md5u(process.env.PAYHERE_MERCHANT_SECRET || 'e2esecret'));
  const st = await fetch(`${process.env.BUYER_URL || 'http://localhost:5003'}/payments/notify`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(n) });
  await check('notify accepted', st.status === 200);
  await click('Check payment status', { exact: true }); await p.waitForTimeout(1500);
  await check('app shows payment successful', () => has('Payment successful!'));
  await shot('paid');
});

await step('notifications', async () => {
  await click('Continue shopping'); await p.waitForTimeout(1500);
  await p.locator('div[tabindex="0"]').filter({ has: p.locator('text=') }).first().waitFor({ timeout: 100 }).catch(() => {});
  await p.goto(APP_URL, { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
});
await ctx.storageState({ path: 'buyer_state.json' });
console.log('BUYER_EMAIL', `kamal${U}@shop.lk`, 'REF', ref);
await T.done(); await T.b.close();
