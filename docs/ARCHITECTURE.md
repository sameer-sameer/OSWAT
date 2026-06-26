# OSWAT Architecture

## High-level diagram

```
                    ┌──────────────────────────────────────┐
                    │           Browser (operator)         │
                    │   Next.js client · React Flow · UI   │
                    └──────────┬──────────────┬────────────┘
                               │              │
                               │ localStorage │ HTTPS
                               ▼              ▼
                   ┌────────────────────────────────────────┐
                   │             Next.js 15 server          │
                   │  /dashboard  /api/intel/*  /api/health │
                   │  /api/diagnostics  /api/auth/*         │
                   └──┬──────────┬────────────┬─────────────┘
                      │          │            │
        ┌─────────────┘          │            └──────────────────┐
        ▼                        ▼                               ▼
 ┌──────────────┐        ┌────────────────┐             ┌───────────────────┐
 │  Prisma /    │        │  In-process    │             │  Optional Redis   │
 │  PostgreSQL  │        │  TTL cache +   │             │  (REDIS_URL)      │
 │  (DATABASE_  │        │  retry/jitter  │             │                   │
 │   URL)       │        │                │             │  Optional Neo4j   │
 └──────────────┘        └────────────────┘             │  (NEO4J_URI)      │
                                                       └───────────────────┘
                               │
                               ▼
              ┌────────────────────────────────────────┐
              │       Public OSINT sources             │
              │  DNS / TLS / RDAP / crt.sh / URLhaus   │
              │  MalwareBazaar / Gravatar / EmailRep   │
              │       (always-on, keyless)             │
              ├────────────────────────────────────────┤
              │       Env-gated providers              │
              │  VirusTotal · SecurityTrails · WhoisXML│
              │  AbuseIPDB · GreyNoise · Shodan        │
              │  IPinfo · OTX · CIRCL · Hunter · HIBP  │
              │  Numverify · Twilio · Veriphone        │
              │  Abstract · Hybrid Analysis            │
              ├────────────────────────────────────────┤
              │       LLM (optional)                   │
              │  Anthropic Claude · OpenAI             │
              └────────────────────────────────────────┘
```

## Folder structure (key paths)

```
src/
├─ app/
│  ├─ api/
│  │  ├─ auth/        # login, register, logout, me  (JWT cookie)
│  │  ├─ diagnostics/ # provider probe + env audit
│  │  ├─ health/      # lightweight upstream probe (60s polled)
│  │  └─ intel/
│  │     ├─ analyze/        # local rule-based summary
│  │     ├─ correlate/      # cross-entity link engine + risk
│  │     ├─ domain/         # WHOIS + DNS + TLS + crt.sh + HTTP + VT + ST
│  │     ├─ email/          # DNS + Gravatar + EmailRep + HIBP + Hunter
│  │     ├─ hash/           # MalwareBazaar + VirusTotal + Hybrid Analysis
│  │     ├─ image/          # exifr parse + SHA-256 / SHA-1 / MD5
│  │     ├─ ip/             # AbuseIPDB + VT + GreyNoise + Shodan + IPinfo + OTX + geo
│  │     ├─ llm/            # deterministic analyst + optional LLM narrative
│  │     ├─ phone/          # libphonenumber + Numverify/Twilio/Veriphone/Abstract
│  │     ├─ report/         # docx / json / csv exporters
│  │     ├─ threats/        # URLhaus + MalwareBazaar + OTX (aggregated feed)
│  │     └─ username/       # 47-platform HTTP probe
│  └─ dashboard/
│     ├─ assistant/         # AI Investigation Copilot
│     ├─ diagnostics/       # operator-facing provider health
│     ├─ domain/email/hash/image/ip/phone/username/threats/
│     ├─ relationships/     # React Flow graph (workspace-driven)
│     ├─ reports/           # PDF/DOCX/JSON/CSV generator
│     ├─ workspace/         # cases, entities, tags, notes
│     ├─ profile/  settings/
│     └─ error.tsx          # categorised error boundary
├─ components/
│  └─ dashboard/
│     ├─ ai-summary.tsx       # per-module LLM summary
│     ├─ api-health.tsx       # 60s health polled on dashboard
│     ├─ provider-status.tsx  # OPERATIONAL / DEGRADED / API MISSING / ERROR
│     ├─ result-card.tsx      # source + timestamp + confidence + verification
│     ├─ state-message.tsx    # No verified data / Source unavailable / Verification required
│     ├─ source-pill.tsx
│     ├─ timeline.tsx
│     ├─ image-map.tsx        # Leaflet GPS map for EXIF
│     └─ relationship-graph.tsx
└─ lib/
   ├─ intel/
   │  ├─ analyst.ts           # exec/tech summary + IOC list + next steps
   │  ├─ analyzer.ts          # rule engine on workspace entities
   │  ├─ cache.ts             # in-process TTL store
   │  ├─ cached-fetch.ts      # cache + retry + in-flight dedupe wrapper
   │  ├─ confidence.ts        # per-module 0-100 score functions
   │  ├─ correlation.ts       # email_domain, ip_domain, hash_image, ...
   │  ├─ domain.ts email.ts phone.ts threats.ts username.ts
   │  ├─ llm.ts               # OpenAI / Anthropic adapter
   │  ├─ retry.ts             # withRetry + fetchJSON
   │  ├─ risk.ts              # signal-based risk score
   │  └─ sources/             # one file per upstream provider
   ├─ storage/
   │  ├─ neo4j.ts             # optional graph store (env-gated)
   │  ├─ redis.ts             # optional cache (env-gated)
   │  └─ vault.ts             # AES-256-GCM secret vault
   ├─ api-wrapper.ts          # logging + uniform error envelope
   ├─ env-validate.ts         # startup env audit
   ├─ error-types.ts          # canonical OSWAT error codes
   ├─ logger.ts               # JSONL stdout logger
   ├─ workspace-store.ts      # localStorage-backed case store
   └─ auth.ts prisma.ts utils.ts
prisma/
└─ schema.prisma              # User, Case, Entity, Note, Evidence,
                              # TimelineEvent, Report, AuditLog, ApiKeySecret
```

