import { start, APP_URL } from './lib.mjs';
const T = await start('C');
const { p, click, fill, has, check, step, shot } = T;
const back = async () => { await p.getByLabel('Back', { exact: true }).last().click(); await p.waitForTimeout(1000); };
const login = async (role, email, pw) => {
  await p.goto(APP_URL, { waitUntil: 'networkidle' });
  await click('Sign In', { exact: true }); await click(role === 'farmer' ? "I'm a Farmer" : "I'm a Buyer");
  await fill(role === 'farmer' ? 'you@farm.lk' : 'info@yourbusiness.lk', email); await p.locator('input[type=password]').fill(pw);
  await click(role === 'farmer' ? 'Sign In as Farmer' : 'Sign In as Buyer', { wait: 3000 });
};
await step('buyer sends message', async () => {
  await login('buyer', 'kamal44444@shop.lk', 'Buyer5678');
  await p.getByText('Carrot').first().click(); await p.waitForTimeout(2000);
  await p.getByLabel('Chat with farmer').click(); await p.waitForTimeout(1500);
  await p.getByLabel('Message').fill('Hello, can you deliver 20 kg on Monday?');
  await p.keyboard.press('Enter'); await p.waitForTimeout(400);
  const btns = p.locator('div[tabindex="0"]'); await btns.last().click(); await p.waitForTimeout(1500);
  await check('buyer sees sent message', () => has('deliver 20 kg on Monday'));
  await shot('buyer_chat');
});
await step('sign out buyer', async () => {
  await p.evaluate(() => localStorage.clear());
});
await step('farmer replies', async () => {
  await login('farmer', 'ranjith22222@farm.lk', 'Farmer123');
  await click('Messages', { exact: true, wait: 2000 });
  await check('conversation listed', () => has('FreshMart Kandy'));
  await p.getByText('FreshMart Kandy').first().click(); await p.waitForTimeout(2000);
  await check('farmer sees buyer message', () => has('deliver 20 kg on Monday'));
  await p.getByLabel('Message').fill('Yes, Monday morning is fine.');
  await p.locator('div[tabindex="0"]').last().click(); await p.waitForTimeout(1500);
  await check('farmer reply shown', () => has('Monday morning is fine'));
  await shot('farmer_chat');
});
await T.done(); await T.b.close();
