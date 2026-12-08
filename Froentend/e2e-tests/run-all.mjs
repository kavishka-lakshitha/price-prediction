// Runs every browser test in order. Start from an EMPTY database (migrations 001–007),
// with the ML service, both backend services and the web build running (see README.md).
import { spawnSync } from 'child_process';
const steps = [
  ['farmer.mjs', { U: '22222' }],   // farmer signs up, lists vegetables, edits, profile
  ['buyer.mjs', { U: '44444' }],    // buyer signs up, cart, checkout (COD + PayHere)
  ['orders.mjs', {}],               // farmer confirms + delivers, both get notifications
  ['misc.mjs', {}],                 // forgot password, search, matching, saved farms, forecast
  ['chat.mjs', {}],                 // buyer <-> farmer chat
  ['expiry.mjs', {}],               // tampered/expired login is rejected safely
];
let failed = 0;
for (const [file, env] of steps) {
  console.log(`\n=== ${file}`);
  const r = spawnSync(process.execPath, [file], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, ...env }, encoding: 'utf8' });
  process.stdout.write(r.stdout);
  failed += (r.stdout.match(/^FAIL/gm) || []).length;
}
console.log(failed ? `\n${failed} check(s) failed` : '\nAll browser checks passed');
process.exit(failed ? 1 : 0);
