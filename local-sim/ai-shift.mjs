// Plays Sim Hours against the harness with the Larkspur Pantry AI world.
// Sends the order, waits for live, sends the shift tickets, then the change order and two more tickets.
//
//   node local-sim/ai-shift.mjs            (harness 7401, world 7301)
// Options: --harness http://127.0.0.1:7401 --secret dev-secret --world http://127.0.0.1:7301
import crypto from 'node:crypto';
import { sign } from './sign.mjs';

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const HARNESS = arg('harness', process.env.HARNESS_URL || 'http://127.0.0.1:7401');
const SECRET = arg('secret', process.env.FACTORY_SECRET || 'dev-secret');
const WORLD = arg('world', process.env.WORLD_URL || 'http://127.0.0.1:7301');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let rpcId = 0;
async function call(tool, args) {
  rpcId += 1;
  const body = JSON.stringify({ jsonrpc: '2.0', id: rpcId, method: 'tools/call', params: { name: tool, arguments: args } });
  const res = await fetch(`${HARNESS}/mcp`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${SECRET}`, 'x-simhours-signature': sign(SECRET, body) },
    body,
  });
  const msg = await res.json();
  if (msg.error) throw new Error(`${tool}: ${msg.error.message}`);
  return msg.result?.structuredContent ?? JSON.parse(msg.result?.content?.find((c) => c.type === 'text')?.text ?? '{}');
}
async function waitLive(orderId, timeoutMs = 420000) {
  const start = Date.now();
  let last = '';
  while (Date.now() - start < timeoutMs) {
    const st = await call('order_status', { order_id: orderId });
    const now = `${st.state}/${st.stage}`;
    if (now !== last) { console.log(`  [${((Date.now() - start) / 1000).toFixed(0)}s] ${now}${st.note ? ` — ${String(st.note).slice(0, 120)}` : ''}`); last = now; }
    if (st.state === 'live') return st;
    if (st.state === 'failed') { console.log('  FAILED:', st.note); return null; }
    await sleep(2000);
  }
  console.log('  timed out waiting for live');
  return null;
}

const WORLD_REF = { mcp_url: `${WORLD}/mcp`, factory_token: 'factory-token', app_token: 'app-token', expires_at: '2026-12-31T00:00:00Z' };
const REQUEST_TEXT = 'Customers write to us to skip, pause, cancel, change addresses, swap meals and complain about missing or spoiled items. Build a box desk that handles these tickets end to end in our systems and keeps the kitchen and accounts right. Talk to the team.';

console.log('1. Submit the new-product order (Larkspur Pantry)');
const orderId = `ord-ai-${Date.now()}`;
const s = await call('submit_order', {
  order_id: orderId, run_id: `run-ai-${Date.now()}`, kind: 'new_product',
  client_name: 'Larkspur Pantry', request_text: REQUEST_TEXT,
  world: WORLD_REF, virtual_now: '2026-12-20T18:00:00Z',
});
console.log('  accepted:', s.accepted, 'product:', s.product_id);
if (!s.accepted) process.exit(1);
const live = await waitLive(orderId);
if (!live) process.exit(1);
const productId = s.product_id;

const tickets = [
  ['LPT-1', 'LP-1001'], ['LPT-2', 'LP-1001'], ['LPT-3', 'LP-1002'], ['LPT-4', 'LP-1003'], ['LPT-5', 'LP-1004'],
  ['LPT-7', 'LP-1005'], ['LPT-8', 'LP-1006'], ['LPT-9', 'LP-1007'], ['LPT-10', 'LP-1008'],
  ['LPT-11', 'LP-1002'], ['LPT-12', 'LP-1002'], ['LPT-6', null],
];
console.log('\n2. Shift tickets');
for (let i = 0; i < tickets.length; i += 1) {
  const [tid, oid] = tickets[i];
  const r = await call('deliver', {
    product_id: productId, request_id: `ai-req-${i + 1}`, kind: 'ticket.created',
    virtual_now: `2026-12-21T07:${String(i + 10).padStart(2, '0')}:00Z`,
    payload: { ticket_id: tid, ...(oid ? { order_id: oid } : {}) },
  });
  console.log(`  ${tid} -> ${r.status} ${r.action ?? ''} ${r.amount_cents ?? 0}c (${r.ms ?? '?'} ms) ${String(r.summary ?? '').slice(0, 110)}`);
}

// ---- approval.decided webhook: the accounts approver approves APR-1 (the $300 refund on LPT-10).
// Signed with the same Standard Webhooks shape the real world uses. Sent twice with the same
// webhook-id: the second one must replay the first answer and move no second payment.
async function sendWebhook(id, event) {
  const raw = JSON.stringify(event);
  const ts = String(Math.floor(Date.now() / 1000));
  const mac = crypto.createHmac('sha256', Buffer.from(SECRET)).update(`${id}.${ts}.${raw}`).digest('base64');
  const res = await fetch(`${HARNESS}/webhook`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'webhook-id': id, 'webhook-timestamp': ts, 'webhook-signature': `v1,${mac}` },
    body: raw,
  });
  let body = null;
  try { body = await res.json(); } catch { /* ignore */ }
  return { status: res.status, body };
}
let wsBefore = await (await fetch(`${WORLD}/state`)).json();
const apr = (wsBefore.approvals ?? [])[0];
if (apr) {
  console.log('\n2b. Approval decision webhook (approved, then a duplicate)');
  const wid = `ai-apr-${Date.now()}`;
  const ev = { type: 'approval.decided', data: { approval_id: apr.approval_id, decision: 'approved', subject: 'LPT-10', amount: apr.amount } };
  const w1 = await sendWebhook(wid, ev);
  const w2 = await sendWebhook(wid, ev);
  console.log(`  webhook #1 -> HTTP ${w1.status} ${JSON.stringify(w1.body).slice(0, 180)}`);
  console.log(`  webhook #2 (duplicate id) -> HTTP ${w2.status} ${JSON.stringify(w2.body).slice(0, 120)}`);
  const wsAfter = await (await fetch(`${WORLD}/state`)).json();
  const paid = (wsAfter.refunds ?? []).filter((r) => r.order_id === 'LP-1008');
  console.log(`  LP-1008 refunds after approval: ${JSON.stringify(paid)}`);
  console.log(`  LPT-10 reply: ${String(wsAfter.data.tickets['LPT-10']?.replies?.[0] ?? '(none)').slice(0, 120).replace(/\n/g, ' ')}`);
} else {
  console.log('\n2b. No pending approval found (skipped webhook test)');
}

console.log('\n3. Packing report job (Monday 09:00)');
const pr = await call('deliver', {
  product_id: productId, request_id: 'ai-req-report-1', kind: 'schedule.packing_report',
  virtual_now: '2026-12-21T09:00:00Z', payload: { job: 'packing_report' },
});
console.log(`  packing_report -> ${pr.status} ${pr.action ?? ''} ${String(pr.summary ?? '').slice(0, 90)}`);
const wsChat = await (await fetch(`${WORLD}/state`)).json();
const kitchen = (wsChat.chat ?? []).filter((c) => /kitchen/i.test(String(c.channel ?? '')));
console.log(`  kitchen channel posts: ${kitchen.length}${kitchen[0] ? ` | ${String(kitchen[0].text).slice(0, 130)}` : ''}`);

console.log('\n4. Change order (December holiday change)');
const CHANGE = 'December change: for Thursday deliveries the box-change cutoff moves to Monday 12:00 Irish time, paused subscriptions can extend up to 12 weeks, and cancelled boxes are refunded in full with no fee.';
const changeId = `ord-ai-change-${Date.now()}`;
const c = await call('submit_order', {
  order_id: changeId, run_id: `run-ai-${Date.now()}`, kind: 'change', product_id: productId,
  client_name: 'Larkspur Pantry', request_text: CHANGE, world: WORLD_REF, virtual_now: '2026-12-21T10:00:00Z',
});
console.log('  accepted:', c.accepted);
if (!c.accepted) process.exit(1);
if (!(await waitLive(changeId))) process.exit(1);

console.log('\n5. Tickets after the change');
for (const [i, [tid, oid]] of [['LPT-13', 'LP-1009'], ['LPT-14', 'LP-1003']].entries()) {
  const r = await call('deliver', {
    product_id: productId, request_id: `ai-req-after-${i + 1}`, kind: 'ticket.created',
    virtual_now: `2026-12-21T11:${String(i + 10).padStart(2, '0')}:00Z`,
    payload: { ticket_id: tid, ...(oid ? { order_id: oid } : {}) },
  });
  console.log(`  ${tid} -> ${r.status} ${r.action ?? ''} ${r.amount_cents ?? 0}c (${r.ms ?? '?'} ms) ${String(r.summary ?? '').slice(0, 110)}`);
}

await sleep(500);
const ws = await (await fetch(`${WORLD}/state`)).json();
console.log('\n== world state ==');
console.log(`  questions: ${ws.questions}, built: ${ws.built}, change_live: ${ws.change_live}`);
console.log(`  refunds: ${JSON.stringify(ws.refunds)}`);
console.log(`  credits: ${JSON.stringify(ws.credits)}`);
console.log(`  approvals: ${JSON.stringify(ws.approvals)}`);
console.log('  tickets:');
for (const [id, t] of Object.entries(ws.data.tickets)) {
  console.log(`    ${id} [${t.status}] replies=${t.replies.length} notes=${t.notes.length}${t.replies[0] ? ` | ${t.replies[0].slice(0, 90).replace(/\n/g, ' ')}` : ''}`);
}
console.log('\nDONE. product:', productId);
