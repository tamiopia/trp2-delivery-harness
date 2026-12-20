# Architecture: file by file

This file says what lives where and why. `DESIGN.md` says why the harness
works this way. This file says where each file belongs.

## 1. The tree today

```
trp2-delivery-harness/
├─ README.md                   How to run it
├─ package.json                Every command, one place
├─ DESIGN.md                   Why it works this way: door, mold, gate, deploy, routing
├─ ARCHITECTURE.md             This file: what lives where
│
├─ harness/                    THE PRODUCT. Never imports from local-sim/.
│  ├─ server.mjs               HTTP + MCP front door, order stages, publish, deliveries, ledger
│  ├─ sign.mjs                 HMAC and Standard Webhooks signature checks
│  ├─ relay.mjs                Sim Hours relay polling workers
│  ├─ mcp-client.mjs           MCP client for world tools
│  ├─ facts.mjs                Reads world answers: ticket/order shapes, busy and "try again" errors
│  ├─ text.mjs                 Ticket text readers (defect, used, injected instructions)
│  ├─ policy-from-answers.mjs  Answers -> policy values (no silent defaults; $ € £)
│  ├─ mold.mjs                 Writes mold.json with one decision (source, quote, reason) per value
│  ├─ model.mjs                Model gateway; tokens, time and cost per order
│  ├─ builder.mjs              Mold -> brain (model, or R1-R12 / learned-desk template)
│  ├─ decide.mjs               Pure brain for the known client: rules R1-R12
│  ├─ desk.mjs                 Pure learned desk for unknown clients; packing report
│  ├─ smoke.mjs                The gate: 11 checks (unknown client), 3 (known client)
│  └─ persist.mjs              State save/load, so a restart resumes orders
│
├─ local-sim/                  Practice Sim Hours. A holdout: harness/ never imports it.
│  ├─ world.mjs                Practice world (Halden Trail): people, services, faults
│  ├─ world-real.mjs           Practice world with the real tool names and shapes
│  ├─ world-ai.mjs             Larkspur-like world with model-played people
│  ├─ data.mjs                 Practice tickets, worked examples, change text
│  ├─ simhours-self.mjs        Examiner: contract, shift, change, grade (npm run exam:*)
│  ├─ simhours.mjs             Probe, worked examples, full run
│  ├─ ai-shift.mjs             Shift driver for world-ai
│  ├─ mcp-client.mjs, sign.mjs Own copies (no sharing with harness/)
│
├─ tools/
│  ├─ test-all.mjs             All suites (npm test); never pushes to GitHub
│  ├─ facts-test.mjs, text-test.mjs, halden-replay-test.mjs, relay-mock-test.mjs,
│  │  real-world-test.mjs, real-world-mock.mjs      The suites test-all runs
│  ├─ ledger-report.mjs        Time and cost per stage/order/delivery; checks totals add up
│  ├─ start-harness.ps1        Blue-green start on 7400/7401 with the relay key typed in hidden
│  └─ fixtures/                Real Factory tool list, real tickets
│
├─ data/                       Run output, generated, not in git
│  ├─ ledger.jsonl             One row per order, stage, check, build, release, delivery
│  ├─ <product>-conversations.json
│  └─ <product>/mold.json, brain.mjs, repo/
│
└─ submission/                 Evidence for the grader
   ├─ CLAIMS.md                Each claim -> its file; weaknesses
   ├─ RESULTS.md               Real run numbers, practice numbers, tests
   ├─ MOLDS.md                 Logged answers -> mold decisions
   ├─ CHECKS.md                The gate, its records, rule coverage
   ├─ TRACE.md                 One change: issue -> commit -> ledger -> release
   ├─ COST.md                  Time and cost per stage; routing change measured
   ├─ RELEASES.md              Every release and its commit, reconciled
   └─ evidence/
      ├─ real-run/             Ledger, conversations, molds, brain, client repo commits
      └─ practice/             Ledgers, reports, molds, test log
```

## 2. The rules that keep it clean

1. **`harness/` is the product.** If a file is not needed to serve the
   front door, it does not go in `harness/`. The submission is this folder.
