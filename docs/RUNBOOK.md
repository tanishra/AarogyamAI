# Runbook — AarogyamAI operations

## Deploy (single-host, docker-compose.prod.yml)

```bash
cp .env.production.example .env   # fill secrets (JWT_*, MFA_ENCRYPTION_KEY, POSTGRES_PASSWORD, SMTP_*)
docker compose -f docker-compose.prod.yml build
docker compose -f docker-compose.prod.yml run --rm migrate   # schema first
docker compose -f docker-compose.prod.yml up -d
docker compose -f docker-compose.prod.yml exec backend curl -sf localhost:3001/readyz
```

Migrations are idempotent; always run `migrate` before app containers on upgrade.

The prod stack runs under compose project `aarogyam-prod` — fully separate
containers/volumes from the dev stack (default project `aarogyamai`). The
names intentionally differ so the two can never stomp each other's postgres
or redis.

## Monitoring

```bash
docker compose -f docker-compose.prod.yml --profile monitoring up -d
```

- `GET /metrics` — Prometheus exposition (request rate/latency by
  method+route+status, db pool gauges, llm circuit, lockouts, rl rejections).
  Route labels are normalized patterns — raw paths never leak into labels.
- Prometheus scrapes `backend:3001/metrics` over the edge network; no host
  port. Check targets: `docker exec aarogyam-prod-prometheus-1
  wget -qO- localhost:9090/api/v1/targets`.
- Grafana on `127.0.0.1:3002` (localhost-only — SSH tunnel in prod),
  `GRAFANA_ADMIN_PASSWORD` in env. Datasource + "AarogyamAI — Backend"
  dashboard auto-provisioned from `./docker/grafana/provisioning/`.
- `SENTRY_DSN` optional — unset = zero-cost no-op; set = errors captured via
  the global error handler with request-id tags. Never blocks startup.
- `NEXT_PUBLIC_SENTRY_DSN` optional — frontend monitoring (server/edge/browser
  via instrumentation hooks). Browser DSN is baked into the client bundle at
  image build time — set it before `docker compose build`, then rebuild.
  Both SDKs pin a restrictive `dataCollection` baseline (no user info, cookies,
  headers, bodies, query params, LLM/DB content) — v11 defaults would
  otherwise collect clinical data.

## Realtime

- `GET /api/events/stream` — SSE for queue updates. Authenticated Bearer
  (client uses fetch streaming, not EventSource — keeps the token out of
  URLs/logs). Cross-instance fanout via Redis pub/sub `queue:events`.
  Response sets `X-Accel-Buffering: no` so the nginx edge does not buffer
  frames; 25s heartbeat keeps idle connections alive. Dashboards poll at
  120s as a fallback if the stream drops.

## Health

- `GET /health` — liveness (always 200 when process up)
- `GET /readyz` — readiness: `{ database, redis, llm }`. `llm: "degraded"` =
  provider circuit open; API still serves (AI features return safe fallbacks).

## Rollback

```bash
git checkout <previous-tag>            # e.g. post-production
docker compose -f docker-compose.prod.yml build && up -d
# DB rollback only if the deploy included a migration:
cd packages/backend && npm run migrate down <NNN_name>.sql   # .sql suffix required
```

## Backup / restore

```bash
# Daily pg_dump loop (enable once): writes to ./backups, 14-day retention
docker compose -f docker-compose.prod.yml --profile backup up -d backup

# Restore drill (dump → scratch DB → verify) — run periodically:
./scripts/restore-verify.sh <container> aarogyam aarogyam
```

## Edge (nginx)

- Only 80/443 published; backend/frontend have no host ports.
- Self-signed cert auto-generated on first boot — replace with real certs in
  `./docker/nginx/certs/` (server.crt / server.key) for production.
- Edge limits: api 10r/s, web 30r/s per IP → 429 on excess.

## CSRF posture

- Authentication is `Authorization: Bearer` only — no cookies are set or read
  anywhere in the stack (verified G6). CSRF tokens are therefore not
  applicable: browsers never attach Bearer tokens ambiently, and CORS runs
  with `credentials: false`.
- If cookie-based auth is ever introduced, add CSRF middleware
  (`csurf`-style synchronizer tokens) and set `credentials: true` in the same
  change.
- Refresh-token theft response: replaying a rotated refresh token revokes the
  whole family — all user sessions are invalidated and a per-user iat cutoff
  rejects every refresh token issued before the detection
  (`refresh:cutoff:<userId>` in Redis, cleared on next successful login).

## Alert thresholds (suggested)

Wire these in Grafana contact points or an external alertmanager — the
metrics all exist; thresholds are policy, not code:

| Signal | Alert when | Why |
|---|---|---|
| 5xx rate | `rate(http_requests_total{status=~"5.."}[5m]) > 0.02` of total | real errors, not sheds |
| Admitted p99 | `histogram_quantile(0.99, ...[5m]) > 1` (1s) | saturation |
| `db_pool_waiting` | `> 0` sustained 5m | pool exhaustion |
| `llm_circuit_open` | `= 1` for >5m | provider outage |
| `llm_fallback_total` | `rate > 0.16/s` (≈10/min) | fallback storm — already log-alerted |
| `account_lockouts_total` | `rate > 5/h` | credential stuffing wave |
| `rate_limit_rejections_total` | `rate > 100/s` sustained | active attack vs organic burst |

## Incident quick reference

| Symptom | Check | Fix |
|---|---|---|
| 503 on /readyz | `checks` field in response | restart failed dep; verify DATABASE_URL/REDIS_URL |
| 429 storms | `rl:*` keys in redis | confirm limiter buckets; attackers share one IP → WAF |
| Account locked | `lockout:lock:<email>` key TTL | `DEL` the key or wait 15min |
| LLM unavailable | `/readyz` llm=degraded; logs `[LLMService] provider circuit opened` | provider creds/quota; circuit auto-resets in 60s |
| Audit verify fails | `POST /api/audit/verify` response lists tampered ids | investigate DB tampering; restore from backup if needed |
| MFA lockouts | user can't verify TOTP | admin resets `mfa_enabled`/`mfa_secret` (encrypted) |

## Known ops notes

- Backend tests need `TZ=UTC`, Postgres + Redis containers up.
- `npm run migrate` defaults to `up`; `down` needs the `.sql` suffix.
- Dev DB volume init creds are set once — changing POSTGRES_* envs on an
  existing volume has no effect (`docker compose down -v` to re-init).
- Residual audit findings: `qs` (moderate, DoS-only via express — mitigated by
  2m body cap), minimatch/typescript-eslint (dev-toolchain only).
- Dev compose uses non-standard ports (5433/6380/8001) to avoid colliding
  with other projects' containers on this host.
- `AI_PROVIDER=mock` gives deterministic offline LLM responses (UAT,
  demos, CI) — no keys needed. Structured callers get canned JSON
  matching their schemas. Boots with a loud warn; never for real patients.
- Presidio NER (`presidio` service) backs deep PII stripping — prod wires
  `PII_NER_URL=http://presidio:3000/analyze` by default. The strip is
  fail-closed: if presidio is unhealthy, LLM calls throw PIIStripError
  rather than send partially-stripped text. Dev stack exposes it on
  :5001 (`PII_NER_URL=http://localhost:5001/analyze` to activate); model
  load takes ~30s on first container start.