## Request lifecycle

1. Client calls `/api/intel/<module>?...`.
2. `wrap()` logs `req-start`, runs handler, classifies any exception via
   `classifyError()`, returns `{ error, code, detail, scope }` with the
   right HTTP status.
3. Module library fans out to:
   - keyless public sources (always on)
   - env-gated providers (only when keys present)
   - LLM (only when explicitly requested AND configured)
4. Per-provider results carry `{ configured, warning, source }` so the UI
   can render each as **OPERATIONAL / DEGRADED / API MISSING / ERROR**
   without ever silently failing.
5. Client `safe` parses the response, defaulting arrays to `[]`, so the
   module page can't crash on a malformed shape.
6. `ResultCard` displays `Source · Timestamp · Confidence · Verification`
   for the aggregate; each provider row carries its own status badge.

## Production deployment checklist

- [ ] Set `JWT_SECRET` to ≥32 random chars
- [ ] Provision PostgreSQL and set `DATABASE_URL`
- [ ] `npx prisma migrate deploy`
- [ ] Set `VAULT_MASTER_KEY` (≥32 chars) before any users add API keys
- [ ] Decide which optional providers you'll subsidize and set their keys
- [ ] (Optional) Provision Redis and set `REDIS_URL`
- [ ] (Optional) Provision Neo4j and set `NEO4J_URI`/`NEO4J_USER`/`NEO4J_PASSWORD`
- [ ] (Optional) Set `ANTHROPIC_API_KEY` or `OPENAI_API_KEY` for AI narrative
- [ ] Set `NEXT_TELEMETRY_DISABLED=1` if you don't want Vercel telemetry
- [ ] `npm run build && npm run start` (or deploy to Vercel — works out of the box)
- [ ] Hit `/dashboard/diagnostics` post-deploy — confirm every required key is present and providers are ok / degraded only with explicit reasons.

## RBAC & audit

- `User.role ∈ {ADMIN, ANALYST, VIEWER}` (Prisma enum).
- Every authenticated route should call `requireRole("ANALYST")` (helper to be added once Prisma is wired into the active routes).
- `AuditLog` row written on: login, logout, every `/api/intel/*` call, every report export, every case CRUD. Use the existing `wrap()` decorator as the insertion point.
- `ApiKeySecret.ciphertext` is AES-256-GCM via `lib/storage/vault.ts`. Plaintext is never stored or logged; `redact()` is used for UI.