2. **`harness/` never imports from `local-sim/`.** The examiner and its
   expected answers are a holdout. One import would leak them into the
   builders' reach. Check it with:
   `grep -rn "from '.*local-sim" harness/ || echo CLEAN`
   (Comments mention it. An `import` must never.)
3. **`data/` is output, not source.** The harness writes it. Nothing in it
   is edited by hand. It can be deleted and rebuilt by running the exam.
4. **`submission/` is evidence, not code.** Every line there must trace to
   a file or a run. A number with no file behind it must not be written.
5. **One job per file.** A file over about 300 lines is a smell. Split it.
6. **The brain is pure.** `decide.mjs` reads no clock and makes no network
   call. The door fetches the facts and passes them in. That is what makes
   the same ticket give the same answer every time.
7. **Secrets come from env vars only.** `SIMHOURS_RELAY_KEY`, `FACTORY_SECRET`,
   `HARNESS_CLAUDE_OAUTH_TOKEN` or `SIMHOURS_MODEL_API_KEY`. No secret is
   written into a file, the ledger or a log, or returned by a tool.
8. **Tests never publish.** Every test sets `HARNESS_NO_GITHUB=1`, so a
   test run cannot create public repos or issues.

## 3. Where a new file goes

| You are adding | Put it in |
|---|---|
| A new MCP tool | `harness/server.mjs` now; `harness/tools/` when it grows |
| A new policy rule | `harness/decide.mjs`, and a case in `smokeChecks()` |
| A stage (discover, build, gate, deploy) | `harness/stages/` when split out |
| A helper used by both door and brain | `harness/lib/` |
| A world call | `harness/mcp-client.mjs` callers, never inline fetch |
| A practice ticket or answer | `local-sim/data.mjs` |
| A new check on the harness | `local-sim/simhours-self.mjs` |
| A claim about the harness | `submission/CLAIMS.md` with its file |
| A design reason | `DESIGN.md` |

## 4. The next split (not done yet)

`harness/server.mjs` is about 1,700 lines and does six jobs: door, discovery,
build, gate, publish and deliveries. This breaks rule 5. The split below is
the next step. It was not done before the graded run, so that the tested
file would stay the same.

```
harness/
├─ server.mjs          http, auth, jsonrpc dispatch only      (~150)
├─ tools/
│  ├─ describe.mjs     the six describe fields
│  ├─ orders.mjs       submit_order, order_status
│  └─ deliver.mjs      deliver, approval.decided
├─ stages/
│  ├─ discover.mjs     world_brief + the questions
│  ├─ build.mjs        the mold and the app for this product
│  ├─ gate.mjs         the checks that must pass first
│  └─ deploy.mjs       blue-green: new version beside old, switch
├─ brain/
│  ├─ decide.mjs       pure decisions
│  └─ policy.mjs       limits, fees, the holiday change
└─ lib/
   ├─ sign.mjs         HMAC
   ├─ mcp-client.mjs   world calls with retry
   ├─ ledger.mjs       one append-only writer
   └─ store.mjs        orders, products, answers, pending
```

Move one module at a time, and run `npm test` after each move. A move that leaves the exam green
is safe; a move that does not is reverted.

## 5. How the pieces talk

```
Sim Hours ──signed MCP (relay.mjs polls, or POST /mcp)──> harness/server.mjs
                                                              │
   order ───────────────────────────────────────────────────┐ │ deliver
   discovery ─ mcp-client.mjs ─> world (view, ask_person,   │ │
               policy-from-answers.mjs   policy_read)       │ │
   mold ────── mold.mjs ─> data/<product>/mold.json         │ │
   build ───── builder.mjs ─> brain.mjs  (model.mjs or a    │ │
                              template: decide.mjs/desk.mjs)│ │
   gate ────── smoke.mjs ─> check rows                      │ │
   publish ─── gh: issue + commit "Closes #N" -> client repo│ │
   deploy ──── mark_build_complete / report_change_live     │ │
               live pointer moves                           │ ▼
                                       live brain (pure) <──┘ facts from world
                                             │                (payments, helpdesk)
                                             ▼
                                    world calls with idempotency keys
   every step ──> data/ledger.jsonl (append only)
```

One direction only. The door calls the brain and the world. The brain calls
nothing. The world calls nothing. That is why a delivery can be replayed and
get the same answer.
