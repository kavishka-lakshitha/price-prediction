import { start, APP_URL } from './lib.mjs';
const T = await start('O');
const { p, ctx, click, fill, tid, has, check, step, shot, text } = T;
const back = async () => { await p.getByLabel('Back', { exact: true }).last().click(); await p.waitForTimeout(1000); };
await p.goto(APP_URL, { waitUntil: 'networkidle' });

await step('farmer sign-in errors', async () => {
  await click('Sign In', { exact: true }); await click("I'm a Farmer");
  await fill('you@farm.lk', 'not-an-email'); await p.locator('input[type=password]').fill('x'); await click('Sign In as Farmer', { wait: 800 });
  await check('bad email format message', () => has('valid email'));
  await fill('you@farm.lk', 'ranjith22222@farm.lk'); await p.locator('input[type=password]').fill('WrongPass1'); await click('Sign In as Farmer', { wait: 1500 });
  await check('wrong password message', () => has('Incorrect email or password'));
  await shot('signin_error');
  await p.locator('input[type=password]').fill('Farmer123'); await click('Sign In as Farmer', { wait: 3500 });
  await check('farmer dashboard', () => has('Quick Actions'));
});

await step('farmer notifications', async () => {
  await p.getByLabel('My profile').waitFor();
  await p.locator('div[tabindex="0"]').filter({ has: p.locator('svg') }).nth(1).click().catch(() => {});
  await p.waitForTimeout(1500);
  if (!(await has('ORDERS & PAYMENTS'))) { await back().catch(() => {}); }
});

await step('notifications list', async () => {
  // open via header bell: the bell is the 2nd header icon after language toggle
  await p.goto(APP_URL, { waitUntil: 'networkidle' }); await p.waitForTimeout(2500);
  const bells = p.locator('div[tabindex="0"]').filter({ hasText: '' });
  await p.evaluate(() => {}); // no-op
});

await step('view orders: confirm + deliver', async () => {
  await click('View Orders', { exact: true }); await p.waitForTimeout(2500);
  await check('orders list shows pending orders', () => has('Pending'));
  await p.getByText(/^#\d+/).first().click(); await p.waitForTimeout(800);
  await check('order shows delivery address', () => has('Temple Road'));
  await check('order shows paid online', () => has('Online (PayHere) · Paid'));
  await shot('order_expanded');
  await click('Confirm Order', { exact: true, wait: 1500 });
  await check('status changed to Confirmed', async () => (await text()).includes('Confirmed'));
  await click('Mark Delivered', { exact: true, wait: 1500 });
  await check('status changed to Delivered', async () => (await text()).includes('Delivered'));
  await shot('order_delivered');
  await back();
});

await step('farmer notifications screen', async () => {
  await p.getByLabel('My profile').waitFor();
  const headerBtns = p.locator('[aria-label="My profile"]');
  // the notifications bell sits just before the profile button
  await headerBtns.locator('xpath=preceding-sibling::*[1]').click(); await p.waitForTimeout(2000);
  await check('order notifications listed', async () => (await has('New order received')) && (await has('Order paid')));
  await shot('farmer_notifications');
  await back();
});

await step('sign out', async () => {
  await click('My Profile', { exact: true, wait: 1500 });
  await tid('farmer-logout').click(); await p.waitForTimeout(600);
  await click('Sign out', { exact: true, nth: 1, wait: 1500 }).catch(async () => { await p.getByText('Sign out', { exact: true }).last().click(); await p.waitForTimeout(1500); });
  await check('back at start screen', () => has('Create Account'));
  await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  await check('stays signed out after reload', () => has('Create Account'));
});

await step('buyer sees delivered + notification', async () => {
  await click('Sign In', { exact: true }); await click("I'm a Buyer");
  await fill('info@yourbusiness.lk', 'kamal44444@shop.lk'); await p.locator('input[type=password]').fill('Buyer1234'); await click('Sign In as Buyer', { wait: 3000 });
  await click('My Orders', { exact: true, wait: 2000 });
  await check('buyer order shows Delivered', () => has('Delivered'));
  await back();
  await p.locator('[aria-label="Open cart"]').locator('xpath=preceding-sibling::*[1]').click(); await p.waitForTimeout(2000);
  await check('buyer notification: Order Delivered', () => has('Order Delivered'));
  await shot('buyer_notifications');
});
await T.done(); await T.b.close();
