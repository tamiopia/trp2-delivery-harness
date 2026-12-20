// Time and cost report from the ledger: per order, per stage, per change, and
// for deliveries. Checks that the stage rows add up to each order_cost row.
// Usage: node tools/ledger-report.mjs [data/ledger.jsonl] [--run <run_id>] [--md]
import { readFileSync } from 'node:fs';

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--run') ?? 'data/ledger.jsonl';
const runId = args.includes('--run') ? args[args.indexOf('--run') + 1] : null;
const md = args.includes('--md');

const rows = readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
const orderRun = new Map(rows.filter((r) => r.kind === 'order').map((r) => [r.order_id, r.run_id]));
const inRun = (r) => !runId || r.run_id === runId || orderRun.get(r.order_id) === runId;

const stages = rows.filter((r) => r.kind === 'stage' && inRun(r));
const costs = rows.filter((r) => r.kind === 'order_cost' && inRun(r));
const products = new Set(stages.map((r) => r.product_id));
const releases = rows.filter((r) => r.kind === 'release' && inRun(r));
const versions = new Set(releases.map((r) => r.version));
const deliveries = rows.filter((r) => r.kind === 'delivery' && (!runId || versions.has(r.version)));

const sum = (list, f) => list.reduce((a, r) => a + Number(f(r) ?? 0), 0);
const usd = (n) => `$${n.toFixed(4)}`;
const out = [];
const line = (s = '') => out.push(s);

line(md ? '| Order | Stage | Route | ms | Model calls | Tokens in/out | USD (API equiv.) |' : 'order / stage / route / ms / calls / tokens in,out / usd');
if (md) line('|---|---|---|---|---|---|---|');
let mismatches = 0;
for (const c of costs) {
  const mine = stages.filter((s) => s.order_id === c.order_id);
  for (const s of mine) {
    const m = s.model ?? {};
    line(md
      ? `| ${s.order_id} | ${s.stage} | ${s.route ?? ''} | ${s.ms} | ${m.calls ?? 0} | ${m.input_tokens ?? 0}/${m.output_tokens ?? 0} | ${usd(m.usd_api_equivalent ?? 0)} |`
      : `${s.order_id} / ${s.stage} / ${s.route ?? ''} / ${s.ms} / ${m.calls ?? 0} / ${m.input_tokens ?? 0},${m.output_tokens ?? 0} / ${usd(m.usd_api_equivalent ?? 0)}`);
  }
  const ms = sum(mine, (s) => s.ms);
  const calls = sum(mine, (s) => s.model?.calls);
  const cost = sum(mine, (s) => s.model?.usd_api_equivalent);
  // Stage marks are taken back to back, so the stage sum can only trail the
  // order total by the few ms spent between the last mark and the cost row.
  const ok = Math.abs(ms - c.ms) <= 50 && calls === (c.model?.calls ?? 0) && Math.abs(cost - (c.model?.usd_api_equivalent ?? 0)) < 0.0005;
  if (!ok) mismatches += 1;
  line(md
    ? `| **${c.order_id} total** | | ${ok ? 'adds up' : 'DOES NOT ADD UP'} | ${c.ms} | ${c.model?.calls ?? 0} | ${c.model?.input_tokens ?? 0}/${c.model?.output_tokens ?? 0} | ${usd(c.model?.usd_api_equivalent ?? 0)} |`
    : `${c.order_id} TOTAL ${c.ms} ms, ${c.model?.calls ?? 0} calls, ${usd(c.model?.usd_api_equivalent ?? 0)} -> ${ok ? 'adds up' : 'DOES NOT ADD UP'} (stages: ${ms} ms, ${calls} calls, ${usd(cost)})`);
}

line();
const byVersion = new Map();
for (const d of deliveries) {
  const k = `${d.version} (${d.route ?? 'desk'})`;
  const v = byVersion.get(k) ?? { n: 0, ms: 0, money: 0, calls: 0 };
  v.n += 1; v.ms += Number(d.ms ?? 0); v.money += Number(d.amount_cents ?? 0); v.calls += Number(d.model_calls ?? 0);
  byVersion.set(k, v);
}
line(md ? '| Deliveries by version (route) | Count | Total ms | Mean ms | Model calls | Money decided |' : 'deliveries: version (route) / count / total ms / mean ms / model calls / money');
if (md) line('|---|---|---|---|---|---|');
for (const [k, v] of byVersion) {
  line(md
    ? `| ${k} | ${v.n} | ${v.ms} | ${Math.round(v.ms / v.n)} | ${v.calls} | $${(v.money / 100).toFixed(2)} |`
    : `${k} / ${v.n} / ${v.ms} / ${Math.round(v.ms / v.n)} / ${v.calls} / $${(v.money / 100).toFixed(2)}`);
}
line();
line(`Products: ${products.size}. Orders: ${costs.length}. Order totals that do not add up: ${mismatches}.`);
console.log(out.join('\n'));
process.exitCode = mismatches ? 1 : 0;
