# Mini buzon

A small, local-only demo: simulated AI agents leave tasks in a mailbox, and a person approves or rejects each one. History is saved to a local JSON file.

Built from scratch. It contains no real accounts, keys, users, or online services. All data is made up.

## Run

```
npm test
npm start
```

Open http://127.0.0.1:3000. No dependencies to install (Node 18+).

## Layout

- `store.js` data model and local JSON storage
- `server.js` small HTTP API and static files, bound to localhost
- `index.html`, `app.js`, `style.css` simple approval screen
- `store.test.js` tests

## License

MIT


## Core (core/)

`core/` has an append-only, crash-safe decision log with a hash chain, a rules engine (high-risk actions need two approvals), deterministic replay, and a failure-injection test suite. See `core/README.md`.
