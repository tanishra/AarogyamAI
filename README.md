# AarogyamAI

AI-assisted clinical workflow and pre-consultation support. AarogyamAI replaces
fragmented clinic paperwork — consent forms, verbal intake, manual vitals entry,
handwritten notes — with one secure, auditable workflow where the doctor stays
in control of every clinical decision.

**The AI is decision support, never decision making.** It does not diagnose,
prescribe, triage, or act independently. Every AI output is advisory framing for
physician review, and nothing enters the medical record without doctor sign-off.

## How a consultation flows

1. **Patient** authenticates (JWT + optional MFA), grants DPDP-style digital
   consent, and completes an adaptive intake chat that can pause and resume.
2. **Nurse** sees a live queue (SSE, no refresh), reviews intake, records
   vitals. Outlier vitals raise critical alerts.
3. **AI synthesis** strips PII before any model call, structures intake +
   vitals into context, and generates ranked differential considerations with
   reasoning.
4. **Doctor** reviews each suggestion — approve / modify / reject — documents
   final reasoning and treatment, and commits the encounter.
5. **Every action** lands in a hash-chained, tamper-evident audit trail.

## Safety pipeline (all AI traffic, fail-closed)

```
Patient text ──▶ PII strip (regex + Presidio NER) ──▶ LLM ──▶ Output filter
                                                              ├─ regex rules
                                                              └─ semantic layer
                                                                (local bge-small
                                                                embeddings)
                                                                  │
Doctor review ◀── advisory only ◀── audit log ◀───────────────────┘
```

- **PII never reaches a model** — identity fields are stripped upstream;
  Presidio NER (`PII_NER_URL`) deepens detection beyond regex.
- **Every output is filtered** — regex rules plus a cosine-similarity semantic
  layer running local ONNX embeddings (no API key needed).
- **Fail-closed** — strip/filter failures block the call; a mock provider
  (`AI_PROVIDER=mock`) serves deterministic canned responses through the same
  pipeline for demos and offline dev.
- See `docs/adr/004-ai-safety-pipeline.md` for design rationale and the
  measured eval corpus (130 cases, 0 false positives @ 0.75 threshold).

## Repository layout

```
packages/
  backend/    Express + TypeScript API (port 3001)
              routes/ → services/ → repositories/, migrations 000–022
  frontend/   Next.js 16 App Router + React 19 (port 3000)
              src/components/ui — owned design primitives
docs/         ARCHITECTURE, RUNBOOK, openapi.yaml, adr/, PORT-NOTES
docker/       initdb, nginx edge, prometheus/grafana provisioning
```

The legacy Python prototype was removed after safety-critical components were
ported — see `docs/PORT-NOTES.md`.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind + token design system, lucide icons |
| Backend | Express, TypeScript, Node 22 |
| Database | PostgreSQL 15 (23 migrations) |
| Cache/session | Redis 7 (sessions, rate limits, lockouts, token blacklist, SSE pub/sub) |
| Audit | Hash-chained PostgreSQL records (tamper-evident) |
| AI | AWS Bedrock (Claude) primary, OpenAI fallback, mock provider for dev |
| PII | Presidio analyzer (compose service) + regex |
| Embeddings | `@huggingface/transformers` ONNX (bge-small-en-v1.5) |
| Realtime | SSE queue events via Redis pub/sub |
| Edge | nginx TLS (prod compose) |
| Monitoring | Prometheus + Grafana profile, optional Sentry (v11, `dataCollection` pinned off) |
| Tests | Vitest — backend ~760, frontend ~185 |

## Getting started

Prerequisites: Node 22+, Docker (Postgres + Redis).

```bash
docker compose up -d postgres redis          # infra (ports 5433 / 6380)
npm install                                  # workspaces
cp packages/backend/.env.example packages/backend/.env
cd packages/backend && npm run migrate       # apply migrations
cd ../.. && npm run dev                      # both apps
# frontend → http://localhost:3000   backend → http://localhost:3001
```

**Zero-key demo:** set `AI_PROVIDER=mock` in `packages/backend/.env` — the whole
UI + safety pipeline works with no AI credentials.

## Development commands

```bash
npm run dev        # both apps
npm run build      # build both workspaces
npm run test       # backend + frontend suites
npm run lint       # lint both workspaces

cd packages/backend
npm run typecheck  # tsc --noEmit
npm run migrate:status
```

## API documentation

`docs/openapi.yaml` — OpenAPI 3.0.3 spec covering all 82 endpoints with
real handler semantics (MFA, refresh-token rotation + replay revocation,
SSE stream contract, consent role gates).

## Docs

| Doc | Contents |
|---|---|
| `docs/ARCHITECTURE.md` | System design + mermaid diagrams |
| `docs/RUNBOOK.md` | Deploy/rollback/backup/monitoring/incidents |
| `docs/adr/` | ADR-001–004 (codebase, layering, audit chain, AI safety) |
| `docs/PORT-NOTES.md` | Behavior contracts ported from legacy |
| `docs/openapi.yaml` | Full API spec |

## Production

```bash
docker compose -f docker-compose.prod.yml --env-file .env.production up -d
```

Single-host stack: nginx TLS edge → frontend + backend (internal-only) →
Postgres + Redis + Presidio. Optional `monitoring` (Prometheus/Grafana on
127.0.0.1:3002) and `backup` (daily pg_dump) profiles. TLS certs, `SENTRY_DSN`,
`SMTP_*`, and AI keys are env-wired and need real values — see
`.env.production.example` and RUNBOOK.
