# Backend Load Test

## Status

The repository now has a repeatable application/indexer benchmark at
`backend/src/integration/backend-load.test.ts`, runnable with:

```bash
pnpm --dir backend test:load
```

The test drives the actual galaxy, recent-player, battle-list, and leaderboard
Express routers with 24 concurrent workers for five seconds by default. It
also runs the actual indexer poll, event decoder, and event processor over 5,000
simulated `claimed` events, fetched in 100-event pages. Concurrency, duration,
and event count can be changed with `LOAD_TEST_CONCURRENCY`,
`LOAD_TEST_DURATION_MS`, and `LOAD_TEST_EVENTS`.

## Results

No throughput or p95 numbers are recorded yet: the benchmark was not executed
in the current environment. The workspace dependencies were not installed,
and the requested backend dependency installation was skipped. Docker, k6,
and autocannon were also unavailable. Consequently, there is no evidence here
for requests per second, p95 latency, or an observed bottleneck; no performance
claim should be inferred from this report.

## Measurement Limits

The checked-in harness intentionally mocks the Postgres pool and Soroban RPC
edges. It measures Express routing/serialization and indexer decoding/processor
overhead, not database query plans, connection-pool contention, RPC latency, or
production capacity. Its output labels those doubles explicitly. A staging run
against seeded PostgreSQL and a controlled RPC event source is still required
before using the results to make live-wave capacity decisions.

When run, the harness prints total requests, requests per second, read-route
p95 latency, simulated events per second, elapsed indexer time, concurrency,
and runtime version. Record the full output here together with the host CPU,
memory, Node.js version, seed size, and exact benchmark settings before
comparing runs.