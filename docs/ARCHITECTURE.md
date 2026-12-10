# Architecture

## System overview

```mermaid
flowchart TB
    subgraph Edge["nginx TLS edge"]
        NGX["TLS termination · rate limit (10r/s/IP)<br/>security headers · /metrics blocked"]
    end

    subgraph App["Application"]
        FE["Next.js 16 / React 19<br/>patient · nurse · doctor<br/>admin · audit · metrics · dpo"]
        BE["Express backend :3001<br/>routes → services → repositories<br/>helmet · CORS · rate limit · sanitize"]
    end

    subgraph Data["Data"]
        PG[("PostgreSQL<br/>clinical data + audit hash-chain")]
        RD[("Redis<br/>sessions · blacklist · rate limits<br/>queue event pub/sub")]
    end

    subgraph AI["AI pipeline (inside LLMService)"]
        NER["Presidio NER<br/>deep PII spans"]
        EMB["Semantic filter<br/>local ONNX embeddings"]
        LLM["LLM provider<br/>openai / bedrock / mock"]
    end

    EXT["Patients & clinicians<br/>HTTPS only"]
    MON["Prometheus + Grafana<br/>(monitoring profile)"]

    EXT --> NGX --> FE
    NGX -->|/api| BE
    BE --> PG
    BE --> RD
    BE --> NER
    BE --> LLM
    BE --> EMB
    MON -.->|scrape internal| BE
```

Dev: backend :3001 direct, frontend :3000 rewrites `/api`; Postgres :5433,
Redis :6380, Presidio :5001. Prod: single host, `docker-compose.prod.yml`
(project `aarogyam-prod`), backend/frontend internal-only behind nginx.

## Request flow (backend)

`src/index.ts` builds the app: `requestLogger → securityHeaders → cors →
json body → sanitizeInput → rateLimit → /api routes → errorHandler`.

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant A as authMiddleware
    participant R as Route
    participant S as Service
    participant DB as PostgreSQL/Redis
    participant AU as Audit

    C->>A: Bearer access token
    A->>A: verify JWT + jti blacklist (Redis)
    alt revoked / reuse-detected
        A-->>C: 401 · security email to owner on replay
    else valid
        A->>R: authenticated request
        R->>S: domain operation
        S->>DB: query (parameterized)
        S-->>R: result
        R->>AU: hash-chained audit record
        R-->>C: JSON response
    end
```

Auth: JWT access + refresh tokens with `jti` (`src/auth/`); refresh
rotation blacklists the spent token in Redis, a replay triggers
**family-reuse detection** — all sessions for the user are invalidated and
the account owner is emailed. Sessions enumerable/revocable via
`/api/auth/sessions`. MFA via TOTP (AES-256-GCM-encrypted secrets).

## Clinical workflow

| Stage | Route module | Roles |
|---|---|---|
| Consent + intake | `consent.ts`, `patientWorkflow/`, `patientChat/` | Patient |
| Queue + vitals | `nurseWorkflow/` | Nurse |
| AI synthesis + review | `doctorWorkflow/` | Doctor |
| Admin/compliance | `userManagement/`, `audit.ts`, `metrics/`, `consent.ts` | Admin, DPO |
| Auth | `auth/`, `profile.ts` | all |
| Realtime | `events.ts` (SSE `queue:events` pub/sub) | Nurse, Doctor |

Queue state changes publish opaque `queue_changed` events over Redis
pub/sub → `GET /api/events/stream` (SSE) → dashboards refetch; polling
degrades to a 120 s fallback when disconnected.

## AI safety model (`src/services/ai/`)

```mermaid
flowchart LR
    IN["input text"] --> PII["piiStripper<br/>regex: phone/email/IDs"]
    PII --> NER{"PII_NER_URL set?"}
    NER -->|yes| PRE["Presidio /analyze<br/>span redaction<br/>(fail-closed)"]
    NER -->|no| L["LLM provider"]
    PRE --> L
    L --> RX["outputFilter<br/>regex: diagnosis/Rx/prognosis"]
    RX -->|blocked| ERR["LLMOutputBlockedError"]
    RX -->|passed| SEM["semanticFilter<br/>embedding vs unsafe exemplars<br/>(additive only)"]
    SEM -->|blocked| ERR
    SEM -->|passed| GATE["Doctor approval gate<br/>(nothing reaches record without it)"]
```

- `piiStripper.ts` — regex redaction + optional Presidio NER spans.
  **Strip failure aborts the call** — unstripped text never reaches an LLM.
- `outputFilter.ts` / `semanticFilter.ts` — two-layer output gate: regex
  blocklist, then embedding similarity vs 42 unsafe exemplars
  (`Xenova/bge-small-en-v1.5` local ONNX, or OpenAI embeddings via
  `AI_EMBEDDING_PROVIDER`). The semantic layer only blocks output the
  regex passed — embedder failure falls back to the regex verdict.
- Providers: `openai` / `bedrock` / `hybrid` (bedrock→openai fallback with
  circuit breaker) / `mock` (deterministic offline, UAT/demos).
- Every call writes an `llm_calls` audit row (input/output hashes,
  categories, latency) and `llmCallsTotal` metrics.

## Data layer

- PostgreSQL `admin_panel` database; migrations `000`–`022` in
  `src/migrations/` (idempotent, auto-discovered, rollback files alongside).
- Audit log: hash-chained records (`previousHash` + `recordHash`) in
  PostgreSQL — the only audit store (DynamoDB path removed); integrity
  verifiable via keyset-paginated `verifyIntegrity`.
- Redis: session state, token blacklist, refresh family cutoffs,
  rate-limit counters, `queue:events` pub/sub.
- pg NUMERIC type parser — decimal columns decode to real numbers, not
  strings.

## Refactor status

- [x] Phase 0: green baseline (`pre-refactor-baseline`)
- [x] Phase 1: single codebase — legacy removed, naming unified, docs
- [x] Phase 2: backend layering — `src/composition.ts` container,
      `WorkflowRepository`/`ProfileRepository` own all route SQL,
      zod-validated config, winston logger, typed errors + `asyncHandler`
- [x] Phase 3: real audit writes (PostgreSQL hash-chain + tamper-evident
      `verifyIntegrity`), real TOTP MFA via speakeasy, real email
      notifications, real metrics aggregation, AI pipeline
      (PII→LLM→filter→fallback) enforced inside `LLMService.chat`
- [x] Phase 4: DB consolidation — `vitals`→`vital_signs`,
      `clinical_considerations`→`differentials` (migration 019 +
      rollback); `docs/SCHEMA.md`
- [x] Phase 5: frontend dedup — `/audit`, `/metrics`, `/dpo` are the
      canonical pages; deleted `/admin/audit` + `/admin/metrics` dupes
      and 11 orphaned `components/admin/*` pair files; typed API
      services (`lib/api/services/*`) already in use throughout
- [x] Phase 6: infra — monorepo-aware Dockerfiles (Node 22-slim,
      `--omit=dev`), CI on Node 22 with Postgres+Redis services for
      backend tests + typecheck job
- [x] Phase 7: ADRs (`docs/adr/001`–`004`) + final verification +
      `post-refactor` tag
- [x] Hardening (`post-hardening`): session family-reuse detection,
      E2E security suite, route files ≤250 lines, edge-only `/metrics`
- [x] Polish (`post-polish`): zero-warning lint gate, full en/hi i18n
      with parity tests, interaction-state a11y audits, PanelTabs
      WAI-ARIA semantics
- [x] AI depth: two-layer output filter (regex + local-embedding
      semantic), mock provider, Presidio NER, Sentry v11 with
      restrictive `dataCollection` baseline
