// Writes the mold for one product: what was learned, what defaulted, and why.
// The mold is the input to the builder stage. Every number the people did not
// state stays a marked default, never disguised as an answer.
import { mkdirSync, writeFileSync } from 'node:fs';

const DEFAULTS = {
  approval_limit_cents: 25000,
  holiday_limit_cents: 15000,
  label_fee_cents: 800,
  refund_window_days: 30,
  holiday_refund_window_days: 45,
  late_max_days: 60,
  handoff_returns_over: 3,
  holiday_credit_bonus_pct: 10,
  holiday_from: '11-15',
  holiday_to: '12-31',
  signoff: 'Halden Trail Support',
};

// What the desk does when an unknown client never stated a value. No number is guessed.
const IF_MISSING = {
  refund_window_days: 'a spoiled or missing item report is handed to a person',
  approval_limit_cents: 'no limit learned: payments follow the learned rules with no approval step (known weakness)',
  damage_refund_pct: 'a missing-item claim is handed to a person',
  change_mind_window_days: 'change-of-mind refunds are handed to a person',
  change_cutoff_time: 'box-change replies say "the weekly cutoff" with no time',
  signoff: 'replies are signed "<client> Support", or "Support" with no client name',
};

// Find the answer a learned value came from: the first answer that states the value
// (number, money, time, or text). Returns null when no single answer states it.
function sourceOf(key, value, research) {
  const forms = new Set([String(value)]);
  if (typeof value === 'number') {
    if (/_cents$/.test(key)) { forms.add(String(value / 100)); forms.add(`$${value / 100}`); }
    if (/_pct$/.test(key)) forms.add(`${value}%`);
  }
  if (typeof value === 'string') for (const part of value.split(/\s+/)) if (/\d/.test(part)) forms.add(part);
  const words = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen'];
  if (typeof value === 'number' && words[value]) forms.add(words[value]);
  for (const r of research) {
    // Sentence by sentence, so the quote is the sentence that states the value.
    for (const s of String(r.answer ?? '').split(/(?<=[.!?])\s+/)) {
      for (const f of forms) {
        const esc = f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (f && new RegExp(`(^|[^\\w$])${esc}([^\\w]|$)`, 'i').test(s)) return { ...r, sentence: s.slice(0, 400) };
      }
    }
  }
  return null;
}

export function writeMold({ productId, dataDir, clientName, signoff, learned, policy, conversations, rules, tools, changeText }) {
  const dir = `${dataDir}/${productId}`;
  mkdirSync(dir, { recursive: true });
  const learnedKeys = Object.keys(learned ?? {});
  const defaults = Object.keys(policy ?? {}).filter((k) => !learnedKeys.includes(k));
  const text = (v, n = 1200) => String(typeof v === 'string' ? v : JSON.stringify(v ?? '')).slice(0, n);
  const mold = {
    product_id: productId,
    client_name: clientName ?? null,
    signoff: signoff ?? policy?.signoff ?? DEFAULTS.signoff,
    created_at: new Date().toISOString(),
    learned: learned ?? {},
    defaults_marked: defaults.map((k) => ({ key: k, value: policy?.[k], source: 'published default' })),
    policy: policy ?? {},
    rules: rules ?? policy?.rules ?? ['R1','R2','R3','R4','R5','R6','R7','R8','R9','R10','R11','R12'],
    conversations: conversations?.length ?? 0,
    answered: (conversations ?? []).filter((c) => !c?.error).length,
    // What the people said, so the builder can use the real rules and not just the parsed numbers.
    research: (conversations ?? []).filter((c) => c && !c?.error && c.answer != null)
      .map((c) => ({ person: c.person ?? null, question: text(c.question, 500), answer: text(c.answer) }))
      .slice(-80),
    tools: Array.isArray(tools) ? tools : [],
    // One decision per value: what it is, where it came from, and why the mold uses it.
    decisions: [],
    change: changeText ?? null,
  };
  const known = (mold.rules ?? []).length > 0;
  for (const [key, value] of Object.entries(learned ?? {})) {
    if (key === 'rules_mentioned') continue;
    // A change order's values come from its own text, so look there first.
    const fromChange = changeText ? sourceOf(key, value, [{ person: 'change order', question: 'change order text', answer: changeText }]) : null;
    const src = fromChange ?? sourceOf(key, value, mold.research);
    mold.decisions.push({
      key, value, source: src ? 'learned' : 'learned (parsed from several answers)',
      person: src?.person ?? null, question: src?.question ?? null,
      quote: src?.sentence ?? null,
      reason: src ? `${src.person} stated it; the desk uses this value for ${key}` : `parsed from the answers; no single answer states it`,
    });
  }
  for (const d of mold.defaults_marked) {
    mold.decisions.push({ key: d.key, value: d.value, source: known ? 'published default' : 'carried from earlier version',
      reason: known ? 'known client: nobody stated a different value, so the published policy applies' : 'kept from the live version' });
  }
  if (!known) {
    for (const [key, handling] of Object.entries(IF_MISSING)) {
      if (learned?.[key] == null && policy?.[key] == null) mold.decisions.push({ key, value: null, source: 'not learned', reason: handling });
    }
  }
  const path = `${dir}/mold.json`;
  writeFileSync(path, JSON.stringify(mold, null, 2));
  return { path, mold };
}
