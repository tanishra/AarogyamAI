# Load Test Results — 2026-11-20 (updated 2026-11-27)

Environment: prod compose stack on dev host (M-series Mac, Docker Desktop).
Tool: autocannon, 50 connections, 20s. 2026-11-27 re-run: in-network fetch
loop (50 conns equivalent), 30s, **observed through Prometheus/Grafana**.

## Monitoring-observed run (2026-11-27)

Load driven inside `aarogyam-prod_internal` against `backend:3001/health`,
metrics scraped live by Prometheus (`--profile monitoring`):

| Metric observed | Value | Source |
|---|---|---|
| Requests attempted | ~282k in 30s (~9.4k rps) | in-container loop |
| Shed at app limiter | `unmatched 429` rate ≈ 8.1k rps | `rate(http_requests_total[30s])` |
| Admitted `/health` 200 | ~0.1 rps sustained post-limit | same |
| p99 admitted latency | **4.9ms** | `histogram_quantile(0.99, rate(http_request_duration_seconds_bucket[1m]))` |
| Errors on admitted path | 0 | counter has no 5xx |

Key observation: shed requests are labelled `unmatched` with status `429`
because the limiter middleware runs **before** routing — expected label
behavior, not a metrics bug. Route labels remained ID-free throughout.

## Edge path (https://localhost → nginx → app)

| Target | Throughput | p50 | p99 | Notes |
|---|---|---|---|---|
| `/health` | 42.6k req/s attempted → ~15 req/s admitted | 9ms | 47ms | 852k non-2xx = **nginx edge limiter (10r/s + burst) rejecting — working as designed** |

## App path (inside compose network → backend:3001)

| Target | Throughput | p50 | p99 | Notes |
|---|---|---|---|---|
| `/readyz` | 12.1k req/s attempted | 3ms | 9ms | 2000 2xx then 429s — **app limiter (2000/5min per IP) working as designed**; admitted-path latency excellent |

## Findings

- Rate limiting verified end-to-end at both layers (edge + app). Under attack
  load the edge sheds ~99.96% of traffic before the app sees it.
- Admitted-path latency p99 < 10ms on health endpoints — ample headroom.
- Throughput ceiling is limiter-bound, not CPU-bound — raise edge zone rates
  or app `maxRequests` if real capacity needed >10r/s/IP.
- Single-IP perspective only — real multi-user spread across IPs gets the
  full per-IP allowance each.

## Follow-ups

- Re-run against authenticated endpoints when a load-safe test account exists.
- Consider `429` (not 503) at nginx for limit hits: add `limit_req_status 429`.

## Multi-client edge test (2026-11-30, `scripts/loadtest-multi.sh`)

Method: N parallel containers on the compose `edge` network, each with a
distinct source IP (verified in nginx access log: per-IP 200s at 5.5r/s
each with combined rate over the single-IP cap). Latency measured on
admitted (non-429) responses only — rejection latency (~0.3ms) is not a
meaningful capacity signal.

### API path (`/api/patient/encounters`, unauthenticated → 401 path)

| Metric | Value |
|---|---|
| Clients × duration | 10 × 30s |
| Attempted | ~959k (~32k rps aggregate) |
| Admitted | 1,890 (63 r/s aggregate) |
| Shed (429) | 957,650 (99.8%) |
| Errors (5xx/conn) | 0 |
| Admitted latency (worst client) | p50 1.6ms / p95 8.0ms / p99 28.9ms |
| Prometheus corroboration | 1,842 401s in overlapping 2m window — consistent |

Interpretation: per-IP edge limit is 10r/s + burst 20; 10 IPs ⇒ theoretical
ceiling ~100r/s+Bursts. Observed 63r/s (63%) — refill tokens under
continuous total flood are consumed probabilistically. Zero 5xx under a
32k-rps flood: the edge sheds load without degrading admitted traffic
(p99 stays under 30ms).

### Health path (`/readyz`) — single-IP behavior note

`location ~ ^/(health|readyz)$` shares the `api_edge` zone (burst 5).
A single flooding client starves its own bucket to zero admission
(nodelay semantics) — observed 100% 429 under self-flood while unrelated
clients still pass. Health probes from real LBs are low-rate and unaffected.

### Counting pitfall fixed during this test

`limit_req_status 429` means shed requests are 4xx, not 5xx. An earlier
version of the script counted `<500` as success, inflating "ok" numbers.
Any future harness must classify 429 separately.
