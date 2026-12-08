import { start, APP_URL } from './lib.mjs';
const T = await start('X');
const { p, check, has, shot } = T;
await p.goto(APP_URL, { waitUntil: 'networkidle' });
// A token that looks valid (future expiry) but has a bad signature -> server answers 401
const payload = Buffer.from(JSON.stringify({ id: 2, role: 'farmer', exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
const fake = `eyJhbGciOiJIUzI1NiJ9.${payload}.badsignature`;
await p.evaluate((s) => localStorage.setItem('FL_SESSION', s), JSON.stringify({ role: 'farmer', token: fake, user: { id: 2, first_name: 'Ranjith', district: 'Matale' } }));
await p.reload(); const seen = await p.getByText('session has expired', { exact: false }).waitFor({ timeout: 6000 }).then(() => true).catch(() => false);
await check('rejected session returns to start screen', () => has('Create Account'));
await check('user told the session expired', seen);
await check('saved session removed', async () => (await p.evaluate(() => localStorage.getItem('FL_SESSION'))) === null);
await shot('expired');
await T.done(); await T.b.close();
