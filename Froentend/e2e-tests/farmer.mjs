import { start, APP_URL } from './lib.mjs';
const T = await start('F');
const { p, click, fill, tid, has, check, step, shot, text } = T;
const U = process.env.U || String(Date.now() % 100000);
await p.goto(APP_URL, { waitUntil: 'networkidle' });

await step('signup validation', async () => {
  await click('Create Account', { exact: true });
  await p.getByText(/Create Farmer Account/i).click(); await p.waitForTimeout(500);
  await check('empty sign-up shows inline errors', async () => ((await text()).match(/required|valid|Select/gi) || []).length >= 3);
  await shot('signup_errors');
  await fill('Ranjith', 'Ranjith'); await fill('Kumara', 'Kumara'); await fill('891234567V', `1990${U.padStart(8, '0')}`);
  await fill('77 123 4567', '771234567'); await fill('yourname@gmail.com', `ranjith${U}@farm.lk`);
  await p.locator('select').first().selectOption('Matale');
  await fill('Min. 8 characters', 'Farmer123'); await fill('Re-enter password', 'Farmer123');
  await p.getByText(/Create Farmer Account/i).click(); await p.waitForTimeout(3500);
  await check('sign-up signs in and opens dashboard', async () => (await has('Quick Actions')) || (await has('Farm Overview')));
  await shot('dashboard');
});

await step('session survives reload', async () => {
  await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(2500);
  await check('still signed in after reload', async () => (await has('Quick Actions')) || (await has('Farm Overview')));
});

await step('my listings empty', async () => {
  await click('My Listings', { exact: true }); await p.waitForTimeout(1500);
  await check('empty state shown', () => has('No listings yet'));
  await shot('listings_empty');
});

await step('add vegetable validation', async () => {
  await click('Add a vegetable'); await p.waitForTimeout(800);
  await tid('veg-price').fill('0'); await tid('veg-qty').fill('5'); await tid('veg-date').fill('2030-01-01');
  await tid('publish-listing').click(); await p.waitForTimeout(800);
  await check('add form inline errors', async () => { const t = await text(); return /Enter the vegetable name/.test(t) && /price between/.test(t) && /YYYY-MM-DD/.test(t); });
  await shot('add_errors');
});

await step('add vegetable ok', async () => {
  await click('Carrot', { exact: true });
  await tid('veg-price').fill('240'); await tid('veg-qty').fill('120');
  await click('Today', { exact: true });
  await check('district prefilled from profile', () => has('Matale'));
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), tid('add-photo').click()]);
  await fc.setFiles(new URL('./carrot.jpg', import.meta.url).pathname); await p.waitForTimeout(800);
  await check('photo preview shown', () => has('Cover'));
  await p.waitForTimeout(1500);
  await check('market price hint shown', async () => (await has('market price')) || (await has('forecast next week')));
  await shot('add_filled');
  await tid('publish-listing').click(); await p.waitForTimeout(2500);
  await check('listing appears in My Listings', async () => (await has('Carrot')) && (await has('120 kg left')));
  await shot('listings_one');
});

await step('second listing (beans) via + button', async () => {
  await tid('new-listing').click(); await p.waitForTimeout(800);
  await click('Beans', { exact: true }); await tid('veg-price').fill('420'); await tid('veg-qty').fill('40');
  await tid('publish-listing').click(); await p.waitForTimeout(2500);
  await check('two listings', async () => (await has('Beans')) && (await has('Carrot')));
});

await step('edit listing', async () => {
  const id = await p.locator('[data-testid^="edit-"]').first().getAttribute('data-testid');
  await tid(id).click(); await p.waitForTimeout(800);
  await check('edit screen prefilled', async () => (await tid('veg-price').inputValue()) !== '');
  await tid('veg-price').fill('450'); await tid('publish-listing').click(); await p.waitForTimeout(2000);
  await check('price updated', () => has('450'));
});

await step('profile & validation', async () => {
  await p.getByLabel('Back', { exact: true }).last().click(); await p.waitForTimeout(1000);
  await click('My Profile', { exact: true }); await p.waitForTimeout(1500);
  await check('profile loads', async () => (await has('Farm details')) && (await has(`ranjith${U}@farm.lk`)));
  await p.getByLabel('Mobile').fill('12345'); await click('Save changes'); await p.waitForTimeout(800);
  await check('profile mobile validation', () => has('Sri Lankan mobile'));
  await p.getByLabel('Mobile').fill('0779876543'); await click('Save changes'); await p.waitForTimeout(1500);
  await check('profile saved', () => has('Profile updated'));
  await shot('profile');
  await p.getByLabel('Back', { exact: true }).last().click(); await p.waitForTimeout(800);
});

for (const label of ['Price Forecast', 'View Orders', 'Sell or Wait?', 'Messages', 'AI Assistant']) {
  await step(`open ${label}`, async () => {
    await click(label, { exact: true }); await p.waitForTimeout(2500);
    await shot(label.replace(/\W/g, ''));
    await check(`${label} opens`, async () => !(await has('Something went wrong')));
    await p.getByLabel('Back', { exact: true }).last().click(); await p.waitForTimeout(1000);
  });
}
console.log('FARMER_EMAIL', `ranjith${U}@farm.lk`);
await T.done();
await T.b.close();
