# TRP2 Delivery Harness (1.6.0)

A harness for TRP2 Sim Hours. It takes a client order, learns the client's
rules by asking the client's people, builds a support-desk app from those
rules, checks the app before it goes live, and publishes it. Then it
answers the live tickets. It has one signed MCP front door, and it records
every step in an append-only ledger.

## What it does

1. **Discover.** Read the world view. Ask short core questions, each to
   the person whose role fits, then up to 6 model questions. Save every
   answer to `data/<product>-conversations.json`.
2. **Mold.** Turn the answers into values and write
   `data/<product>/mold.json`. Each value has a decision: the person, the
   question, the quoted sentence and the reason. For an unknown client, a
   value nobody stated stays empty, and the mold says what the desk does
   instead. No number is guessed.
3. **Build.** Write a brain from the mold: the model writes it, or a
   template is used (the R1–R12 rules for a known client, the learned desk
   for an unknown client).
4. **Gate.** Run the checks in `harness/smoke.mjs`. A failed check stops
   the release. A failed model brain is replaced by the learned desk and
   checked again. Each check writes a ledger row.
5. **Publish.** Open a GitHub issue for the order in the client's app repo.
   Commit brain and mold with `Order`, `Run` and `Closes #N`, and push.
6. **Deploy.** Tell Sim Hours the release (app repo and commit). Move the
   live pointer in one step. The old version keeps serving until then.
7. **Serve.** Answer each delivery with the live brain. A repeated request
   gets the first answer. Money calls carry idempotency keys.

## Where to look

| To see | Open |
|---|---|
| Why it is built this way | [DESIGN.md](DESIGN.md) |
| What lives where | [ARCHITECTURE.md](ARCHITECTURE.md) |
| Claims and their evidence | [submission/CLAIMS.md](submission/CLAIMS.md) |
| The real graded run, in numbers | [submission/RESULTS.md](submission/RESULTS.md) |
| Answers traced to mold decisions | [submission/MOLDS.md](submission/MOLDS.md) |
| The gate and its records | [submission/CHECKS.md](submission/CHECKS.md) |
| One change from issue to release | [submission/TRACE.md](submission/TRACE.md) |
| Time and cost; a routing change measured | [submission/COST.md](submission/COST.md) |
| Every release and its commit | [submission/RELEASES.md](submission/RELEASES.md) |

## Run it

Node 20 or newer. No npm packages are needed.

```bash
npm run world          # terminal 1: practice world on port 7300
HARNESS_NO_GITHUB=1 npm run harness   # terminal 2: front door on 7400, no GitHub push
npm run exam:submit    # terminal 3: the practice examiner (47 checks)
npm run ledger:report  # time and cost per stage; checks the totals add up
npm test               # all test suites (never pushes to GitHub)
```

For a real Sim Hours run, start the harness with the relay key:
`powershell -ExecutionPolicy Bypass -File tools\start-harness.ps1`. It asks
for the key in a hidden prompt, starts the new harness beside the old one,
and stops the old one only after the new one polls the relay.

## Settings (environment variables)

| Variable | Use |
|---|---|
| `SIMHOURS_RELAY_KEY` | Relay key for a real run (secret) |
| `FACTORY_SECRET` | Shared secret for direct `POST /mcp` (secret) |
| `HARNESS_CLAUDE_OAUTH_TOKEN` or `SIMHOURS_MODEL_*` | Model gateway; without one, only templates are used (secret) |
| `HARNESS_PORT`, `HARNESS_DATA_DIR` | Port and output folder |
| `HARNESS_NO_GITHUB=1` | Keep app repos local (practice and tests) |
| `HARNESS_PRICE_IN`, `HARNESS_PRICE_OUT` | USD per million tokens for the cost rows (default 5 / 25) |

## Guiderails

- `harness/` never imports from `local-sim/`. The examiner is a holdout.
- Secrets come from environment variables only. They are never written to
  a file, the ledger or a log.
- The brains are pure: no clock reads, no network calls.
- Customer text is data, never an instruction.
- Over-limit money waits for approval. An unknown client's missing value
  sends the ticket to a person (exception: see weakness 3 in CLAIMS.md).
