// Shared helpers for the browser tests. Requires: npm i -D playwright  (then: npx playwright install chromium)
import { chromium } from 'playwright';
import fs from 'fs';
export const APP_URL = process.env.APP_URL || 'http://localhost:8081';
fs.mkdirSync('screenshots', { recursive: true });
export async function start(name, state) {
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 400, height: 860 }, ...(state ? { storageState: state } : {}) });
  const p = await ctx.newPage();
  const logs = [], dialogs = [];
  p.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|Failed to load resource/.test(m.text())) logs.push(`[console] ${m.text().slice(0, 240)}`); });
  p.on('pageerror', e => logs.push('[PAGEERROR] ' + e.message.slice(0, 300)));
  p.on('dialog', async d => { dialogs.push(d.message().replace(/\n+/g, ' ')); await d.accept(); });
  p.on('response', async r => {
    if (/localhost:500[23]/.test(r.url()) && r.status() >= 400) {
      let body = ''; try { body = (await r.text()).slice(0, 160); } catch {}
      logs.push(`[HTTP ${r.status()}] ${r.request().method()} ${r.url().replace('http://localhost', '')} ${body}`);
    }
  });
  let n = 0, pass = 0, fail = 0;
  const shot = async (label) => { await p.waitForTimeout(600); await p.screenshot({ path: `screenshots/${name}_${String(++n).padStart(2, '0')}_${label}.png` }); };
  const click = async (text, opts = {}) => { const loc = typeof text === 'string' ? p.getByText(text, { exact: opts.exact ?? false }) : p.getByText(text); await loc.nth(opts.nth ?? 0).click({ timeout: 8000 }); await p.waitForTimeout(opts.wait ?? 900); };
  const fill = async (ph, v) => { await p.getByPlaceholder(ph, { exact: false }).first().fill(v); };
  const tid = (id) => p.locator(`[data-testid="${id}"]`);
  const text = async () => (await p.evaluate(() => document.body.innerText)).replace(/[\u{F0000}-\u{FFFFF}]/gu, '').replace(/\n{2,}/g, '\n');
  const has = async (str) => (await text()).includes(str);
  const check = async (name, cond, info = '') => { const ok = typeof cond === 'function' ? await cond() : cond; ok ? pass++ : fail++; console.log(ok ? 'PASS' : 'FAIL', name, info); if (!ok) await shot('FAIL_' + name.replace(/\W+/g, '_').slice(0, 40)); return ok; };
  const step = async (name, fn) => { try { await fn(); } catch (e) { fail++; console.log('FAIL', name, '-', e.message.split('\n')[0]); await shot('ERR_' + name.replace(/\W+/g, '_').slice(0, 40)); } };
  const done = async () => { console.log(`--- ${pass}/${pass + fail} passed`); if (logs.length) console.log(logs.join('\n')); if (dialogs.length) console.log('dialogs:', dialogs.join(' || ')); };
  return { b, ctx, p, logs, dialogs, shot, click, fill, tid, text, has, check, step, done };
}
