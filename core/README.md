# Core: crash-safe decision log + rule engine

Core of an approval inbox for AI agents: a crash-safe decision log plus a rule engine. Made-up data, runs locally, no dependencies (Node 20+).

- `src/log.js`: append-only log. Each entry is `{seq, prev, id, event, hash}` and the hash covers the previous hash, so any edit, deletion or reorder breaks the chain. Every append is fsynced. On open, the log keeps the valid prefix and truncates a torn or corrupt tail. Entries carry an `id`, so retrying after a crash never duplicates a decision.
- `src/rules.js`: pure reducer. Low-risk requests are auto-approved. High-risk requests need two different humans (the submitting agent cannot approve). A rejection needs a reason and is final. Invalid decisions are recorded as violations, not applied.
- `replay(entries)` rebuilds state from the log and always gives the same result.

## Hard problem
After a crash in the middle of a write, restart must give an identical history, and replay must give an identical result.

## Proof
`cd core && npm test` runs a failure-injection suite: it crashes at every byte offset of every append in a 9-event workload, restarts, retries, and checks that the file bytes, the head hash and the replayed state equal a no-crash reference run. It also tests tampering, deletion, dedupe and each rule.
