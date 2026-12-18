---
summary: >-
  One-instance trial of the old API connection pool size, following
  slow-checkout: with the pool back at its old size, request queue time
  at the evening peak fell to almost nothing against the instance left
  on the smaller pool, which confirms the cause of the slow checkout
  page. Next is to restore the pool size on every instance, in infra.
  Data, script, chart and the saved config change are in the companion
  directory. A sample md.
project: shop
---

# 2026-11-10 Pool size trial

_A sample `mds/` entry with a companion directory. Not a real trial; it
shows a working document whose data, script, chart and saved source sit
beside it in [2026-11-10-pool-size-trial/](2026-11-10-pool-size-trial/).
Delete both once you have your own._

## Context

[slow-checkout](2026-11-06-slow-checkout.md) traced the slow checkout
page to an `infra` change that halved the API's connection pool
([pool-size.diff](2026-11-10-pool-size-trial/pool-size.diff)). Its next
step was to restore the old size on one instance and compare.

## Trial

On 2026-11-09, `api-2` ran with the pool back at 20 while `api-1`
stayed at 10; both took the same share of traffic. Queue time over the
evening peak (18:00-19:00 UTC), in 5-minute buckets, is in
[queue-time.tsv](2026-11-10-pool-size-trial/queue-time.tsv).

## Result

| Instance | Pool size | Requests | Queue time p50 (ms) | Queue time p95 (ms) | Worst p95 (ms) |
|---|--:|--:|--:|--:|--:|
| api-1 | 10 | 23,610 | 34 | 170 | 261 |
| api-2 | 20 | 23,644 | 2 | 10 | 14 |

![Request queue time p95 per instance over the evening peak](2026-11-10-pool-size-trial/queue-time.svg)

With the same load, requests on `api-1` waited for a connection and
requests on `api-2` did not; the wait on `api-1` rose and fell with
the request rate. The table and the chart come from
[compare.py](2026-11-10-pool-size-trial/compare.py), which says how
each column is computed; the directory's
[README](2026-11-10-pool-size-trial/README.md) lists the files.

## Status

Cause confirmed. Next: restore the pool size on every instance, as a
change in `infra`, after asking its owners why it was lowered.
