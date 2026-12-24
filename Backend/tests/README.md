# TeleVital Backend Tests

Automated integration and security tests covering the "must never break" rules: authentication, role and hospital access boundaries, referral lifecycle concurrency, inactive account blocking, invite integrity, follow-up single-write rules, and rate limiting.

## Requirements

- **Local MongoDB server running** on `127.0.0.1:27017` (unless overridden via `TEST_MONGODB_URI`).
- Tests connect to `televital_test` by default and **drop the database before each suite**.
- For safety, `tests/helpers/testEnv.js` refuses to run unless the MongoDB URI points to `127.0.0.1` or `localhost` and the database name ends in `_test`. Tests never load `Backend/.env`.

## How to run

From `Backend/`:

```bash
npm test
```

This runs `node --test --test-concurrency=1 "tests/**/*.test.js"` so each test file runs sequentially in its own process against a clean `televital_test` database.
