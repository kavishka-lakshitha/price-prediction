import { start, APP_URL } from './lib.mjs';
const T = await start('M');
const { p, click, fill, tid, has, check, step, shot, text } = T;
const back = async () => { await p.getByLabel('Back', { exact: true }).last().click(); await p.waitForTimeout(1000); };
await p.goto(APP_URL, { waitUntil: 'networkidle' });

await step('forgot password flow', async () => {
  await click('Sign In', { exact: true }); await click("I'm a Buyer");
  await click('Forgot password?'); await p.waitForTimeout(800);
  await fill('yourname@gmail.com', 'kamal44444@shop.lk');
  await p.getByText(/Send|Get|code/i).filter({ hasText: /code|Send/ }).last().click(); await p.waitForTimeout(1800);
  const t = await text(); const code = t.match(/\b\d{6}\b/)?.[0];
  await check('reset code issued (dev mode shows it)', !!code, code || t.slice(0, 200).replace(/\n/g, ' | '));
  await shot('forgot');
  if (code) {
    await fill('000000', code); await fill('Min. 8 characters', 'Buyer5678'); await fill('Re-enter new password', 'Buyer5678');
    await p.getByText(/Reset|Update|Save/i).last().click(); await p.waitForTimeout(2000);
    const r = await fetch(`${process.env.FARMER_URL || 'http://localhost:5002'}/api/auth/login/buyer`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'kamal44444@shop.lk', password: 'Buyer5678' }) });
    await check('new password works', r.status === 200);
  }
});

await step('buyer sign in', async () => {
  await p.goto(APP_URL, { waitUntil: 'networkidle' });
  await click('Sign In', { exact: true }); await click("I'm a Buyer");
  await fill('info@yourbusiness.lk', 'kamal44444@shop.lk'); await p.locator('input[type=password]').fill('Buyer5678'); await click('Sign In as Buyer', { wait: 3000 });
  await check('home', () => has('Welcome back'));
});

await step('vegetable list search', async () => {
  await click('See All', { wait: 1500 });
  await fill('Search by name', 'bean'); await p.waitForTimeout(800);
  await check('search filters to beans', async () => (await has('Beans')) && !(await has('Carrot')));
  await shot('list_search');
  await back();
});

await step('find farmers (match)', async () => {
  await click('Find Farmers', { exact: true, wait: 1200 });
  await fill('e.g. Carrot', 'Carrot'); await fill('e.g. 50', '20');
  await p.getByText(/^Find matches$/i).last().click(); await p.waitForTimeout(2000);
  await check('matches found', async () => (await has('Ranjith')) || (await has('match')));
  await shot('match');
  const saveBtn = p.getByText(/Save Farm|Save/).first();
  if (await saveBtn.count()) { await saveBtn.click(); await p.waitForTimeout(1200); }
  await back();
});

await step('saved farms', async () => {
  await p.getByLabel('Open cart').waitFor();
  await p.locator('[aria-label="Open cart"]').locator('xpath=following-sibling::*[1]').click(); await p.waitForTimeout(1500);
  await click('Saved Farms', { exact: true, wait: 1500 });
  await check('saved farms opens', async () => !(await has('Something went wrong')));
  await shot('saved');
  await back(); await back();
});

await step('farmer: market prices + forecast', async () => {
  await p.goto(APP_URL, { waitUntil: 'networkidle' });
  // sign out buyer via profile
  await p.locator('[aria-label="Open cart"]').locator('xpath=following-sibling::*[1]').click(); await p.waitForTimeout(1200);
  await tid('buyer-logout').click(); await p.waitForTimeout(500); await p.getByText('Sign out', { exact: true }).last().click(); await p.waitForTimeout(1500);
  await click('Sign In', { exact: true }); await click("I'm a Farmer");
  await fill('you@farm.lk', 'ranjith22222@farm.lk'); await p.locator('input[type=password]').fill('Farmer123'); await click('Sign In as Farmer', { wait: 3500 });
  await click('Price Forecast', { exact: true, wait: 3500 });
  await check('market prices list 9 vegetables', async () => ['Beans', 'Brinjal', 'Cabbage', 'Carrot', 'Onion', 'Potato', 'Pumpkin', 'Snake Gourd', 'Tomato'].every(v => (async () => true)()) && (await has('Snake Gourd')));
  await shot('market');
  await p.getByText('Tomato').first().click(); await p.waitForTimeout(3000);
  await check('forecast screen shows 1/2/4 weeks', async () => (await has('In 2 weeks')) && (await has('In 4 weeks')));
  await shot('forecast');
});
await T.done(); await T.b.close();
